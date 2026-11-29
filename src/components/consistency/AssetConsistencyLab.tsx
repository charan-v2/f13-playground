"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  Download,
  FlaskConical,
  Grid2x2,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Table2,
  Trash2,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type {
  F13ApiErrorResponse,
  F13GenerateResponse,
  F13GenerationConfig,
} from "@/lib/f13/types";
import type {
  EnhancePromptResponse,
  GeminiApiErrorResponse,
} from "@/lib/gemini/types";
import type { StyleProfile } from "@/lib/styles/profiles";
import {
  buildRequestedVsObservedReport,
  type RequestedVsObservedReport,
} from "@/lib/svg/consistency";
import { cleanSvgForExport, triggerFileDownload } from "@/lib/svg/export";
import { formatBytes } from "@/lib/svg/metadata";
import {
  DEFAULT_NORMALIZATION_OPTIONS,
  normalizeSvg,
  type SvgNormalizationOptions,
} from "@/lib/svg/normalize";
import { sanitizeSvg } from "@/lib/svg/sanitize";
import { cn } from "@/lib/utils";
import type { CanvasBackground } from "@/types/playground";

export interface ConsistencyAssetOutput {
  rawOriginalSvg: string;
  sanitizedOriginalSvg: string;
  durationMs: number;
  promptUsed: string;
  photo: F13GenerateResponse["photo"];
}

export interface ConsistencyAssetItem {
  id: string;
  rawPrompt: string;
  enhancement: EnhancePromptResponse | null;
  editedEnhancedPrompt: string;
  enhancedOutput: ConsistencyAssetOutput | null;
  rawOutput: ConsistencyAssetOutput | null;
  status: "idle" | "enhancing" | "generating" | "done" | "error";
  error: string | null;
}

export interface AssetConsistencyLabProps {
  styleProfiles: StyleProfile[];
  selectedStyleProfileId: string;
  generationConfig: F13GenerationConfig;
  onSelectStyleProfile: (id: string) => void;
  onOpenStyleEditor: () => void;
  onOpenAssetInPlayground: (params: {
    prompt: string;
    rawSvg: string;
    durationMs: number;
    photo: F13GenerateResponse["photo"];
    requestedStyle: {
      rawPrompt: string;
      enhancedPrompt?: string | null;
      styleProfile: StyleProfile;
      visualSpecification?: EnhancePromptResponse["visualSpecification"] | null;
      potentialLimitations?: string[];
    };
  }) => void;
}

const PRESET_COLLECTIONS = [
  {
    name: "Isometric RPG Props",
    styleId: "isometric",
    items: [
      "a fantasy treasure chest",
      "a wooden medieval barrel",
      "a stone watchtower",
      "a glowing red health potion bottle",
    ],
  },
  {
    name: "2D Racing Assets",
    styleId: "flat-vector",
    items: [
      "a red top-down sports car for a 2D racing game",
      "an orange traffic cone",
      "a checkered racing flag",
    ],
  },
  {
    name: "Berlin Landmarks",
    styleId: "flat-vector",
    items: [
      "the Brandenburg Gate",
      "the Berlin TV Tower",
      "a yellow Berlin U-Bahn train",
    ],
  },
];

// Enforce F13 Espresso's 2 req/sec rate limit with safe pacing margin (>= 650ms between starts)
const MIN_REQUEST_INTERVAL_MS = 650;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const id = window.setTimeout(() => resolve(), ms);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(id);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

function createItem(rawPrompt: string): ConsistencyAssetItem {
  return {
    id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rawPrompt,
    enhancement: null,
    editedEnhancedPrompt: "",
    enhancedOutput: null,
    rawOutput: null,
    status: "idle",
    error: null,
  };
}

export function AssetConsistencyLab({
  styleProfiles,
  selectedStyleProfileId,
  generationConfig,
  onSelectStyleProfile,
  onOpenStyleEditor,
  onOpenAssetInPlayground,
}: AssetConsistencyLabProps) {
  const activeProfile =
    styleProfiles.find((p) => p.id === selectedStyleProfileId) ??
    styleProfiles[0];

  const [items, setItems] = React.useState<ConsistencyAssetItem[]>(() => [
    createItem("a fantasy treasure chest"),
    createItem("a wooden medieval barrel"),
    createItem("a stone watchtower"),
  ]);
  const [newObjectInput, setNewObjectInput] = React.useState("");
  const [alsoGenerateRaw, setAlsoGenerateRaw] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"gallery" | "ab" | "table">(
    "gallery"
  );
  const [background, setBackground] =
    React.useState<CanvasBackground>("checkerboard");

  // Deterministic SVG Normalization state (always preserves original SVG)
  const [showNormalized, setShowNormalized] = React.useState(false);
  const [normOptions, setNormOptions] = React.useState<SvgNormalizationOptions>({
    ...DEFAULT_NORMALIZATION_OPTIONS,
    snapPalette: true,
    normalizeViewBox: true,
    targetSize: 512,
    padding: 32,
    normalizeStrokeWidth: false,
    targetStrokeWidth: 2,
  });

  // Batch runner state
  const [isBatchRunning, setIsBatchRunning] = React.useState(false);
  const [batchLabel, setBatchLabel] = React.useState("");
  const [batchElapsedMs, setBatchElapsedMs] = React.useState(0);
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    if (!isBatchRunning) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setBatchElapsedMs(Date.now() - started);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isBatchRunning]);

  const effectiveNormOptions = React.useMemo<SvgNormalizationOptions>(
    () => ({
      ...normOptions,
      targetPalette: activeProfile.colorPalette,
    }),
    [normOptions, activeProfile.colorPalette]
  );

  const addObjectRow = () => {
    const trimmed = newObjectInput.trim();
    if (!trimmed) return;
    // Allow pasting multiple lines at once
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    setItems((prev) => [...prev, ...lines.map((l) => createItem(l))]);
    setNewObjectInput("");
  };

  const applyPreset = (preset: (typeof PRESET_COLLECTIONS)[number]) => {
    onSelectStyleProfile(preset.styleId);
    setItems(preset.items.map((p) => createItem(p)));
    setGlobalError(null);
  };

  const updateItem = React.useCallback(
    (
      id: string,
      updater: (item: ConsistencyAssetItem) => ConsistencyAssetItem
    ) => {
      setItems((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
    },
    []
  );

  const enhanceSingleItem = async (
    item: ConsistencyAssetItem,
    signal: AbortSignal
  ): Promise<EnhancePromptResponse | null> => {
    updateItem(item.id, (it) => ({ ...it, status: "enhancing", error: null }));
    try {
      const res = await fetch("/api/enhance-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawPrompt: item.rawPrompt,
          styleProfile: activeProfile,
          categoryHint: "auto",
        }),
        signal,
      });
      const body = (await res.json()) as
        | EnhancePromptResponse
        | GeminiApiErrorResponse;
      if (!res.ok || "error" in body) {
        const msg =
          "error" in body ? body.error.message : `HTTP ${res.status}`;
        updateItem(item.id, (it) => ({ ...it, status: "error", error: msg }));
        setGlobalError(msg);
        return null;
      }
      updateItem(item.id, (it) => ({
        ...it,
        enhancement: body,
        editedEnhancedPrompt: body.enhancedPrompt,
        status: "idle",
        error: null,
      }));
      return body;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        updateItem(item.id, (it) => ({ ...it, status: "idle" }));
        throw err;
      }
      const msg = "Network error while calling /api/enhance-prompt.";
      updateItem(item.id, (it) => ({ ...it, status: "error", error: msg }));
      setGlobalError(msg);
      return null;
    }
  };

  const callF13Once = async (
    promptText: string,
    signal: AbortSignal
  ): Promise<ConsistencyAssetOutput> => {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: promptText,
        labels: generationConfig.labels,
        language: generationConfig.language,
        photo: generationConfig.photo,
      }),
      signal,
    });
    const body = (await res.json()) as
      | F13GenerateResponse
      | F13ApiErrorResponse;
    if (!res.ok || "error" in body) {
      const msg =
        "error" in body
          ? `${body.error.code}: ${body.error.message}`
          : `F13 generation failed (HTTP ${res.status})`;
      throw new Error(msg);
    }
    const sanitized = sanitizeSvg(body.svg);
    if (!sanitized.ok) {
      throw new Error(`Malformed SVG returned: ${sanitized.error}`);
    }
    return {
      rawOriginalSvg: body.svg,
      sanitizedOriginalSvg: sanitized.svg,
      durationMs: body.durationMs,
      promptUsed: promptText,
      photo: body.photo,
    };
  };

  const handleBatchEnhance = async () => {
    if (items.length === 0 || isBatchRunning) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setGlobalError(null);
    setBatchElapsedMs(0);
    setIsBatchRunning(true);

    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (!item.rawPrompt.trim()) continue;
        setBatchLabel(`Enhancing ${i + 1}/${items.length}: ${item.rawPrompt}`);
        await enhanceSingleItem(item, controller.signal);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setGlobalError("Batch enhancement interrupted.");
      }
    } finally {
      setIsBatchRunning(false);
      setBatchLabel("");
      abortRef.current = null;
    }
  };

  const handleBatchGenerate = async (onlyItemId?: string) => {
    const targets = onlyItemId
      ? items.filter((it) => it.id === onlyItemId)
      : items;
    if (targets.length === 0 || isBatchRunning) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setGlobalError(null);
    setBatchElapsedMs(0);
    setIsBatchRunning(true);

    let lastRequestStart = 0;

    const paceForRateLimit = async () => {
      const elapsed = Date.now() - lastRequestStart;
      if (lastRequestStart > 0 && elapsed < MIN_REQUEST_INTERVAL_MS) {
        await sleep(MIN_REQUEST_INTERVAL_MS - elapsed, controller.signal);
      }
      lastRequestStart = Date.now();
    };

    try {
      for (let i = 0; i < targets.length; i += 1) {
        const item = targets[i];
        if (!item.rawPrompt.trim()) continue;

        let enhancedPrompt = item.editedEnhancedPrompt.trim();
        if (!enhancedPrompt) {
          setBatchLabel(`Enhancing ${i + 1}/${targets.length} via Gemini…`);
          const enh = await enhanceSingleItem(item, controller.signal);
          if (enh) {
            enhancedPrompt = enh.enhancedPrompt;
          } else {
            // Fall back to raw prompt if Gemini isn't configured? Stop clearly if missing key
            continue;
          }
        }

        updateItem(item.id, (it) => ({
          ...it,
          status: "generating",
          error: null,
        }));

        try {
          await paceForRateLimit();
          setBatchLabel(
            `Generating enhanced ${i + 1}/${targets.length}: ${item.rawPrompt}`
          );
          const enhancedResult = await callF13Once(
            enhancedPrompt,
            controller.signal
          );

          let rawResult: ConsistencyAssetOutput | null = item.rawOutput;
          if (alsoGenerateRaw) {
            await paceForRateLimit();
            setBatchLabel(
              `Generating raw baseline ${i + 1}/${targets.length}: ${item.rawPrompt}`
            );
            rawResult = await callF13Once(
              item.rawPrompt.trim(),
              controller.signal
            );
          }

          updateItem(item.id, (it) => ({
            ...it,
            enhancedOutput: enhancedResult,
            rawOutput: rawResult,
            status: "done",
            error: null,
          }));
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            updateItem(item.id, (it) => ({ ...it, status: "idle" }));
            throw err;
          }
          const msg =
            err instanceof Error ? err.message : "F13 generation failed.";
          updateItem(item.id, (it) => ({
            ...it,
            status: "error",
            error: msg,
          }));
          setGlobalError(msg);
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setGlobalError("Collection generation interrupted.");
      }
    } finally {
      setIsBatchRunning(false);
      setBatchLabel("");
      abortRef.current = null;
    }
  };

  const handleCancelBatch = () => {
    abortRef.current?.abort();
  };

  // Compute display SVGs (original vs deterministic normalized) and reports
  const analyzedItems = React.useMemo(() => {
    return items.map((item) => {
      const enhancedRaw = item.enhancedOutput?.sanitizedOriginalSvg ?? null;
      const enhancedNorm =
        enhancedRaw && showNormalized
          ? normalizeSvg(enhancedRaw, effectiveNormOptions)
          : null;
      const displayEnhancedSvg = enhancedNorm?.svg ?? enhancedRaw;

      const enhancedReport: RequestedVsObservedReport | null =
        displayEnhancedSvg
          ? buildRequestedVsObservedReport(
              displayEnhancedSvg,
              activeProfile,
              item.enhancement?.visualSpecification
            )
          : null;

      const rawBaselineSvg = item.rawOutput?.sanitizedOriginalSvg ?? null;
      const rawReport: RequestedVsObservedReport | null = rawBaselineSvg
        ? buildRequestedVsObservedReport(
            rawBaselineSvg,
            activeProfile,
            item.enhancement?.visualSpecification
          )
        : null;

      return {
        item,
        displayEnhancedSvg,
        enhancedNorm,
        enhancedReport,
        rawBaselineSvg,
        rawReport,
      };
    });
  }, [items, showNormalized, effectiveNormOptions, activeProfile]);

  const completedReports = analyzedItems
    .map((a) => a.enhancedReport)
    .filter((r): r is RequestedVsObservedReport => r !== null);

  const collectionStats = React.useMemo(() => {
    if (completedReports.length === 0) return null;
    const adherenceValues = completedReports
      .map((r) => r.paletteAdherencePercent)
      .filter((v): v is number => v !== null);
    const avgAdherence =
      adherenceValues.length > 0
        ? Math.round(
            adherenceValues.reduce((a, b) => a + b, 0) / adherenceValues.length
          )
        : null;
    const uniqueViewBoxes = new Set(
      completedReports.map((r) => r.observed.diagnostics.viewBox ?? "none")
    );
    const allObservedColors = new Set<string>();
    for (const rep of completedReports) {
      for (const sw of rep.observed.diagnostics.uniqueColors) {
        allObservedColors.add(sw.color);
      }
    }
    const elementCounts = completedReports.map(
      (r) => r.observed.diagnostics.totalElements
    );
    return {
      count: completedReports.length,
      avgAdherence,
      uniqueViewBoxCount: uniqueViewBoxes.size,
      totalUniqueColors: allObservedColors.size,
      minElements: Math.min(...elementCounts),
      maxElements: Math.max(...elementCounts),
    };
  }, [completedReports]);

  const frameBgClass =
    background === "checkerboard"
      ? "bg-checkerboard"
      : background === "white"
        ? "bg-white"
        : "bg-[#111318]";

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* Left Column: Collection & Shared Style Profile */}
      <aside className="flex w-[360px] shrink-0 flex-col border-r border-border bg-panel">
        <div className="space-y-3 border-b border-border p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <FlaskConical className="h-4 w-4 text-primary" />
              <h2 className="text-xs font-semibold tracking-tight text-foreground">
                Asset Consistency Lab
              </h2>
            </div>
            <Badge variant="outline" className="font-mono text-[10px]">
              ≤2 req/s paced
            </Badge>
          </div>

          {/* Shared Style Profile */}
          <div className="space-y-2 rounded-md border border-border bg-muted/30 p-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Shared Style Profile
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onOpenStyleEditor}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Customize</span>
              </Button>
            </div>
            <select
              aria-label="Shared style profile"
              value={activeProfile.id}
              onChange={(e) => onSelectStyleProfile(e.target.value)}
              className="h-7 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              {styleProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {!p.isBuiltIn ? " ★" : ""}
                </option>
              ))}
            </select>
            <div className="space-y-1 text-[10px] text-muted-foreground">
              <div className="truncate">
                <span className="font-medium text-foreground">Perspective:</span>{" "}
                {activeProfile.perspective}
              </div>
              <div className="truncate">
                <span className="font-medium text-foreground">Outlines:</span>{" "}
                {activeProfile.outlineStyle}
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {activeProfile.colorPalette.map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex items-center gap-1 rounded border border-border bg-background px-1 py-0.5 font-mono text-[9px] text-foreground"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Preset Collections */}
          <div className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Collections
            </span>
            <div className="flex flex-wrap gap-1">
              {PRESET_COLLECTIONS.map((preset) => (
                <Button
                  key={preset.name}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => applyPreset(preset)}
                  disabled={isBatchRunning}
                >
                  {preset.name}
                </Button>
              ))}
            </div>
          </div>

          {/* A/B toggle */}
          <div className="flex items-center justify-between rounded-md border border-border/70 bg-muted/25 px-2.5 py-1.5">
            <div>
              <div className="text-[11px] font-medium text-foreground">
                A/B: Also generate raw prompt
              </div>
              <div className="text-[10px] text-muted-foreground">
                Compare unenhanced vs. Gemini-enhanced outputs
              </div>
            </div>
            <Switch
              aria-label="Also generate raw prompt"
              checked={alsoGenerateRaw}
              onCheckedChange={setAlsoGenerateRaw}
              disabled={isBatchRunning}
            />
          </div>

          {/* Batch Actions */}
          <div className="flex items-center gap-1.5">
            {!isBatchRunning ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  disabled={items.length === 0}
                  onClick={handleBatchEnhance}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Enhance All</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  disabled={items.length === 0}
                  onClick={() => handleBatchGenerate()}
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Generate All</span>
                </Button>
              </>
            ) : (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-primary/30 bg-primary/8 px-2.5 py-1.5 text-[11px]">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
                  <span className="truncate text-foreground">{batchLabel}</span>
                  <span className="ml-auto font-mono text-[10px] tabular-nums text-primary">
                    {(batchElapsedMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleCancelBatch}
                >
                  <Square className="h-3 w-3 fill-current" />
                </Button>
              </>
            )}
          </div>

          {globalError && (
            <div
              role="alert"
              className="rounded border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Error
                </span>
                <button
                  type="button"
                  onClick={() => setGlobalError(null)}
                  className="text-[10px] underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <p className="mt-0.5 text-foreground/90">{globalError}</p>
            </div>
          )}
        </div>

        {/* Add Object Input */}
        <div className="flex items-center gap-1.5 border-b border-border p-2.5">
          <input
            type="text"
            value={newObjectInput}
            onChange={(e) => setNewObjectInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addObjectRow();
              }
            }}
            placeholder="Add object (e.g. a medieval lantern)…"
            className="h-7 flex-1 rounded border border-border bg-background px-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addObjectRow}
            disabled={!newObjectInput.trim()}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </Button>
        </div>

        {/* Object Queue List */}
        <div className="playground-scroll flex-1 space-y-2 overflow-y-auto p-2.5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="space-y-1.5 rounded-md border border-border bg-background/70 p-2 text-xs"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] text-muted-foreground">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={item.rawPrompt}
                  disabled={isBatchRunning}
                  onChange={(e) =>
                    updateItem(item.id, (it) => ({
                      ...it,
                      rawPrompt: e.target.value,
                    }))
                  }
                  className="h-6 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-xs font-medium text-foreground focus:border-border focus:bg-background focus:outline-none"
                />
                <Badge
                  variant={
                    item.status === "done"
                      ? "success"
                      : item.status === "error"
                        ? "destructive"
                        : item.status === "generating" ||
                            item.status === "enhancing"
                          ? "default"
                          : "outline"
                  }
                  className="shrink-0"
                >
                  {item.status}
                </Badge>
                <button
                  type="button"
                  disabled={isBatchRunning}
                  onClick={() =>
                    setItems((prev) => prev.filter((it) => it.id !== item.id))
                  }
                  className="text-muted-foreground hover:text-destructive cursor-pointer disabled:opacity-40"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>

              {item.enhancement && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Sparkles className="h-2.5 w-2.5" />
                      Enhanced prompt (editable)
                    </span>
                    <Badge variant="secondary" className="font-mono text-[9px]">
                      {item.enhancement.detectedCategory}
                    </Badge>
                  </div>
                  <textarea
                    value={item.editedEnhancedPrompt}
                    disabled={isBatchRunning}
                    onChange={(e) =>
                      updateItem(item.id, (it) => ({
                        ...it,
                        editedEnhancedPrompt: e.target.value,
                      }))
                    }
                    rows={3}
                    className="w-full resize-none rounded border border-border bg-panel px-1.5 py-1 text-[10px] leading-snug text-foreground focus:border-primary focus:outline-none"
                  />
                  {item.enhancement.potentialLimitations.length > 0 && (
                    <div className="flex items-start gap-1 text-[10px] text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span className="line-clamp-2">
                        {item.enhancement.potentialLimitations[0]}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {item.error && (
                <p className="text-[10px] text-destructive">{item.error}</p>
              )}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Right Area: Gallery, Normalization & Requested vs Observed */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas-bg">
        {/* Top Controls + Deterministic SVG Normalization Bar */}
        <div className="space-y-2 border-b border-border bg-panel px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* View Mode */}
            <div className="inline-flex rounded-md border border-border bg-muted/60 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("gallery")}
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded px-2.5 text-[11px] cursor-pointer",
                  viewMode === "gallery"
                    ? "bg-background font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Layers className="h-3 w-3" />
                <span>Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ab")}
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded px-2.5 text-[11px] cursor-pointer",
                  viewMode === "ab"
                    ? "bg-background font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Sparkles className="h-3 w-3" />
                <span>Original vs. Enhanced</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded px-2.5 text-[11px] cursor-pointer",
                  viewMode === "table"
                    ? "bg-background font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="h-3 w-3" />
                <span>Structure Matrix</span>
              </button>
            </div>

            {/* Background + Original vs Normalized toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-md border border-border bg-muted/60 p-0.5">
                {(["checkerboard", "white", "dark"] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBackground(bg)}
                    className={cn(
                      "flex h-6 items-center rounded px-2 text-[11px] capitalize cursor-pointer",
                      background === bg
                        ? "bg-background font-medium text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {bg === "checkerboard" ? (
                      <Grid2x2 className="h-3 w-3" />
                    ) : (
                      bg
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1">
                <span className="text-[11px] font-medium text-foreground">
                  Deterministic SVG Normalization
                </span>
                <Switch
                  aria-label="Enable deterministic SVG normalization"
                  checked={showNormalized}
                  onCheckedChange={setShowNormalized}
                />
                <Badge variant={showNormalized ? "default" : "outline"}>
                  {showNormalized ? "Normalized view" : "Original F13"}
                </Badge>
              </div>
            </div>
          </div>

          {/* Normalization Options Strip (always preserves original SVG) */}
          {showNormalized && (
            <div className="flex flex-wrap items-center gap-4 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normOptions.snapPalette}
                  onChange={(e) =>
                    setNormOptions((o) => ({
                      ...o,
                      snapPalette: e.target.checked,
                    }))
                  }
                />
                <span>
                  Snap to profile palette ({activeProfile.colorPalette.length}{" "}
                  colours)
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normOptions.normalizeViewBox}
                  onChange={(e) =>
                    setNormOptions((o) => ({
                      ...o,
                      normalizeViewBox: e.target.checked,
                    }))
                  }
                />
                <span>Uniform viewBox</span>
              </label>

              {normOptions.normalizeViewBox && (
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Normalized viewBox size"
                    value={normOptions.targetSize}
                    onChange={(e) =>
                      setNormOptions((o) => ({
                        ...o,
                        targetSize: Number(e.target.value),
                      }))
                    }
                    className="h-6 rounded border border-border bg-background px-1.5 font-mono text-[10px]"
                  >
                    <option value={256}>256×256</option>
                    <option value={512}>512×512</option>
                    <option value={1024}>1024×1024</option>
                  </select>
                  <span className="text-muted-foreground">
                    Pad: {normOptions.padding}px
                  </span>
                  <Slider
                    className="w-20"
                    min={0}
                    max={96}
                    step={4}
                    value={[normOptions.padding]}
                    onValueChange={([v]) =>
                      setNormOptions((o) => ({ ...o, padding: v }))
                    }
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normOptions.normalizeStrokeWidth}
                  onChange={(e) =>
                    setNormOptions((o) => ({
                      ...o,
                      normalizeStrokeWidth: e.target.checked,
                    }))
                  }
                />
                <span>Uniform stroke</span>
              </label>

              {normOptions.normalizeStrokeWidth && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={normOptions.targetStrokeWidth}
                    onChange={(e) =>
                      setNormOptions((o) => ({
                        ...o,
                        targetStrokeWidth: Math.max(
                          0.5,
                          Number(e.target.value) || 2
                        ),
                      }))
                    }
                    className="h-6 w-14 rounded border border-border bg-background px-1.5 font-mono text-[10px]"
                  />
                  <span className="text-muted-foreground">px</span>
                </div>
              )}

              <span className="ml-auto text-[10px] text-muted-foreground">
                Original F13 SVGs remain preserved
              </span>
            </div>
          )}

          {/* Requested vs Observed Summary Bar */}
          {collectionStats && (
            <div className="grid grid-cols-1 gap-2 rounded-md border border-border bg-muted/25 p-2.5 text-[11px] lg:grid-cols-2">
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Requested Style ({activeProfile.name})
                </div>
                <div className="text-muted-foreground">
                  {activeProfile.perspective} · {activeProfile.outlineStyle} ·{" "}
                  {activeProfile.colorPalette.length} target colours
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Observed Across {collectionStats.count} Generated Asset(s)
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                  {collectionStats.avgAdherence !== null && (
                    <Badge
                      variant={
                        collectionStats.avgAdherence >= 70
                          ? "success"
                          : "warning"
                      }
                    >
                      Avg palette match: {collectionStats.avgAdherence}%
                    </Badge>
                  )}
                  <Badge variant="outline">
                    {collectionStats.totalUniqueColors} total observed colours
                  </Badge>
                  <Badge variant="outline">
                    {collectionStats.uniqueViewBoxCount} distinct viewBox(es)
                  </Badge>
                  <Badge variant="outline">
                    {collectionStats.minElements}–{collectionStats.maxElements}{" "}
                    elements
                  </Badge>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Main Scrollable Gallery / A-B / Matrix */}
        <div className="playground-scroll flex-1 overflow-y-auto p-4">
          {viewMode === "gallery" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {analyzedItems.map(
                ({ item, displayEnhancedSvg, enhancedNorm, enhancedReport }) => (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-lg border border-border bg-panel shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {item.rawPrompt}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {enhancedReport?.paletteAdherencePercent !== null &&
                          enhancedReport?.paletteAdherencePercent !==
                            undefined && (
                            <Badge
                              variant={
                                enhancedReport.paletteAdherencePercent >= 70
                                  ? "success"
                                  : "warning"
                              }
                            >
                              {enhancedReport.paletteAdherencePercent}% palette
                            </Badge>
                          )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isBatchRunning}
                          onClick={() => handleBatchGenerate(item.id)}
                          title="Generate / regenerate this asset"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>

                    <div
                      className={cn(
                        "f13-svg-stage relative flex h-60 items-center justify-center overflow-hidden p-4",
                        frameBgClass
                      )}
                    >
                      {displayEnhancedSvg ? (
                        <div
                          className="h-full w-full"
                          dangerouslySetInnerHTML={{
                            __html: displayEnhancedSvg,
                          }}
                        />
                      ) : item.status === "generating" ||
                        item.status === "enhancing" ? (
                        <div className="flex items-center gap-2 rounded bg-panel/90 px-3 py-1.5 text-xs text-muted-foreground shadow">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                          <span>
                            {item.status === "enhancing"
                              ? "Enhancing with Gemini…"
                              : "Generating with F13…"}
                          </span>
                        </div>
                      ) : (
                        <div className="text-center text-xs text-muted-foreground">
                          <p>Not generated yet</p>
                          <p className="mt-0.5 text-[10px]">
                            Click Generate All or rerun icon
                          </p>
                        </div>
                      )}

                      {showNormalized && enhancedNorm && (
                        <div className="absolute right-2 top-2">
                          <Badge variant="default" className="gap-1">
                            <Check className="h-2.5 w-2.5" />
                            Normalized
                          </Badge>
                        </div>
                      )}
                    </div>

                    {enhancedReport && item.enhancedOutput && (
                      <div className="space-y-2 border-t border-border p-3 text-[11px]">
                        <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                          <Badge variant="outline">
                            {enhancedReport.observed.diagnostics.viewBox ??
                              "no viewBox"}
                          </Badge>
                          <Badge variant="outline">
                            {enhancedReport.observed.diagnostics.totalElements}{" "}
                            els
                          </Badge>
                          <Badge variant="outline">
                            {enhancedReport.observed.diagnostics.pathCount}{" "}
                            paths
                          </Badge>
                          <Badge variant="outline">
                            {formatBytes(
                              enhancedReport.observed.diagnostics.sizeBytes
                            )}
                          </Badge>
                          <Badge variant="outline">
                            {(item.enhancedOutput.durationMs / 1000).toFixed(1)}s
                          </Badge>
                        </div>

                        {/* Observed palette swatches */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] text-muted-foreground">
                            Observed:
                          </span>
                          {enhancedReport.observed.diagnostics.uniqueColors
                            .slice(0, 7)
                            .map((sw) => (
                              <span
                                key={sw.color}
                                title={`${sw.color} (${sw.count}×)`}
                                className="h-3.5 w-3.5 rounded-xs border border-black/20"
                                style={{ backgroundColor: sw.color }}
                              />
                            ))}
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            className="flex-1"
                            onClick={() =>
                              onOpenAssetInPlayground({
                                prompt: item.enhancedOutput!.promptUsed,
                                rawSvg: displayEnhancedSvg!,
                                durationMs: item.enhancedOutput!.durationMs,
                                photo: item.enhancedOutput!.photo,
                                requestedStyle: {
                                  rawPrompt: item.rawPrompt,
                                  enhancedPrompt: item.editedEnhancedPrompt,
                                  styleProfile: activeProfile,
                                  visualSpecification:
                                    item.enhancement?.visualSpecification ??
                                    null,
                                  potentialLimitations:
                                    item.enhancement?.potentialLimitations ?? [],
                                },
                              })
                            }
                          >
                            <ArrowUpRight className="h-3 w-3" />
                            <span>Open in Playground</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              triggerFileDownload(
                                cleanSvgForExport(displayEnhancedSvg!),
                                `f13-${showNormalized ? "norm" : "orig"}-${item.id}.svg`
                              )
                            }
                            title="Download SVG"
                          >
                            <Download className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {viewMode === "ab" && (
            <div className="space-y-4">
              {!alsoGenerateRaw &&
                analyzedItems.every((a) => !a.rawBaselineSvg) && (
                  <div className="rounded-md border border-border bg-panel p-4 text-xs text-muted-foreground">
                    Enable{" "}
                    <span className="font-medium text-foreground">
                      A/B: Also generate raw prompt
                    </span>{" "}
                    in the left panel and generate assets to compare original
                    prompts against Gemini-enhanced prompts side by side.
                  </div>
                )}

              {analyzedItems.map(
                ({
                  item,
                  displayEnhancedSvg,
                  enhancedReport,
                  rawBaselineSvg,
                  rawReport,
                }) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-panel p-3"
                  >
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        {item.rawPrompt}
                      </span>
                      <Badge variant="outline">{activeProfile.name}</Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {/* Raw prompt result */}
                      <div className="space-y-2 rounded border border-border p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-muted-foreground">
                            Original Raw Prompt
                          </span>
                          {rawReport?.paletteAdherencePercent !== null &&
                            rawReport?.paletteAdherencePercent !== undefined && (
                              <Badge variant="outline">
                                {rawReport.paletteAdherencePercent}% palette
                              </Badge>
                            )}
                        </div>
                        <div
                          className={cn(
                            "f13-svg-stage flex h-56 items-center justify-center rounded border border-border p-3",
                            frameBgClass
                          )}
                        >
                          {rawBaselineSvg ? (
                            <div
                              className="h-full w-full"
                              dangerouslySetInnerHTML={{
                                __html: rawBaselineSvg,
                              }}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              No raw baseline generated
                            </span>
                          )}
                        </div>
                        {rawReport && (
                          <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                            <Badge variant="outline">
                              {rawReport.observed.diagnostics.totalElements} els
                            </Badge>
                            <Badge variant="outline">
                              {rawReport.observed.diagnostics.pathCount} paths
                            </Badge>
                            <Badge variant="outline">
                              {rawReport.observed.diagnostics.uniqueColors.length}{" "}
                              colours
                            </Badge>
                            <Badge variant="outline">
                              {rawReport.observed.diagnostics.viewBox ?? "none"}
                            </Badge>
                          </div>
                        )}
                      </div>

                      {/* Enhanced prompt result */}
                      <div className="space-y-2 rounded border border-primary/40 p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-primary">
                            Gemini-Enhanced ({activeProfile.name})
                            {showNormalized ? " + Normalized" : ""}
                          </span>
                          {enhancedReport?.paletteAdherencePercent !== null &&
                            enhancedReport?.paletteAdherencePercent !==
                              undefined && (
                              <Badge
                                variant={
                                  enhancedReport.paletteAdherencePercent >= 70
                                    ? "success"
                                    : "warning"
                                }
                              >
                                {enhancedReport.paletteAdherencePercent}% palette
                              </Badge>
                            )}
                        </div>
                        <div
                          className={cn(
                            "f13-svg-stage flex h-56 items-center justify-center rounded border border-border p-3",
                            frameBgClass
                          )}
                        >
                          {displayEnhancedSvg ? (
                            <div
                              className="h-full w-full"
                              dangerouslySetInnerHTML={{
                                __html: displayEnhancedSvg,
                              }}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Not generated yet
                            </span>
                          )}
                        </div>
                        {enhancedReport && (
                          <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                            <Badge variant="outline">
                              {
                                enhancedReport.observed.diagnostics
                                  .totalElements
                              }{" "}
                              els
                            </Badge>
                            <Badge variant="outline">
                              {enhancedReport.observed.diagnostics.pathCount}{" "}
                              paths
                            </Badge>
                            <Badge variant="outline">
                              {
                                enhancedReport.observed.diagnostics.uniqueColors
                                  .length
                              }{" "}
                              colours
                            </Badge>
                            <Badge variant="outline">
                              {enhancedReport.observed.diagnostics.viewBox ??
                                "none"}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {viewMode === "table" && (
            <div className="overflow-x-auto rounded-lg border border-border bg-panel">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2">Asset</th>
                    <th className="px-3 py-2">Palette Match</th>
                    <th className="px-3 py-2">Observed Colours</th>
                    <th className="px-3 py-2">ViewBox</th>
                    <th className="px-3 py-2">Elements</th>
                    <th className="px-3 py-2">Paths / Groups</th>
                    <th className="px-3 py-2">Stroke Widths</th>
                    <th className="px-3 py-2">Size</th>
                    <th className="px-3 py-2">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-[11px]">
                  {analyzedItems.map(({ item, enhancedReport }) => (
                    <tr key={item.id} className="hover:bg-accent/40">
                      <td className="px-3 py-2 font-sans font-medium text-foreground">
                        {item.rawPrompt}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport?.paletteAdherencePercent !== null &&
                        enhancedReport?.paletteAdherencePercent !== undefined
                          ? `${enhancedReport.paletteAdherencePercent}%`
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport ? (
                          <div className="flex items-center gap-1">
                            {enhancedReport.observed.diagnostics.uniqueColors
                              .slice(0, 6)
                              .map((sw) => (
                                <span
                                  key={sw.color}
                                  title={sw.color}
                                  className="h-3 w-3 rounded-xs border border-black/20"
                                  style={{ backgroundColor: sw.color }}
                                />
                              ))}
                            <span className="ml-1 text-[10px] text-muted-foreground">
                              ({enhancedReport.observed.diagnostics.uniqueColors.length})
                            </span>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport?.observed.diagnostics.viewBox ?? "—"}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport?.observed.diagnostics.totalElements ??
                          "—"}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport
                          ? `${enhancedReport.observed.diagnostics.pathCount} / ${enhancedReport.observed.diagnostics.groupCount}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport
                          ? enhancedReport.observed.observedStrokeWidths
                              .slice(0, 4)
                              .join(", ") || "none"
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {enhancedReport
                          ? formatBytes(
                              enhancedReport.observed.diagnostics.sizeBytes
                            )
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {item.enhancedOutput
                          ? `${(item.enhancedOutput.durationMs / 1000).toFixed(1)}s`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
