"use client";

import * as React from "react";
import {
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  FileCode,
  FileImage,
  FlaskConical,
  Layers,
  Moon,
  Plus,
  Redo2,
  RotateCcw,
  Sun,
  Undo2,
  Upload,
} from "lucide-react";
import type { WorkspaceMode } from "@/types/playground";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface TopToolbarProps {
  workspaceMode: WorkspaceMode;
  canUndo: boolean;
  canRedo: boolean;
  hasEdits: boolean;
  hasPhoto: boolean;
  historyCount: number;
  resolvedScheme: "light" | "dark";
  onWorkspaceModeChange: (mode: WorkspaceMode) => void;
  onNewGeneration: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetEdits: () => void;
  onImportSvgFile: (file: File) => void;
  onCopySvg: () => void;
  onDownloadEditedSvg: () => void;
  onDownloadOriginalSvg: () => void;
  onExportPng: () => void;
  onDownloadAlignedPhoto: () => void;
  onCopyHtmlEmbed: () => void;
  onCopyReactComponent: () => void;
  onOpenCompareModal: () => void;
  onToggleTheme: () => void;
}

export function TopToolbar({
  workspaceMode,
  canUndo,
  canRedo,
  hasEdits,
  hasPhoto,
  historyCount,
  resolvedScheme,
  onWorkspaceModeChange,
  onNewGeneration,
  onUndo,
  onRedo,
  onResetEdits,
  onImportSvgFile,
  onCopySvg,
  onDownloadEditedSvg,
  onDownloadOriginalSvg,
  onExportPng,
  onDownloadAlignedPhoto,
  onCopyHtmlEmbed,
  onCopyReactComponent,
  onOpenCompareModal,
  onToggleTheme,
}: TopToolbarProps) {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [copiedFeedback, setCopiedFeedback] = React.useState(false);

  const handleCopyClick = () => {
    onCopySvg();
    setCopiedFeedback(true);
    window.setTimeout(() => setCopiedFeedback(false), 1600);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportSvgFile(file);
    }
    event.target.value = "";
  };

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-panel px-3 select-none">
      {/* Left: Brand & New */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-foreground text-[11px] font-bold tracking-tight text-background">
            F13
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            F13 Playground
          </span>
          <Badge variant="outline" className="hidden sm:inline-flex font-mono">
            espresso
          </Badge>
        </div>

        <div className="h-4 w-px bg-border" />

        {/* Workspace Mode Switcher */}
        <div
          className="inline-flex rounded-md border border-border bg-muted/60 p-0.5"
          role="tablist"
          aria-label="Workspace mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === "playground"}
            onClick={() => onWorkspaceModeChange("playground")}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] transition-colors cursor-pointer ${
              workspaceMode === "playground"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="h-3 w-3" />
            <span>Playground</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === "consistency"}
            onClick={() => onWorkspaceModeChange("consistency")}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] transition-colors cursor-pointer ${
              workspaceMode === "consistency"
                ? "bg-background font-medium text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FlaskConical className="h-3 w-3" />
            <span>Consistency Lab</span>
          </button>
        </div>

        {workspaceMode === "playground" && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={onNewGeneration}>
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden md:inline">New</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Focus prompt for a new generation</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Center: History / Edit actions */}
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo (⌘Z / Ctrl+Z)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo (⌘⇧Z / Ctrl+Y)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetEdits}
              disabled={!hasEdits}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Reset edits</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Restore sanitized original SVG</TooltipContent>
        </Tooltip>

        <div className="mx-1 h-4 w-px bg-border" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={onOpenCompareModal}
              disabled={historyCount < 2}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Compare</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {historyCount < 2
              ? "Generate at least 2 SVGs to compare side by side"
              : "Compare two generations side by side"}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Right: Import, Copy, Export, Theme */}
      <div className="flex items-center gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          className="hidden"
          onChange={handleFileChange}
        />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import SVG</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Local editor feature only — imported SVGs are never sent to F13
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" onClick={handleCopyClick}>
              {copiedFeedback ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {copiedFeedback ? "Copied" : "Copy SVG"}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy current edited SVG markup</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="default" size="sm">
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Download Files</DropdownMenuLabel>
            <DropdownMenuItem onClick={onDownloadEditedSvg}>
              <Download className="h-3.5 w-3.5" />
              <span>Edited SVG (.svg)</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownloadOriginalSvg}>
              <Download className="h-3.5 w-3.5" />
              <span>Sanitized Original (.svg)</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportPng}>
              <FileImage className="h-3.5 w-3.5" />
              <span>Export Current as PNG (2×)</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onDownloadAlignedPhoto}
              disabled={!hasPhoto}
            >
              <FileImage className="h-3.5 w-3.5" />
              <span>
                Aligned Photo PNG {!hasPhoto ? "(unavailable)" : ""}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Copy Snippets</DropdownMenuLabel>
            <DropdownMenuItem onClick={onCopySvg}>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy SVG Markup</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onCopyHtmlEmbed}>
              <FileCode className="h-3.5 w-3.5" />
              <span>Copy HTML Embed</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onCopyReactComponent}>
              <Code2 className="h-3.5 w-3.5" />
              <span>Copy React Component (TSX)</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="h-4 w-px bg-border" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleTheme}
              aria-label={
                resolvedScheme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {resolvedScheme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {resolvedScheme === "dark"
              ? "Switch to light mode"
              : "Switch to dark mode"}
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
