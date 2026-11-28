"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatBytes, type SvgDiagnostics } from "@/lib/svg/metadata";
import type { ActiveSvgDocument } from "@/types/playground";

export interface MetadataPanelProps {
  doc: ActiveSvgDocument;
  currentDiagnostics: SvgDiagnostics;
  hasEdits: boolean;
}

function MetricRow({
  label,
  original,
  current,
}: {
  label: string;
  original: string | number;
  current?: string | number;
}) {
  const changed = current !== undefined && String(current) !== String(original);
  return (
    <div className="flex items-center justify-between gap-2 py-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5 font-mono text-[11px]">
        <span className="text-foreground">{original}</span>
        {changed && (
          <Badge variant="default" className="font-mono text-[10px]">
            → {current}
          </Badge>
        )}
      </div>
    </div>
  );
}

export function MetadataPanel({
  doc,
  currentDiagnostics,
  hasEdits,
}: MetadataPanelProps) {
  const orig = doc.originalMetadata;
  const sortedTags = Object.entries(currentDiagnostics.tagCounts).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="playground-scroll flex h-full flex-col divide-y divide-border overflow-y-auto">
      {/* Generation Request Info */}
      <div className="space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Request &amp; Source
          </span>
          <Badge
            variant={
              doc.source === "f13-api"
                ? "success"
                : doc.source === "import"
                  ? "secondary"
                  : "outline"
            }
          >
            {doc.source === "f13-api"
              ? "F13 Espresso API"
              : doc.source === "import"
                ? "Local Import"
                : "Local Sample"}
          </Badge>
        </div>

        <div className="rounded-md border border-border/70 bg-muted/30 p-2 text-xs text-foreground">
          {doc.prompt}
        </div>

        <div className="divide-y divide-border/50">
          <MetricRow
            label="Duration"
            original={
              doc.durationMs > 0
                ? `${(doc.durationMs / 1000).toFixed(2)}s (${doc.durationMs} ms)`
                : "—"
            }
          />
          <MetricRow
            label="Config"
            original={`labels=${doc.config.labels}, lang=${doc.config.language}, photo=${doc.config.photo}`}
          />
          <div className="flex items-center justify-between py-1 text-xs">
            <span className="text-muted-foreground">Reference image</span>
            {doc.referenceImage ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="max-w-36 truncate">
                  {doc.referenceImage.fileName || "Attached"}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <XCircle className="h-3.5 w-3.5" />
                None
              </span>
            )}
          </div>
          <div className="flex items-center justify-between py-1 text-xs">
            <span className="text-muted-foreground">Aligned PNG returned</span>
            {doc.photo ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Yes
                {doc.photo.width && doc.photo.height
                  ? ` (${doc.photo.width}×${doc.photo.height})`
                  : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <XCircle className="h-3.5 w-3.5" />
                No
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Original F13 Output vs Current Editor Diagnostics */}
      <div className="space-y-1.5 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            SVG Diagnostics
          </span>
          {hasEdits ? (
            <Badge variant="default">Original → Edited</Badge>
          ) : (
            <Badge variant="outline">Original (unedited)</Badge>
          )}
        </div>

        <div className="divide-y divide-border/50">
          <MetricRow
            label="SVG size"
            original={formatBytes(orig.sizeBytes)}
            current={hasEdits ? formatBytes(currentDiagnostics.sizeBytes) : undefined}
          />
          <MetricRow
            label="Width × Height"
            original={`${orig.width ?? "auto"} × ${orig.height ?? "auto"}`}
            current={
              hasEdits
                ? `${currentDiagnostics.width ?? "auto"} × ${currentDiagnostics.height ?? "auto"}`
                : undefined
            }
          />
          <MetricRow
            label="ViewBox"
            original={orig.viewBox ?? "none"}
            current={hasEdits ? (currentDiagnostics.viewBox ?? "none") : undefined}
          />
          <MetricRow
            label="Total elements"
            original={orig.totalElements}
            current={hasEdits ? currentDiagnostics.totalElements : undefined}
          />
          <MetricRow
            label="Paths (<path>)"
            original={orig.pathCount}
            current={hasEdits ? currentDiagnostics.pathCount : undefined}
          />
          <MetricRow
            label="Groups (<g>)"
            original={orig.groupCount}
            current={hasEdits ? currentDiagnostics.groupCount : undefined}
          />
          <MetricRow
            label="Text (<text>)"
            original={orig.textCount}
            current={hasEdits ? currentDiagnostics.textCount : undefined}
          />
          <MetricRow
            label="Explicit IDs"
            original={orig.explicitIdCount}
            current={hasEdits ? currentDiagnostics.explicitIdCount : undefined}
          />
          <MetricRow
            label="Unique colours"
            original={orig.uniqueColors.length}
            current={
              hasEdits ? currentDiagnostics.uniqueColors.length : undefined
            }
          />
        </div>
      </div>

      {/* Element Tag Breakdown */}
      <div className="space-y-2 p-3">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Element Tag Breakdown
        </span>
        <div className="flex flex-wrap gap-1.5">
          {sortedTags.map(([tag, count]) => (
            <Badge key={tag} variant="secondary" className="font-mono">
              &lt;{tag}&gt; × {count}
            </Badge>
          ))}
        </div>
      </div>

      {/* Sanitization Warnings */}
      {doc.sanitizationWarnings.length > 0 && (
        <div className="space-y-1.5 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Sanitization Notes ({doc.sanitizationWarnings.length})</span>
          </div>
          <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
            {doc.sanitizationWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
