"use client";

import * as React from "react";
import { SvgCanvas } from "@/components/canvas/SvgCanvas";
import { HistoryCompareDialog } from "@/components/comparison/HistoryCompareDialog";
import { AssetConsistencyLab } from "@/components/consistency/AssetConsistencyLab";
import { GenerationPanel } from "@/components/generation/GenerationPanel";
import { InspectorPanel } from "@/components/inspector/InspectorPanel";
import { TopToolbar } from "@/components/playground/TopToolbar";
import { StyleProfileEditorDialog } from "@/components/prompt-studio/StyleProfileEditorDialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";
import { useUndoRedo } from "@/hooks/use-undo-redo";
import type {
  F13ApiErrorResponse,
  F13GenerateResponse,
  F13GenerationConfig,
  F13ReferenceImage,
} from "@/lib/f13/types";
import type {
  EnhancePromptResponse,
  GeminiApiErrorResponse,
} from "@/lib/gemini/types";
import {
  SAMPLE_LOCAL_SVG,
  type ExamplePrompt,
} from "@/lib/prompts/examples";
import {
  deleteHistoryEntry,
  listHistoryEntries,
  saveHistoryEntry,
  type GenerationHistoryEntry,
} from "@/lib/storage/history";
import {
  deleteCustomStyleProfile,
  loadCustomStyleProfiles,
  saveCustomStyleProfile,
} from "@/lib/storage/style-profiles";
import {
  BUILT_IN_STYLE_PROFILES,
  type StyleProfile,
} from "@/lib/styles/profiles";
import {
  cleanSvgForExport,
  downloadBase64Png,
  printSvgColoringPage,
  renderSvgToPngBlob,
  svgToHtmlEmbed,
  svgToReactComponent,
  triggerFileDownload,
} from "@/lib/svg/export";
import { computeSvgDiagnostics } from "@/lib/svg/metadata";
import {
  normalizeSvg,
  type SvgNormalizationOptions,
} from "@/lib/svg/normalize";
import { buildSvgTree } from "@/lib/svg/parser";
import { sanitizeSvg } from "@/lib/svg/sanitize";
import {
  applyGlobalSvgStyles,
  DEFAULT_ELEMENT_TRANSFORM,
  DEFAULT_GLOBAL_TRANSFORM,
  deleteElement,
  duplicateElement,
  readElementTransformState,
  recolorSvgGlobally,
  reorderElement,
  replaceColorGlobally,
  resetElementFromOriginal,
  setAllTextVisibility,
  setColoringPageMode,
  toggleElementVisibility,
  updateElementAttributes,
  updateElementText,
  updateElementTransform,
  type ElementTransformState,
  type GlobalTransformState,
} from "@/lib/svg/transforms";
import type {
  ActiveSvgDocument,
  CanvasBackground,
  InspectorTab,
  PhotoCompareMode,
  WorkspaceMode,
} from "@/types/playground";

function createDocumentFromSvg(params: {
  id: string;
  source: "f13-api" | "sample" | "import";
  prompt: string;
  config: F13GenerationConfig;
  rawSvg: string;
  durationMs: number;
  photo: ActiveSvgDocument["photo"];
  referenceImage?: F13ReferenceImage | null;
  requestedStyle?: ActiveSvgDocument["requestedStyle"];
  timestamp?: number;
}): { ok: true; doc: ActiveSvgDocument } | { ok: false; error: string } {
  const sanitized = sanitizeSvg(params.rawSvg);
  if (!sanitized.ok) {
    return { ok: false, error: sanitized.error };
  }
  const tree = buildSvgTree(sanitized.svg);
  if (!tree) {
    return {
      ok: false,
      error: "Failed to build SVG element tree after sanitization.",
    };
  }
  const originalMetadata = computeSvgDiagnostics(sanitized.svg);

  return {
    ok: true,
    doc: {
      id: params.id,
      source: params.source,
      prompt: params.prompt,
      config: params.config,
      timestamp: params.timestamp ?? Date.now(),
      durationMs: params.durationMs,
      rawOriginalSvg: params.rawSvg,
      sanitizedOriginalSvg: sanitized.svg,
      sanitizedOriginalWithIds: tree.svgWithEditorIds,
      currentSvg: tree.svgWithEditorIds,
      photo: params.photo,
      referenceImage: params.referenceImage ?? null,
      requestedStyle: params.requestedStyle ?? null,
      sanitizationWarnings: sanitized.warnings,
      originalMetadata,
    },
  };
}

const INITIAL_CONFIG: F13GenerationConfig = {
  labels: false,
  language: "en",
  photo: false,
};

function buildInitialSampleDoc(): ActiveSvgDocument {
  // Safe fallback for SSR before DOMParser runs on client
  if (typeof window === "undefined") {
    return {
      id: "sample-bicycle",
      source: "sample",
      prompt: "a red bicycle, side view (local sample)",
      config: INITIAL_CONFIG,
      timestamp: 0,
      durationMs: 0,
      rawOriginalSvg: SAMPLE_LOCAL_SVG,
      sanitizedOriginalSvg: SAMPLE_LOCAL_SVG,
      sanitizedOriginalWithIds: SAMPLE_LOCAL_SVG,
      currentSvg: SAMPLE_LOCAL_SVG,
      photo: null,
      sanitizationWarnings: [],
      originalMetadata: {
        sizeBytes: SAMPLE_LOCAL_SVG.length,
        width: "800",
        height: "520",
        viewBox: "0 0 800 520",
        totalElements: 0,
        pathCount: 0,
        groupCount: 0,
        textCount: 0,
        explicitIdCount: 0,
        uniqueColors: [],
        tagCounts: {},
      },
    };
  }

  const built = createDocumentFromSvg({
    id: "sample-bicycle",
    source: "sample",
    prompt: "a red bicycle, side view (local sample)",
    config: INITIAL_CONFIG,
    rawSvg: SAMPLE_LOCAL_SVG,
    durationMs: 0,
    photo: null,
  });

  if (built.ok) return built.doc;
  throw new Error(built.error);
}

export function F13Playground() {
  const { resolvedScheme, toggleTheme } = useTheme();
  const promptTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  // Workspace mode & Prompt Studio state
  const [workspaceMode, setWorkspaceMode] =
    React.useState<WorkspaceMode>("playground");
  const [customStyleProfiles, setCustomStyleProfiles] = React.useState<
    StyleProfile[]
  >(() => loadCustomStyleProfiles());
  const [sessionProfileOverrides, setSessionProfileOverrides] = React.useState<
    Record<string, StyleProfile>
  >({});
  const [selectedStyleProfileId, setSelectedStyleProfileId] = React.useState<
    string | null
  >("flat-vector");
  const [styleEditorOpen, setStyleEditorOpen] = React.useState(false);

  // Gemini prompt enhancement state
  const [isEnhancing, setIsEnhancing] = React.useState(false);
  const [enhanceError, setEnhanceError] = React.useState<string | null>(null);
  const [enhancementDraft, setEnhancementDraft] =
    React.useState<EnhancePromptResponse | null>(null);
  const [editedEnhancedPrompt, setEditedEnhancedPrompt] = React.useState("");
  const [acceptedEnhancement, setAcceptedEnhancement] =
    React.useState<EnhancePromptResponse | null>(null);

  const allStyleProfiles = React.useMemo<StyleProfile[]>(() => {
    const merged = [...BUILT_IN_STYLE_PROFILES, ...customStyleProfiles];
    return merged.map((p) => sessionProfileOverrides[p.id] ?? p);
  }, [customStyleProfiles, sessionProfileOverrides]);

  const activeStyleProfile = React.useMemo<StyleProfile | null>(() => {
    if (!selectedStyleProfileId) return null;
    return (
      allStyleProfiles.find((p) => p.id === selectedStyleProfileId) ??
      allStyleProfiles[0] ??
      null
    );
  }, [allStyleProfiles, selectedStyleProfileId]);

  const styleProfileForEditor =
    activeStyleProfile ??
    allStyleProfiles.find((p) => p.id === "custom") ??
    BUILT_IN_STYLE_PROFILES[0];

  // Generation controls state
  const [prompt, setPrompt] = React.useState("a red bicycle, side view");
  const [referenceImage, setReferenceImage] =
    React.useState<F13ReferenceImage | null>(null);
  const [config, setConfig] = React.useState<F13GenerationConfig>(INITIAL_CONFIG);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [elapsedMs, setElapsedMs] = React.useState(0);
  const [apiError, setApiError] = React.useState<{
    code: string;
    message: string;
  } | null>(null);
  const [statusToast, setStatusToast] = React.useState<string | null>(null);

  // Active document + undo/redo stack for currentSvg
  const [doc, setDoc] = React.useState<ActiveSvgDocument>(buildInitialSampleDoc);
  const svgHistory = useUndoRedo<string>(doc.currentSvg);

  // Load IndexedDB history on mount
  const [history, setHistory] = React.useState<GenerationHistoryEntry[]>([]);
  React.useEffect(() => {
    listHistoryEntries().then(setHistory).catch(() => {});
  }, []);

  // Selection, hover, canvas & inspector state
  const [selectedEditorId, setSelectedEditorId] = React.useState<string | null>(
    null
  );
  const [hoveredEditorId, setHoveredEditorId] = React.useState<string | null>(
    null
  );
  const [canvasBg, setCanvasBg] =
    React.useState<CanvasBackground>("checkerboard");
  const [compareMode, setCompareMode] =
    React.useState<PhotoCompareMode>("svg");
  const [overlayOpacity, setOverlayOpacity] = React.useState(0.5);
  const [inspectorTab, setInspectorTab] =
    React.useState<InspectorTab>("properties");
  const [globalTransform, setGlobalTransform] =
    React.useState<GlobalTransformState>(DEFAULT_GLOBAL_TRANSFORM);

  // Resizable panel widths
  const [leftWidth, setLeftWidth] = React.useState(318);
  const [rightWidth, setRightWidth] = React.useState(324);

  // Side-by-side history compare modal
  const [compareOpen, setCompareOpen] = React.useState(false);
  const [compareInitialLeft, setCompareInitialLeft] = React.useState<
    string | undefined
  >(undefined);

  const showToast = React.useCallback((message: string) => {
    setStatusToast(message);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  // Elapsed timer while generating (no fake percentage progress)
  React.useEffect(() => {
    if (!isGenerating) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - started);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  // Derived parsed tree & diagnostics for current edited SVG
  const currentSvg = svgHistory.value;
  const parsedTree = React.useMemo(() => buildSvgTree(currentSvg), [currentSvg]);
  const currentDiagnostics = React.useMemo(
    () => computeSvgDiagnostics(currentSvg),
    [currentSvg]
  );

  const selectedNode =
    selectedEditorId && parsedTree
      ? (parsedTree.nodeMap[selectedEditorId] ?? null)
      : null;

  const selectedTransform = React.useMemo(() => {
    if (!selectedEditorId) return DEFAULT_ELEMENT_TRANSFORM;
    return readElementTransformState(currentSvg, selectedEditorId);
  }, [currentSvg, selectedEditorId]);

  const hasEdits =
    cleanSvgForExport(currentSvg) !==
    cleanSvgForExport(doc.sanitizedOriginalSvg);

  // Load a new active document cleanly
  const activateDocument = React.useCallback(
    (nextDoc: ActiveSvgDocument) => {
      setDoc(nextDoc);
      svgHistory.reset(nextDoc.currentSvg);
      setSelectedEditorId(null);
      setHoveredEditorId(null);
      setGlobalTransform(DEFAULT_GLOBAL_TRANSFORM);
      setCompareMode("svg");
    },
    [svgHistory]
  );

  // Run F13 API generation
  const runGeneration = React.useCallback(
    async (
      targetPrompt: string,
      targetConfig: F13GenerationConfig,
      targetReferenceImage: F13ReferenceImage | null = null
    ) => {
      const trimmed = targetPrompt.trim();
      if (!trimmed && !targetReferenceImage) return;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setApiError(null);
      setElapsedMs(0);
      setIsGenerating(true);

      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: trimmed,
            referenceImageDataUrl: targetReferenceImage?.dataUrl ?? null,
            labels: targetConfig.labels,
            language: targetConfig.language,
            photo: targetConfig.photo,
          }),
          signal: controller.signal,
        });

        const body = (await res.json()) as
          | F13GenerateResponse
          | F13ApiErrorResponse;

        if (!res.ok || "error" in body) {
          const err = "error" in body ? body.error : null;
          setApiError({
            code: err?.code ?? `http_${res.status}`,
            message:
              err?.message ??
              `Generation failed with status HTTP ${res.status}.`,
          });
          return;
        }

        const displayPrompt =
          body.prompt ||
          (targetReferenceImage?.fileName
            ? `Reference image: ${targetReferenceImage.fileName}`
            : "Reference image");

        const requestedStylePayload =
          acceptedEnhancement || activeStyleProfile
            ? {
                rawPrompt: acceptedEnhancement?.rawPrompt ?? trimmed,
                enhancedPrompt: acceptedEnhancement
                  ? trimmed
                  : null,
                styleProfile: activeStyleProfile,
                visualSpecification:
                  acceptedEnhancement?.visualSpecification ?? null,
                potentialLimitations:
                  acceptedEnhancement?.potentialLimitations ?? [],
              }
            : null;

        const built = createDocumentFromSvg({
          id: body.id || `f13-${Date.now()}`,
          source: "f13-api",
          prompt: displayPrompt,
          config: body.config,
          rawSvg: body.svg,
          durationMs: body.durationMs,
          photo: body.photo,
          referenceImage: targetReferenceImage,
          requestedStyle: requestedStylePayload,
        });

        if (!built.ok) {
          setApiError({
            code: "malformed_svg",
            message: `Received invalid SVG from F13 Espresso: ${built.error}`,
          });
          return;
        }

        activateDocument(built.doc);
        showToast(
          `Generated in ${(body.durationMs / 1000).toFixed(1)}s${
            body.photo ? " (+ aligned PNG)" : ""
          }`
        );

        const entry: GenerationHistoryEntry = {
          id: built.doc.id,
          prompt: built.doc.prompt,
          config: built.doc.config,
          timestamp: built.doc.timestamp,
          originalSvg: built.doc.rawOriginalSvg,
          sanitizedOriginalSvg: built.doc.sanitizedOriginalSvg,
          durationMs: built.doc.durationMs,
          photo: built.doc.photo,
          referenceImage: targetReferenceImage,
          metadata: built.doc.originalMetadata,
          source: "f13-api",
        };
        await saveHistoryEntry(entry);
        const updated = await listHistoryEntries();
        setHistory(updated);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          showToast("Generation cancelled");
        } else {
          setApiError({
            code: "network_error",
            message:
              "Network error while contacting /api/generate. Check that the dev server is running.",
          });
        }
      } finally {
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [activateDocument, showToast, acceptedEnhancement, activeStyleProfile]
  );

  // Gemini Prompt Studio enhancement handler
  const handleEnhancePrompt = React.useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setEnhanceError(null);
    setIsEnhancing(true);
    try {
      const res = await fetch("/api/enhance-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawPrompt: trimmed,
          styleProfile: activeStyleProfile,
          categoryHint: "auto",
        }),
      });
      const body = (await res.json()) as
        | EnhancePromptResponse
        | GeminiApiErrorResponse;
      if (!res.ok || "error" in body) {
        setEnhanceError(
          "error" in body
            ? body.error.message
            : `Prompt enhancement failed (HTTP ${res.status}).`
        );
        return;
      }
      setEnhancementDraft(body);
      setEditedEnhancedPrompt(body.enhancedPrompt);
      showToast(`Enhanced via ${body.model}`);
    } catch {
      setEnhanceError(
        "Network error while contacting /api/enhance-prompt."
      );
    } finally {
      setIsEnhancing(false);
    }
  }, [prompt, activeStyleProfile, showToast]);

  const handleAcceptEnhancement = () => {
    if (!enhancementDraft) return;
    const finalPrompt = editedEnhancedPrompt.trim() || enhancementDraft.enhancedPrompt;
    setPrompt(finalPrompt);
    setAcceptedEnhancement({
      ...enhancementDraft,
      enhancedPrompt: finalPrompt,
    });
    setEnhancementDraft(null);
    showToast("Accepted enhanced prompt — ready to generate");
  };

  const handleRejectEnhancement = () => {
    setEnhancementDraft(null);
    showToast("Discarded enhanced prompt draft");
  };

  const handleApplyNormalization = (options: SvgNormalizationOptions) => {
    const result = normalizeSvg(doc.sanitizedOriginalSvg, options);
    const tree = buildSvgTree(result.svg);
    if (!tree) {
      showToast("Normalization failed to parse SVG");
      return;
    }
    svgHistory.set(tree.svgWithEditorIds);
    setGlobalTransform(DEFAULT_GLOBAL_TRANSFORM);
    setSelectedEditorId(null);
    showToast(
      result.appliedSteps.length > 0
        ? `Normalized: ${result.appliedSteps[0]}`
        : "No normalization changes applied"
    );
  };

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
  };

  // Element & Global editing handlers
  const handleUpdateAttributes = (
    editorId: string,
    updates: Record<string, string | null>
  ) => {
    svgHistory.set((prev) => updateElementAttributes(prev, editorId, updates));
  };

  const handleUpdateText = (editorId: string, text: string) => {
    svgHistory.set((prev) => updateElementText(prev, editorId, text));
  };

  const handleToggleVisibility = (editorId: string) => {
    svgHistory.set((prev) => toggleElementVisibility(prev, editorId));
  };

  const handleUpdateTransform = (
    editorId: string,
    next: ElementTransformState
  ) => {
    svgHistory.set((prev) => updateElementTransform(prev, editorId, next));
  };

  const handleDuplicateElement = (editorId: string) => {
    const result = duplicateElement(currentSvg, editorId);
    if (result.newEditorId) {
      svgHistory.set(result.svg);
      setSelectedEditorId(result.newEditorId);
      showToast("Duplicated element");
    }
  };

  const handleDeleteElement = (editorId: string) => {
    svgHistory.set((prev) => deleteElement(prev, editorId));
    if (selectedEditorId === editorId) {
      setSelectedEditorId(null);
    }
    showToast("Deleted element");
  };

  const handleReorderElement = (
    editorId: string,
    dir: "forward" | "backward"
  ) => {
    svgHistory.set((prev) => reorderElement(prev, editorId, dir));
  };

  const handleResetElement = (editorId: string) => {
    svgHistory.set((prev) =>
      resetElementFromOriginal(prev, doc.sanitizedOriginalWithIds, editorId)
    );
    showToast("Reset element to original");
  };

  const handleGlobalTransformChange = (next: GlobalTransformState) => {
    const hideTextChanged = next.hideAllText !== globalTransform.hideAllText;
    const coloringChanged =
      next.coloringPage !== globalTransform.coloringPage ||
      (next.coloringPage &&
        next.coloringStrokeWidth !== globalTransform.coloringStrokeWidth);
    setGlobalTransform(next);
    svgHistory.set((prev) => {
      let updated = applyGlobalSvgStyles(prev, next);
      if (hideTextChanged) {
        updated = setAllTextVisibility(updated, next.hideAllText);
      }
      if (coloringChanged) {
        updated = setColoringPageMode(
          updated,
          next.coloringPage,
          next.coloringStrokeWidth
        );
      }
      return updated;
    });
  };

  const handlePrintColoringPage = () => {
    printSvgColoringPage(currentSvg, doc.prompt || "Coloring Page");
  };

  const handleReplaceColorGlobally = (fromColor: string, toColor: string) => {
    svgHistory.set((prev) => replaceColorGlobally(prev, fromColor, toColor));
    showToast(`Replaced ${fromColor} → ${toColor}`);
  };

  const handleRecolorGlobally = (color: string) => {
    svgHistory.set((prev) => recolorSvgGlobally(prev, color));
    showToast(`Applied global tint ${color}`);
  };

  const handleResetAllEdits = () => {
    svgHistory.set(doc.sanitizedOriginalWithIds);
    setGlobalTransform(DEFAULT_GLOBAL_TRANSFORM);
    setSelectedEditorId(null);
    showToast("Restored sanitized original SVG");
  };

  const handleApplyEditedSource = (sanitizedSvg: string) => {
    const tree = buildSvgTree(sanitizedSvg);
    if (!tree) {
      showToast("Failed to parse edited SVG");
      return;
    }
    svgHistory.set(tree.svgWithEditorIds);
    setGlobalTransform(DEFAULT_GLOBAL_TRANSFORM);
    setSelectedEditorId(null);
    showToast("Applied edited SVG source");
  };

  // Local SVG Import (never sent to F13)
  const handleImportSvgFile = async (file: File) => {
    try {
      const text = await file.text();
      const built = createDocumentFromSvg({
        id: `import-${Date.now()}`,
        source: "import",
        prompt: `Imported: ${file.name}`,
        config: INITIAL_CONFIG,
        rawSvg: text,
        durationMs: 0,
        photo: null,
      });
      if (!built.ok) {
        setApiError({
          code: "invalid_import_svg",
          message: `Could not import ${file.name}: ${built.error}`,
        });
        return;
      }
      setApiError(null);
      activateDocument(built.doc);
      showToast(`Imported ${file.name} locally`);
    } catch {
      setApiError({
        code: "import_failed",
        message: `Failed to read ${file.name}.`,
      });
    }
  };

  // Export & Copy handlers
  const handleCopySvg = async () => {
    try {
      await navigator.clipboard.writeText(cleanSvgForExport(currentSvg));
      showToast("Copied edited SVG to clipboard");
    } catch {
      showToast("Clipboard write failed");
    }
  };

  const handleDownloadEditedSvg = () => {
    triggerFileDownload(
      cleanSvgForExport(currentSvg),
      `f13-edited-${doc.id}.svg`
    );
    showToast("Downloaded edited SVG");
  };

  const handleDownloadOriginalSvg = () => {
    triggerFileDownload(
      cleanSvgForExport(doc.sanitizedOriginalSvg),
      `f13-original-${doc.id}.svg`
    );
    showToast("Downloaded sanitized original SVG");
  };

  const handleExportPng = async () => {
    try {
      const blob = await renderSvgToPngBlob(currentSvg, 2);
      triggerFileDownload(blob, `f13-export-${doc.id}.png`, "image/png");
      showToast("Exported 2× PNG");
    } catch {
      showToast("PNG export failed");
    }
  };

  const handleDownloadAlignedPhoto = () => {
    if (!doc.photo) return;
    downloadBase64Png(doc.photo.b64Json, `f13-photo-${doc.id}.png`);
    showToast("Downloaded aligned photo PNG");
  };

  const handleCopyHtmlEmbed = async () => {
    try {
      await navigator.clipboard.writeText(svgToHtmlEmbed(currentSvg));
      showToast("Copied HTML embed snippet");
    } catch {
      showToast("Clipboard write failed");
    }
  };

  const handleCopyReactComponent = async () => {
    const res = svgToReactComponent(currentSvg, "F13Graphic");
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    try {
      await navigator.clipboard.writeText(res.code);
      showToast("Copied React TSX component");
    } catch {
      showToast("Clipboard write failed");
    }
  };

  // Example & History handlers
  const handleSelectExample = (example: ExamplePrompt) => {
    setPrompt(example.prompt);
    setConfig((prev) => ({
      labels: example.recommendedLabels ?? prev.labels,
      language: example.recommendedLanguage ?? prev.language,
      photo: example.recommendedPhoto ?? prev.photo,
    }));
    promptTextareaRef.current?.focus();
  };

  const handleOpenHistoryEntry = (entry: GenerationHistoryEntry) => {
    const built = createDocumentFromSvg({
      id: entry.id,
      source: entry.source,
      prompt: entry.prompt,
      config: entry.config,
      rawSvg: entry.originalSvg,
      durationMs: entry.durationMs,
      photo: entry.photo,
      referenceImage: entry.referenceImage ?? null,
      timestamp: entry.timestamp,
    });
    if (built.ok) {
      setPrompt(entry.prompt);
      setReferenceImage(entry.referenceImage ?? null);
      setConfig(entry.config);
      activateDocument(built.doc);
      showToast("Loaded generation from history");
    }
  };

  const handleDeleteHistoryEntry = async (id: string) => {
    await deleteHistoryEntry(id);
    setHistory(await listHistoryEntries());
  };

  // Global keyboard shortcuts (Undo, Redo, Escape, Delete)
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        if (isTextInput) return;
        event.preventDefault();
        if (event.shiftKey) {
          svgHistory.redo();
        } else {
          svgHistory.undo();
        }
        return;
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "y" &&
        !isTextInput
      ) {
        event.preventDefault();
        svgHistory.redo();
        return;
      }

      if (event.key === "Escape" && !isTextInput) {
        setSelectedEditorId(null);
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        !isTextInput &&
        selectedEditorId
      ) {
        event.preventDefault();
        svgHistory.set((prev) => deleteElement(prev, selectedEditorId));
        setSelectedEditorId(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEditorId, svgHistory]);

  // Panel resize drag handlers
  const startResize = (side: "left" | "right", startEvent: React.MouseEvent) => {
    startEvent.preventDefault();
    const startX = startEvent.clientX;
    const initial = side === "left" ? leftWidth : rightWidth;

    const onMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      if (side === "left") {
        setLeftWidth(Math.min(440, Math.max(260, initial + delta)));
      } else {
        setRightWidth(Math.min(460, Math.max(260, initial - delta)));
      }
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
        <TopToolbar
          workspaceMode={workspaceMode}
          canUndo={svgHistory.canUndo}
          canRedo={svgHistory.canRedo}
          hasEdits={hasEdits}
          hasPhoto={Boolean(doc.photo)}
          historyCount={history.length}
          resolvedScheme={resolvedScheme}
          onWorkspaceModeChange={setWorkspaceMode}
          onNewGeneration={() => {
            setApiError(null);
            setEnhancementDraft(null);
            setAcceptedEnhancement(null);
            promptTextareaRef.current?.focus();
            promptTextareaRef.current?.select();
          }}
          onUndo={svgHistory.undo}
          onRedo={svgHistory.redo}
          onResetEdits={handleResetAllEdits}
          onImportSvgFile={handleImportSvgFile}
          onCopySvg={handleCopySvg}
          onDownloadEditedSvg={handleDownloadEditedSvg}
          onDownloadOriginalSvg={handleDownloadOriginalSvg}
          onExportPng={handleExportPng}
          onDownloadAlignedPhoto={handleDownloadAlignedPhoto}
          onCopyHtmlEmbed={handleCopyHtmlEmbed}
          onCopyReactComponent={handleCopyReactComponent}
          onOpenCompareModal={() => {
            setCompareInitialLeft(undefined);
            setCompareOpen(true);
          }}
          onToggleTheme={toggleTheme}
        />

        {/* Main Workspace: Single Playground OR Asset Consistency Lab */}
        {workspaceMode === "consistency" ? (
          <AssetConsistencyLab
            styleProfiles={allStyleProfiles}
            selectedStyleProfileId={
              selectedStyleProfileId ?? allStyleProfiles[0].id
            }
            generationConfig={config}
            onSelectStyleProfile={(id) => setSelectedStyleProfileId(id)}
            onOpenStyleEditor={() => setStyleEditorOpen(true)}
            onOpenAssetInPlayground={({
              prompt: assetPrompt,
              rawSvg,
              durationMs,
              photo,
              requestedStyle,
            }) => {
              const built = createDocumentFromSvg({
                id: `lab-${Date.now()}`,
                source: "f13-api",
                prompt: assetPrompt,
                config,
                rawSvg,
                durationMs,
                photo,
                requestedStyle,
              });
              if (built.ok) {
                setPrompt(assetPrompt);
                activateDocument(built.doc);
                setWorkspaceMode("playground");
                showToast("Opened asset in Playground editor");
              }
            }}
          />
        ) : (
          <main className="flex min-h-0 flex-1 overflow-hidden">
            {/* Left Panel: Generation Controls */}
            <div style={{ width: leftWidth }} className="h-full shrink-0">
              <GenerationPanel
                prompt={prompt}
                referenceImage={referenceImage}
                config={config}
                styleProfiles={allStyleProfiles}
                selectedStyleProfileId={selectedStyleProfileId}
                isEnhancing={isEnhancing}
                enhanceError={enhanceError}
                enhancementDraft={enhancementDraft}
                editedEnhancedPrompt={editedEnhancedPrompt}
                isGenerating={isGenerating}
                elapsedMs={elapsedMs}
                error={apiError}
                history={history}
                activeDocId={doc.id}
                promptTextareaRef={promptTextareaRef}
                onPromptChange={(val) => {
                  setPrompt(val);
                  if (acceptedEnhancement && val !== acceptedEnhancement.enhancedPrompt) {
                    setAcceptedEnhancement(null);
                  }
                }}
                onReferenceImageChange={setReferenceImage}
                onConfigChange={setConfig}
                onSelectStyleProfile={setSelectedStyleProfileId}
                onOpenStyleEditor={() => setStyleEditorOpen(true)}
                onEnhancePrompt={handleEnhancePrompt}
                onEditEnhancedPrompt={setEditedEnhancedPrompt}
                onAcceptEnhancement={handleAcceptEnhancement}
                onRejectEnhancement={handleRejectEnhancement}
                onDismissEnhanceError={() => setEnhanceError(null)}
                onGenerate={() => runGeneration(prompt, config, referenceImage)}
                onCancel={handleCancelGeneration}
                onDismissError={() => setApiError(null)}
                onSelectExample={handleSelectExample}
                onOpenHistoryEntry={handleOpenHistoryEntry}
                onRegenerateHistoryEntry={(entry) => {
                  setPrompt(entry.prompt);
                  setReferenceImage(entry.referenceImage ?? null);
                  setConfig(entry.config);
                  runGeneration(
                    entry.prompt,
                    entry.config,
                    entry.referenceImage ?? null
                  );
                }}
                onDuplicateHistoryPrompt={(entry) => {
                  setPrompt(entry.prompt);
                  setReferenceImage(entry.referenceImage ?? null);
                  setConfig(entry.config);
                  promptTextareaRef.current?.focus();
                }}
                onDeleteHistoryEntry={handleDeleteHistoryEntry}
                onCompareHistoryEntry={(entry) => {
                  setCompareInitialLeft(entry.id);
                  setCompareOpen(true);
                }}
              />
            </div>

            {/* Left Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize generation panel"
              onMouseDown={(e) => startResize("left", e)}
              className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-primary/40"
            />

            {/* Center Panel: SVG Canvas */}
            <SvgCanvas
              svgMarkup={currentSvg}
              photo={doc.photo}
              nodeMap={parsedTree?.nodeMap ?? {}}
              selectedEditorId={selectedEditorId}
              hoveredEditorId={hoveredEditorId}
              background={canvasBg}
              compareMode={compareMode}
              overlayOpacity={overlayOpacity}
              isGenerating={isGenerating}
              onSelectElement={setSelectedEditorId}
              onHoverElement={setHoveredEditorId}
              onBackgroundChange={setCanvasBg}
              onCompareModeChange={setCompareMode}
              onOverlayOpacityChange={setOverlayOpacity}
            />

            {/* Right Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize inspector panel"
              onMouseDown={(e) => startResize("right", e)}
              className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-primary/40"
            />

            {/* Right Panel: Inspector & Editor */}
            <div style={{ width: rightWidth }} className="h-full shrink-0">
              <InspectorPanel
                activeTab={inspectorTab}
                doc={doc}
                currentSvg={currentSvg}
                rootNode={parsedTree?.root ?? null}
                selectedNode={selectedNode}
                selectedEditorId={selectedEditorId}
                hoveredEditorId={hoveredEditorId}
                selectedTransform={selectedTransform}
                globalTransform={globalTransform}
                currentDiagnostics={currentDiagnostics}
                activeStyleProfile={activeStyleProfile}
                hasEdits={hasEdits}
                onTabChange={setInspectorTab}
                onSelectElement={setSelectedEditorId}
                onHoverElement={setHoveredEditorId}
                onUpdateAttributes={handleUpdateAttributes}
                onUpdateText={handleUpdateText}
                onToggleVisibility={handleToggleVisibility}
                onUpdateTransform={handleUpdateTransform}
                onDuplicateElement={handleDuplicateElement}
                onDeleteElement={handleDeleteElement}
                onReorderElement={handleReorderElement}
                onResetElement={handleResetElement}
                onGlobalTransformChange={handleGlobalTransformChange}
                onReplaceColorGlobally={handleReplaceColorGlobally}
                onRecolorGlobally={handleRecolorGlobally}
                onApplyNormalization={handleApplyNormalization}
                onPrintColoringPage={handlePrintColoringPage}
                onResetAllEdits={handleResetAllEdits}
                onApplyEditedSource={handleApplyEditedSource}
              />
            </div>
          </main>
        )}

        {/* Style Profile Editor / Custom Save Dialog */}
        <StyleProfileEditorDialog
          open={styleEditorOpen}
          onOpenChange={setStyleEditorOpen}
          profile={styleProfileForEditor}
          onApplyProfileChanges={(updated) => {
            setSessionProfileOverrides((prev) => ({
              ...prev,
              [updated.id]: updated,
            }));
            setSelectedStyleProfileId(updated.id);
            showToast(`Updated "${updated.name}" for this session`);
          }}
          onSaveCustomProfile={(saved) => {
            const nextList = saveCustomStyleProfile(saved);
            setCustomStyleProfiles(nextList);
            setSelectedStyleProfileId(saved.id);
            showToast(`Saved custom style profile "${saved.name}" locally`);
          }}
          onDeleteCustomProfile={(id) => {
            const nextList = deleteCustomStyleProfile(id);
            setCustomStyleProfiles(nextList);
            if (selectedStyleProfileId === id) {
              setSelectedStyleProfileId("flat-vector");
            }
            showToast("Deleted custom style profile");
          }}
        />

        {/* Side-by-side generation comparison modal */}
        <HistoryCompareDialog
          open={compareOpen}
          onOpenChange={setCompareOpen}
          history={history}
          initialLeftId={compareInitialLeft}
        />

        {/* Subtle non-intrusive toast */}
        {statusToast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-md border border-border bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-lg"
          >
            {statusToast}
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
