"use client";

import * as React from "react";
import {
  AlertCircle,
  Clock,
  Columns2,
  CopyPlus,
  FlaskConical,
  History,
  ImagePlus,
  Loader2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { PromptEnhancerCard } from "@/components/prompt-studio/PromptEnhancerCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  F13_LANGUAGES,
  F13_MAX_IMAGE_BYTES,
  F13_MAX_PROMPT_LENGTH,
  F13_SUPPORTED_IMAGE_MIMES,
  type F13GenerationConfig,
  type F13LanguageCode,
  type F13ReferenceImage,
} from "@/lib/f13/types";
import type { EnhancePromptResponse } from "@/lib/gemini/types";
import type { StyleProfile } from "@/lib/styles/profiles";
import { formatBytes } from "@/lib/svg/metadata";
import {
  EXAMPLE_PROMPTS,
  PROMPT_CATEGORIES,
  type ExamplePrompt,
  type PromptCategory,
} from "@/lib/prompts/examples";
import type { GenerationHistoryEntry } from "@/lib/storage/history";
import { cn } from "@/lib/utils";

export interface GenerationPanelProps {
  prompt: string;
  referenceImage: F13ReferenceImage | null;
  config: F13GenerationConfig;
  styleProfiles: StyleProfile[];
  selectedStyleProfileId: string | null;
  isEnhancing: boolean;
  enhanceError: string | null;
  enhancementDraft: EnhancePromptResponse | null;
  editedEnhancedPrompt: string;
  isGenerating: boolean;
  elapsedMs: number;
  error: { code: string; message: string } | null;
  history: GenerationHistoryEntry[];
  activeDocId: string;
  promptTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onPromptChange: (value: string) => void;
  onReferenceImageChange: (image: F13ReferenceImage | null) => void;
  onConfigChange: (next: F13GenerationConfig) => void;
  onSelectStyleProfile: (id: string | null) => void;
  onOpenStyleEditor: () => void;
  onEnhancePrompt: () => void;
  onEditEnhancedPrompt: (value: string) => void;
  onAcceptEnhancement: () => void;
  onRejectEnhancement: () => void;
  onDismissEnhanceError: () => void;
  onGenerate: () => void;
  onCancel: () => void;
  onDismissError: () => void;
  onSelectExample: (example: ExamplePrompt) => void;
  onOpenHistoryEntry: (entry: GenerationHistoryEntry) => void;
  onRegenerateHistoryEntry: (entry: GenerationHistoryEntry) => void;
  onDuplicateHistoryPrompt: (entry: GenerationHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onCompareHistoryEntry: (entry: GenerationHistoryEntry) => void;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function GenerationPanel({
  prompt,
  referenceImage,
  config,
  styleProfiles,
  selectedStyleProfileId,
  isEnhancing,
  enhanceError,
  enhancementDraft,
  editedEnhancedPrompt,
  isGenerating,
  elapsedMs,
  error,
  history,
  activeDocId,
  promptTextareaRef,
  onPromptChange,
  onReferenceImageChange,
  onConfigChange,
  onSelectStyleProfile,
  onOpenStyleEditor,
  onEnhancePrompt,
  onEditEnhancedPrompt,
  onAcceptEnhancement,
  onRejectEnhancement,
  onDismissEnhanceError,
  onGenerate,
  onCancel,
  onDismissError,
  onSelectExample,
  onOpenHistoryEntry,
  onRegenerateHistoryEntry,
  onDuplicateHistoryPrompt,
  onDeleteHistoryEntry,
  onCompareHistoryEntry,
}: GenerationPanelProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<
    PromptCategory | "All"
  >("All");
  const [bottomTab, setBottomTab] = React.useState<"examples" | "history">(
    "examples"
  );

  const imageInputRef = React.useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = React.useState<string | null>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);

  const charCount = prompt.length;
  const isOverLimit = charCount > F13_MAX_PROMPT_LENGTH;
  const canGenerate =
    (prompt.trim().length > 0 || Boolean(referenceImage)) && !isOverLimit;

  const processImageFile = React.useCallback(
    (file: File) => {
      setImageError(null);
      if (
        !F13_SUPPORTED_IMAGE_MIMES.includes(
          file.type as (typeof F13_SUPPORTED_IMAGE_MIMES)[number]
        )
      ) {
        setImageError("Unsupported format. Use PNG, JPEG, or WebP.");
        return;
      }
      if (file.size > F13_MAX_IMAGE_BYTES) {
        setImageError(
          `Image is ${formatBytes(file.size)}. Maximum size is 5 MB.`
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onReferenceImageChange({
            dataUrl: reader.result,
            fileName: file.name || "reference-image",
            mimeType: file.type,
            sizeBytes: file.size,
          });
        }
      };
      reader.onerror = () => {
        setImageError("Failed to read the selected image file.");
      };
      reader.readAsDataURL(file);
    },
    [onReferenceImageChange]
  );

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          processImageFile(file);
          return;
        }
      }
    }
  };

  const filteredExamples = React.useMemo(() => {
    if (selectedCategory === "All") return EXAMPLE_PROMPTS;
    return EXAMPLE_PROMPTS.filter((p) => p.category === selectedCategory);
  }, [selectedCategory]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (!isGenerating && canGenerate) {
        onGenerate();
      }
    }
  };

  return (
    <aside className="flex h-full flex-col border-r border-border bg-panel">
      {/* Top: Prompt & Controls */}
      <div className="playground-scroll flex max-h-[68%] flex-col gap-2.5 overflow-y-auto border-b border-border p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="f13-prompt-input"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Prompt
          </label>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "font-mono text-[10px]",
                isOverLimit
                  ? "text-destructive font-semibold"
                  : "text-muted-foreground"
              )}
            >
              {charCount.toLocaleString()} /{" "}
              {F13_MAX_PROMPT_LENGTH.toLocaleString()}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="xs"
              disabled={!prompt.trim() || isEnhancing || isOverLimit}
              onClick={onEnhancePrompt}
              title="Use Gemini to transform your raw prompt into a detailed F13 visual specification"
            >
              {isEnhancing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Wand2 className="h-3 w-3" />
              )}
              <span>{isEnhancing ? "Enhancing…" : "Enhance prompt"}</span>
            </Button>
          </div>
        </div>

        {/* Reusable Style Profile selector */}
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Style profile"
            value={selectedStyleProfileId ?? ""}
            onChange={(e) =>
              onSelectStyleProfile(e.target.value ? e.target.value : null)
            }
            className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
          >
            <option value="">Style profile: None (auto)</option>
            {styleProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {!p.isBuiltIn ? " ★" : ""}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={onOpenStyleEditor}
            title="Inspect, customize, or save style profile"
            aria-label="Edit style profile"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </Button>
        </div>

        <textarea
          ref={promptTextareaRef}
          id="f13-prompt-input"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          rows={3}
          placeholder={
            referenceImage
              ? "Optional: name what the picture shows (e.g. 'my watering can') to improve labels…"
              : "Describe a real object, textbook diagram, chart with data, or map..."
          }
          className="w-full resize-none rounded-md border border-border bg-background px-2.5 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />

        {/* Reference Image (Image-to-SVG) */}
        <div className="space-y-1.5">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processImageFile(file);
              e.target.value = "";
            }}
          />
          {referenceImage ? (
            <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/5 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={referenceImage.dataUrl}
                alt="Reference preview"
                className="h-10 w-10 shrink-0 rounded border border-border bg-background object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-medium text-foreground">
                  {referenceImage.fileName || "Reference image"}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {formatBytes(referenceImage.sizeBytes)} · Always draws this
                  picture
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  onReferenceImageChange(null);
                  setImageError(null);
                }}
                aria-label="Remove reference image"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) processImageFile(file);
              }}
              onClick={() => imageInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  imageInputRef.current?.click();
                }
              }}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-2.5 py-1.5 text-[11px] transition-colors",
                isDragOver
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
              )}
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Reference image (PNG/JPEG/WebP, ≤5 MB)
              </span>
            </div>
          )}
          {imageError && (
            <p className="text-[10px] text-destructive">{imageError}</p>
          )}
        </div>

        {/* Gemini Prompt Enhancer Draft / Error */}
        {enhanceError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Prompt Enhancer Error</span>
              <button
                type="button"
                onClick={onDismissEnhanceError}
                className="text-[10px] underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <p className="mt-0.5 text-foreground/90">{enhanceError}</p>
          </div>
        )}

        {enhancementDraft && (
          <PromptEnhancerCard
            result={enhancementDraft}
            editedEnhancedPrompt={editedEnhancedPrompt}
            onEditEnhancedPrompt={onEditEnhancedPrompt}
            onAccept={onAcceptEnhancement}
            onReject={onRejectEnhancement}
          />
        )}

        {/* F13 Options */}
        <div className="space-y-2.5 rounded-md border border-border/70 bg-muted/35 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-foreground">
                Component labels
              </div>
              <div className="text-[10px] text-muted-foreground">
                Drawings only · best effort
              </div>
            </div>
            <Switch
              aria-label="Component labels"
              checked={config.labels}
              onCheckedChange={(checked) =>
                onConfigChange({ ...config, labels: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="f13-language-select"
              className="text-xs font-medium text-foreground"
            >
              Label language
            </label>
            <select
              id="f13-language-select"
              value={config.language}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  language: e.target.value as F13LanguageCode,
                })
              }
              className="h-7 max-w-[165px] rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              {F13_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-foreground">
                Aligned photo PNG
              </div>
              <div className="text-[10px] text-muted-foreground">
                Drawings &amp; diagrams · best effort
              </div>
            </div>
            <Switch
              aria-label="Aligned photo PNG"
              checked={config.photo}
              onCheckedChange={(checked) =>
                onConfigChange({ ...config, photo: checked })
              }
            />
          </div>
        </div>

        {/* Generate / Cancel */}
        <div className="flex items-center gap-2">
          {!isGenerating ? (
            <Button
              className="flex-1"
              onClick={onGenerate}
              disabled={!canGenerate}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Generate SVG</span>
              <span className="ml-auto font-mono text-[10px] opacity-70">
                ⌘↵
              </span>
            </Button>
          ) : (
            <>
              <div className="flex flex-1 items-center gap-2 rounded-md border border-primary/30 bg-primary/8 px-2.5 py-1.5 text-xs text-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                <span className="truncate">Generating…</span>
                <span className="ml-auto font-mono text-[11px] font-medium tabular-nums text-primary">
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={onCancel}
                aria-label="Cancel generation"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Cancel</span>
              </Button>
            </>
          )}
        </div>

        {isGenerating && (
          <p className="text-[10px] leading-snug text-muted-foreground">
            Non-streaming API (timeout 300s). Drawings take longest; elapsed time
            is live.
          </p>
        )}

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono text-[11px]">{error.code}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                className="text-[10px] underline opacity-80 hover:opacity-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-foreground/90">
              {error.message}
            </p>
          </div>
        )}
      </div>

      {/* Bottom: Examples & History */}
      <Tabs
        value={bottomTab}
        onValueChange={(v) => setBottomTab(v as "examples" | "history")}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="border-b border-border px-3 py-2">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="examples" className="gap-1.5">
              <Sparkles className="h-3 w-3" />
              <span>Examples</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5">
              <History className="h-3 w-3" />
              <span>History ({history.length})</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent
          value="examples"
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="border-b border-border/70 px-3 py-2">
            <select
              aria-label="Filter example prompts by category"
              value={selectedCategory}
              onChange={(e) =>
                setSelectedCategory(e.target.value as PromptCategory | "All")
              }
              className="h-7 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="All">All categories ({EXAMPLE_PROMPTS.length})</option>
              {PROMPT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[10px] text-muted-foreground">
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Documented
              </span>{" "}
              = known F13 capability ·{" "}
              <span className="font-medium text-amber-700 dark:text-amber-400">
                Experimental
              </span>{" "}
              = tests undocumented capabilities
            </p>
          </div>

          <div className="playground-scroll flex-1 space-y-1 overflow-y-auto p-2">
            {filteredExamples.map((example) => (
              <button
                key={example.id}
                type="button"
                onClick={() => onSelectExample(example)}
                className="group w-full rounded-md border border-transparent px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-accent/60 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-medium text-foreground">
                    {example.title}
                  </span>
                  <Badge
                    variant={
                      example.status === "documented" ? "success" : "warning"
                    }
                    className="shrink-0"
                  >
                    {example.status === "documented" ? (
                      "Documented"
                    ) : (
                      <span className="inline-flex items-center gap-0.5">
                        <FlaskConical className="h-2.5 w-2.5" />
                        Exp
                      </span>
                    )}
                  </Badge>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                  {example.prompt}
                </p>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <span>{example.category}</span>
                  {example.recommendedLabels && (
                    <Badge variant="outline" className="text-[9px]">
                      labels
                    </Badge>
                  )}
                  {example.recommendedPhoto && (
                    <Badge variant="outline" className="text-[9px]">
                      photo
                    </Badge>
                  )}
                </div>
              </button>
            ))}
          </div>
        </TabsContent>

        <TabsContent
          value="history"
          className="playground-scroll min-h-0 flex-1 overflow-y-auto p-2"
        >
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center text-xs text-muted-foreground">
              <History className="mb-2 h-6 w-6 opacity-40" />
              <p className="font-medium text-foreground/80">
                No saved generations yet
              </p>
              <p className="mt-1 text-[11px]">
                Generations are stored locally in IndexedDB so you can reopen,
                regenerate, and compare results.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {history.map((entry) => {
                const isActive = entry.id === activeDocId;
                return (
                  <div
                    key={entry.id}
                    className={cn(
                      "rounded-md border p-2 transition-colors",
                      isActive
                        ? "border-primary/50 bg-primary/6"
                        : "border-border/70 bg-background/60 hover:border-border"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenHistoryEntry(entry)}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-xs font-medium text-foreground">
                          {entry.prompt ||
                            (entry.referenceImage?.fileName
                              ? `Reference: ${entry.referenceImage.fileName}`
                              : "Reference image")}
                        </p>
                        <div className="flex shrink-0 items-center gap-1">
                          {entry.referenceImage && (
                            <Badge variant="secondary">Ref</Badge>
                          )}
                          {entry.photo && <Badge variant="default">PNG</Badge>}
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-0.5 font-mono">
                          <Clock className="h-2.5 w-2.5" />
                          {formatDuration(entry.durationMs)}
                        </span>
                        <span>·</span>
                        <span>{entry.metadata.totalElements} els</span>
                        <span>·</span>
                        <span>{formatRelativeTime(entry.timestamp)}</span>
                        {entry.config.labels && (
                          <Badge variant="outline" className="text-[9px]">
                            labels:{entry.config.language}
                          </Badge>
                        )}
                      </div>
                    </button>
                    <div className="mt-2 flex items-center gap-1 border-t border-border/50 pt-1.5">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onRegenerateHistoryEntry(entry)}
                        title="Regenerate with same prompt & config"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Rerun</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onDuplicateHistoryPrompt(entry)}
                        title="Copy prompt into editor"
                      >
                        <CopyPlus className="h-3 w-3" />
                        <span>Clone</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onCompareHistoryEntry(entry)}
                        disabled={history.length < 2}
                        title="Compare side by side"
                      >
                        <Columns2 className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        className="ml-auto text-muted-foreground hover:text-destructive"
                        onClick={() => onDeleteHistoryEntry(entry.id)}
                        title="Delete from local history"
                        aria-label="Delete history entry"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </aside>
  );
}
