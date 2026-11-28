"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { GenerationHistoryEntry } from "@/lib/storage/history";
import { formatBytes } from "@/lib/svg/metadata";

export interface HistoryCompareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  history: GenerationHistoryEntry[];
  initialLeftId?: string;
  initialRightId?: string;
}

export function HistoryCompareDialog({
  open,
  onOpenChange,
  history,
  initialLeftId,
  initialRightId,
}: HistoryCompareDialogProps) {
  const [selectedLeftId, setSelectedLeftId] = React.useState<string>("");
  const [selectedRightId, setSelectedRightId] = React.useState<string>("");

  const effectiveLeftId =
    (selectedLeftId && history.some((h) => h.id === selectedLeftId)
      ? selectedLeftId
      : initialLeftId && history.some((h) => h.id === initialLeftId)
        ? initialLeftId
        : history[0]?.id) ?? "";

  const effectiveRightId =
    (selectedRightId && history.some((h) => h.id === selectedRightId)
      ? selectedRightId
      : initialRightId &&
          initialRightId !== effectiveLeftId &&
          history.some((h) => h.id === initialRightId)
        ? initialRightId
        : history.find((h) => h.id !== effectiveLeftId)?.id ?? history[0]?.id) ??
    "";

  const left = history.find((h) => h.id === effectiveLeftId) ?? history[0];
  const right = history.find((h) => h.id === effectiveRightId) ?? history[1];

  const renderColumn = (
    entry: GenerationHistoryEntry | undefined,
    selectedId: string,
    onChange: (id: string) => void,
    label: string
  ) => (
    <div className="flex flex-col gap-2.5 rounded-md border border-border bg-panel p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <select
          value={selectedId}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 max-w-[260px] rounded border border-border bg-background px-2 text-xs text-foreground"
        >
          {history.map((item) => (
            <option key={item.id} value={item.id}>
              {item.prompt.slice(0, 46)} ({new Date(item.timestamp).toLocaleTimeString()})
            </option>
          ))}
        </select>
      </div>

      {entry ? (
        <>
          <div
            className="f13-svg-stage bg-checkerboard flex h-[320px] items-center justify-center overflow-hidden rounded border border-border p-3"
            dangerouslySetInnerHTML={{ __html: entry.sanitizedOriginalSvg }}
          />
          <p className="line-clamp-2 text-xs font-medium text-foreground">
            {entry.prompt}
          </p>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <Badge variant="outline" className="font-mono">
              {(entry.durationMs / 1000).toFixed(1)}s
            </Badge>
            <Badge variant="outline" className="font-mono">
              {formatBytes(entry.metadata.sizeBytes)}
            </Badge>
            <Badge variant="outline" className="font-mono">
              {entry.metadata.totalElements} els
            </Badge>
            <Badge variant="outline" className="font-mono">
              {entry.metadata.pathCount} paths
            </Badge>
            <Badge variant="outline" className="font-mono">
              {entry.metadata.uniqueColors.length} colors
            </Badge>
            {entry.config.labels && (
              <Badge variant="secondary">labels:{entry.config.language}</Badge>
            )}
          </div>
        </>
      ) : (
        <div className="flex h-[320px] items-center justify-center text-xs text-muted-foreground">
          Select a generation
        </div>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Compare SVG Generations</DialogTitle>
          <DialogDescription>
            Evaluate consistency, structure, and prompt variations side by side.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {renderColumn(left, effectiveLeftId, setSelectedLeftId, "Generation A")}
          {renderColumn(right, effectiveRightId, setSelectedRightId, "Generation B")}
        </div>
      </DialogContent>
    </Dialog>
  );
}
