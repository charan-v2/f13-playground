"use client";

import * as React from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EnhancePromptResponse } from "@/lib/gemini/types";

export interface PromptEnhancerCardProps {
  result: EnhancePromptResponse;
  editedEnhancedPrompt: string;
  onEditEnhancedPrompt: (value: string) => void;
  onAccept: () => void;
  onReject: () => void;
}

export function PromptEnhancerCard({
  result,
  editedEnhancedPrompt,
  onEditEnhancedPrompt,
  onAccept,
  onReject,
}: PromptEnhancerCardProps) {
  const [showDetails, setShowDetails] = React.useState(false);

  const spec = result.visualSpecification;

  return (
    <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-2.5 text-xs">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="font-semibold text-foreground">
            Enhanced Prompt Draft
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Badge variant="secondary" className="font-mono text-[9px]">
            {result.detectedCategory}
          </Badge>
          <Badge variant="outline" className="font-mono text-[9px]">
            {result.model}
          </Badge>
        </div>
      </div>

      <textarea
        aria-label="Editable enhanced prompt"
        value={editedEnhancedPrompt}
        onChange={(e) => onEditEnhancedPrompt(e.target.value)}
        rows={4}
        className="w-full resize-none rounded border border-border bg-background px-2 py-1.5 text-[11px] leading-relaxed text-foreground focus:border-primary focus:outline-none"
      />

      {/* Collapsible Visual Specification */}
      <button
        type="button"
        onClick={() => setShowDetails((prev) => !prev)}
        className="flex w-full items-center justify-between text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <span className="inline-flex items-center gap-1">
          {showDetails ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
          Visual specification &amp; caveats (
          {result.potentialLimitations.length})
        </span>
        <span className="font-mono">{(result.durationMs / 1000).toFixed(1)}s</span>
      </button>

      {showDetails && (
        <div className="space-y-2 rounded border border-border/70 bg-background/80 p-2 text-[10px]">
          <div className="grid grid-cols-1 gap-1">
            <div>
              <span className="font-semibold text-muted-foreground">Subject: </span>
              <span className="text-foreground">{spec.subject}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">
                Perspective:{" "}
              </span>
              <span className="text-foreground">{spec.perspective}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">
                Composition:{" "}
              </span>
              <span className="text-foreground">{spec.composition}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">
                Outlines:{" "}
              </span>
              <span className="text-foreground">{spec.outlineStyle}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">Shading: </span>
              <span className="text-foreground">{spec.shading}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">Detail: </span>
              <span className="text-foreground">{spec.detailLevel}</span>
            </div>
            <div>
              <span className="font-semibold text-muted-foreground">
                Background:{" "}
              </span>
              <span className="text-foreground">{spec.background}</span>
            </div>
            {spec.colorPalette.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="font-semibold text-muted-foreground">
                  Requested palette:
                </span>
                {spec.colorPalette.map((color, i) => (
                  <span
                    key={`${color}-${i}`}
                    className="inline-flex items-center gap-1 rounded border border-border px-1 py-0.5 font-mono text-[9px]"
                  >
                    {/^#[0-9a-f]{3,6}$/i.test(color) && (
                      <span
                        className="h-2.5 w-2.5 rounded-xs border border-black/15"
                        style={{ backgroundColor: color }}
                      />
                    )}
                    {color}
                  </span>
                ))}
              </div>
            )}
          </div>

          {result.potentialLimitations.length > 0 && (
            <div className="rounded border border-amber-500/35 bg-amber-500/10 p-1.5 text-amber-800 dark:text-amber-300">
              <div className="mb-0.5 flex items-center gap-1 font-semibold">
                <AlertTriangle className="h-3 w-3" />
                <span>Potential F13 Limitations</span>
              </div>
              <ul className="list-disc space-y-0.5 pl-3.5">
                {result.potentialLimitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5 pt-0.5">
        <Button type="button" variant="ghost" size="xs" onClick={onReject}>
          <X className="h-3 w-3" />
          <span>Reject</span>
        </Button>
        <Button type="button" size="xs" onClick={onAccept}>
          <Check className="h-3 w-3" />
          <span>Accept prompt</span>
        </Button>
      </div>
    </div>
  );
}
