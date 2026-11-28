"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  Search,
  Shapes,
  Type,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TEXT_TAGS, type SvgNodeInfo } from "@/lib/svg/parser";
import { cn } from "@/lib/utils";

export interface LayersPanelProps {
  root: SvgNodeInfo | null;
  selectedEditorId: string | null;
  hoveredEditorId: string | null;
  onSelectElement: (editorId: string | null) => void;
  onHoverElement: (editorId: string | null) => void;
  onToggleVisibility: (editorId: string) => void;
}

function collectGroupIds(node: SvgNodeInfo, acc: Set<string>) {
  if (node.children.length > 0) {
    acc.add(node.editorId);
    for (const child of node.children) {
      collectGroupIds(child, acc);
    }
  }
}

function nodeMatchesQuery(node: SvgNodeInfo, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (
    node.tagName.toLowerCase().includes(q) ||
    node.label.toLowerCase().includes(q) ||
    (node.domId && node.domId.toLowerCase().includes(q)) ||
    (node.textContent && node.textContent.toLowerCase().includes(q))
  ) {
    return true;
  }
  return node.children.some((child) => nodeMatchesQuery(child, q));
}

export function LayersPanel({
  root,
  selectedEditorId,
  hoveredEditorId,
  onSelectElement,
  onHoverElement,
  onToggleVisibility,
}: LayersPanelProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [toggledIds, setToggledIds] = React.useState<Record<string, boolean>>({});

  const isNodeExpanded = React.useCallback(
    (node: SvgNodeInfo): boolean => {
      if (searchQuery) return true;
      if (node.editorId in toggledIds) {
        return toggledIds[node.editorId];
      }
      return node.depth <= 1;
    },
    [searchQuery, toggledIds]
  );

  const toggleExpand = (node: SvgNodeInfo) => {
    const currentlyExpanded = isNodeExpanded(node);
    setToggledIds((prev) => ({
      ...prev,
      [node.editorId]: !currentlyExpanded,
    }));
  };

  const expandAll = () => {
    if (!root) return;
    const all = new Set<string>();
    collectGroupIds(root, all);
    const next: Record<string, boolean> = {};
    all.forEach((id) => {
      next[id] = true;
    });
    setToggledIds(next);
  };

  const collapseAll = () => {
    if (!root) return;
    const all = new Set<string>();
    collectGroupIds(root, all);
    const next: Record<string, boolean> = {};
    all.forEach((id) => {
      next[id] = id === root.editorId;
    });
    setToggledIds(next);
  };

  if (!root) {
    return (
      <div className="p-4 text-xs text-muted-foreground">
        No parsed SVG document available.
      </div>
    );
  }

  const renderNode = (node: SvgNodeInfo) => {
    if (searchQuery && !nodeMatchesQuery(node, searchQuery)) {
      return null;
    }

    const hasChildren = node.children.length > 0;
    const isExpanded = isNodeExpanded(node);
    const isSelected = selectedEditorId === node.editorId;
    const isHovered = hoveredEditorId === node.editorId;
    const tagLower = node.tagName.toLowerCase();
    const isGroup = tagLower === "g" || tagLower === "svg";
    const isText = TEXT_TAGS.has(tagLower);

    return (
      <div key={node.editorId}>
        <div
          style={{ paddingLeft: `${node.depth * 12 + 6}px` }}
          onMouseEnter={() => {
            if (node.isSelectable) onHoverElement(node.editorId);
          }}
          onMouseLeave={() => onHoverElement(null)}
          onClick={() => {
            if (node.isSelectable) {
              onSelectElement(node.editorId);
            }
          }}
          className={cn(
            "group flex items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors",
            node.isSelectable ? "cursor-pointer" : "cursor-default opacity-65",
            isSelected
              ? "bg-primary/15 text-foreground font-medium"
              : isHovered
                ? "bg-accent/70 text-foreground"
                : "hover:bg-accent/50 text-foreground/90"
          )}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node);
              }}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-muted cursor-pointer"
              aria-label={isExpanded ? "Collapse group" : "Expand group"}
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
              )}
            </button>
          ) : (
            <span className="h-4 w-4 shrink-0" />
          )}

          {isGroup ? (
            <Folder className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : isText ? (
            <Type className="h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400" />
          ) : (
            <Shapes className="h-3 w-3 shrink-0 text-muted-foreground" />
          )}

          <span className="font-mono text-[10px] text-muted-foreground shrink-0">
            {node.tagName}
          </span>

          <span className="min-w-0 flex-1 truncate text-[11px]">
            {node.domId ? `#${node.domId}` : node.label}
          </span>

          {!node.isSelectable && tagLower !== "svg" && (
            <Badge variant="outline" className="text-[9px] shrink-0">
              defs
            </Badge>
          )}

          {node.isSelectable && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility(node.editorId);
              }}
              aria-label={node.isVisible ? "Hide element" : "Show element"}
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-muted cursor-pointer",
                node.isVisible
                  ? "opacity-0 group-hover:opacity-100 text-muted-foreground"
                  : "opacity-100 text-amber-600 dark:text-amber-400"
              )}
            >
              {node.isVisible ? (
                <Eye className="h-3 w-3" />
              ) : (
                <EyeOff className="h-3 w-3" />
              )}
            </button>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div>{node.children.map((child) => renderNode(child))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1.5 border-b border-border p-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter layers, tags, IDs, text…"
            className="h-7 w-full rounded border border-border bg-background pl-6 pr-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <Button variant="ghost" size="xs" onClick={expandAll}>
          Expand
        </Button>
        <Button variant="ghost" size="xs" onClick={collapseAll}>
          Collapse
        </Button>
      </div>
      <div className="playground-scroll flex-1 overflow-y-auto p-1.5">
        {renderNode(root)}
      </div>
    </div>
  );
}
