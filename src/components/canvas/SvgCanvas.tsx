"use client";

import * as React from "react";
import {
  Grid2x2,
  Hand,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  MousePointer2,
  RotateCcw,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { F13PhotoResult } from "@/lib/f13/types";
import { EDITOR_ID_ATTR, type SvgNodeInfo } from "@/lib/svg/parser";
import { cn } from "@/lib/utils";
import type { CanvasBackground, PhotoCompareMode } from "@/types/playground";

export interface SvgCanvasProps {
  svgMarkup: string;
  photo: F13PhotoResult | null;
  nodeMap: Record<string, SvgNodeInfo>;
  selectedEditorId: string | null;
  hoveredEditorId: string | null;
  background: CanvasBackground;
  compareMode: PhotoCompareMode;
  overlayOpacity: number;
  isGenerating: boolean;
  onSelectElement: (editorId: string | null) => void;
  onHoverElement: (editorId: string | null) => void;
  onBackgroundChange: (bg: CanvasBackground) => void;
  onCompareModeChange: (mode: PhotoCompareMode) => void;
  onOverlayOpacityChange: (opacity: number) => void;
}

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 8;

export function SvgCanvas({
  svgMarkup,
  photo,
  nodeMap,
  selectedEditorId,
  hoveredEditorId,
  background,
  compareMode,
  overlayOpacity,
  isGenerating,
  onSelectElement,
  onHoverElement,
  onBackgroundChange,
  onCompareModeChange,
  onOverlayOpacityChange,
}: SvgCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const svgStageRef = React.useRef<HTMLDivElement>(null);

  const [toolMode, setToolMode] = React.useState<"select" | "pan">("select");
  const [zoom, setZoom] = React.useState<number>(1);
  const [pan, setPan] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const [dragStart, setDragStart] = React.useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [sliderPosition, setSliderPosition] = React.useState(50);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const effectiveCompareMode: PhotoCompareMode = photo ? compareMode : "svg";
  const photoDataUrl = React.useMemo(() => {
    if (!photo) return null;
    const fmt = photo.format || "png";
    return `data:image/${fmt};base64,${photo.b64Json}`;
  }, [photo]);

  // Synchronize live selection & hover attributes on the rendered inline SVG DOM
  React.useEffect(() => {
    const stage = svgStageRef.current;
    if (!stage) return;

    const prevSelected = stage.querySelectorAll('[data-f13-selected="true"]');
    prevSelected.forEach((el) => el.removeAttribute("data-f13-selected"));

    const prevHovered = stage.querySelectorAll('[data-f13-hovered="true"]');
    prevHovered.forEach((el) => el.removeAttribute("data-f13-hovered"));

    if (selectedEditorId) {
      const target = stage.querySelector(
        `[${EDITOR_ID_ATTR}="${CSS.escape(selectedEditorId)}"]`
      );
      if (target) {
        target.setAttribute("data-f13-selected", "true");
      }
    }

    if (hoveredEditorId && hoveredEditorId !== selectedEditorId) {
      const target = stage.querySelector(
        `[${EDITOR_ID_ATTR}="${CSS.escape(hoveredEditorId)}"]`
      );
      if (target) {
        target.setAttribute("data-f13-hovered", "true");
      }
    }
  }, [svgMarkup, selectedEditorId, hoveredEditorId, effectiveCompareMode]);

  // Fullscreen listener
  React.useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const resetViewport = React.useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomBy = React.useCallback((factor: number) => {
    setZoom((prev) =>
      Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev * factor).toFixed(3))))
    );
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomBy(factor);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (toolMode === "pan" || event.button === 1) {
      event.preventDefault();
      setIsDragging(true);
      setDragStart({ x: event.clientX - pan.x, y: event.clientY - pan.y });
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setPan({
        x: event.clientX - dragStart.x,
        y: event.clientY - dragStart.y,
      });
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const resolveSelectableEditorId = (target: EventTarget | null): string | null => {
    let el = target as Element | null;
    while (el && el !== svgStageRef.current) {
      const eid = el.getAttribute?.(EDITOR_ID_ATTR);
      if (eid && nodeMap[eid]?.isSelectable) {
        return eid;
      }
      el = el.parentElement;
    }
    return null;
  };

  const handleStageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (toolMode !== "select") return;
    const eid = resolveSelectableEditorId(event.target);
    onSelectElement(eid);
  };

  const handleStageMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (toolMode !== "select" || isDragging) return;
    const eid = resolveSelectableEditorId(event.target);
    if (eid !== hoveredEditorId) {
      onHoverElement(eid);
    }
  };

  const frameBgClass =
    background === "checkerboard"
      ? "bg-checkerboard"
      : background === "white"
        ? "bg-white"
        : "bg-[#111318]";

  return (
    <section
      ref={containerRef}
      className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-canvas-bg select-none"
    >
      {/* Top Canvas Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel/90 px-3 py-1.5 backdrop-blur-xs">
        {/* Tool mode + Background */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-md border border-border bg-muted/60 p-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={toolMode === "select" ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => setToolMode("select")}
                  className={cn(
                    toolMode === "select" && "bg-background shadow-xs"
                  )}
                >
                  <MousePointer2 className="h-3 w-3" />
                  <span>Select</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Click SVG elements to inspect &amp; edit</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={toolMode === "pan" ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => setToolMode("pan")}
                  className={cn(toolMode === "pan" && "bg-background shadow-xs")}
                >
                  <Hand className="h-3 w-3" />
                  <span>Pan</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Drag canvas to pan viewport</TooltipContent>
            </Tooltip>
          </div>

          <div className="h-4 w-px bg-border" />

          {/* Background switcher */}
          <div
            className="inline-flex rounded-md border border-border bg-muted/60 p-0.5"
            role="group"
            aria-label="Canvas background"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onBackgroundChange("checkerboard")}
                  className={cn(
                    "flex h-6 items-center gap-1 rounded px-2 text-[11px] cursor-pointer",
                    background === "checkerboard"
                      ? "bg-background font-medium text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Grid2x2 className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Transparent checkerboard</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onBackgroundChange("white")}
                  className={cn(
                    "flex h-6 items-center gap-1 rounded px-2 text-[11px] cursor-pointer",
                    background === "white"
                      ? "bg-background font-medium text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full border border-neutral-400 bg-white" />
                </button>
              </TooltipTrigger>
              <TooltipContent>White background</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onBackgroundChange("dark")}
                  className={cn(
                    "flex h-6 items-center gap-1 rounded px-2 text-[11px] cursor-pointer",
                    background === "dark"
                      ? "bg-background font-medium text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full border border-neutral-500 bg-[#111318]" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Dark background</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Photo / Vector Comparison Controls */}
        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex items-center rounded-md border border-border bg-muted/60 p-0.5"
            role="group"
            aria-label="Photo comparison mode"
          >
            {(
              [
                { id: "svg", label: "SVG" },
                { id: "photo", label: "Photo" },
                { id: "side-by-side", label: "Split" },
                { id: "overlay", label: "Overlay" },
                { id: "slider", label: "Slider" },
              ] as const
            ).map((mode) => {
              const disabled = mode.id !== "svg" && !photo;
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onCompareModeChange(mode.id)}
                  title={
                    disabled
                      ? "Enable 'Aligned photo PNG' and generate a drawing or diagram to compare"
                      : `View mode: ${mode.label}`
                  }
                  className={cn(
                    "h-6 rounded px-2 text-[11px] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
                    effectiveCompareMode === mode.id
                      ? "bg-background font-medium text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
          {!photo && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="hidden xl:inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  <ImageIcon className="h-3 w-3 opacity-60" />
                  No aligned PNG
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">
                No aligned PNG was returned for this graphic. Toggle &quot;Aligned
                photo PNG&quot; on drawings or diagrams (best effort).
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Zoom & Fullscreen */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => zoomBy(1 / 1.25)}
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out</TooltipContent>
          </Tooltip>

          <span className="min-w-11 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => zoomBy(1.25)}
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={resetViewport}
                aria-label="Fit to viewport"
              >
                <Scan className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fit / Reset viewport</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Overlay / Slider sub-controls */}
      {photo && effectiveCompareMode === "overlay" && (
        <div className="flex items-center justify-center gap-3 border-b border-border bg-panel/70 px-4 py-1.5 text-xs">
          <span className="text-muted-foreground">Photo</span>
          <Slider
            className="w-44"
            min={0}
            max={100}
            step={1}
            value={[Math.round(overlayOpacity * 100)]}
            onValueChange={([v]) => onOverlayOpacityChange(v / 100)}
          />
          <span className="text-muted-foreground">SVG</span>
          <span className="font-mono text-[11px] tabular-nums text-foreground">
            {Math.round(overlayOpacity * 100)}%
          </span>
        </div>
      )}

      {photo && effectiveCompareMode === "slider" && (
        <div className="flex items-center justify-center gap-3 border-b border-border bg-panel/70 px-4 py-1.5 text-xs">
          <span className="text-muted-foreground">Before (Photo)</span>
          <Slider
            className="w-48"
            min={0}
            max={100}
            step={1}
            value={[sliderPosition]}
            onValueChange={([v]) => setSliderPosition(v)}
          />
          <span className="text-muted-foreground">After (SVG)</span>
          <span className="font-mono text-[11px] tabular-nums text-foreground">
            {sliderPosition}%
          </span>
        </div>
      )}

      {/* Main Viewport Stage */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={(e) => {
          if (e.target === e.currentTarget && toolMode === "select") {
            onSelectElement(null);
          }
        }}
        className={cn(
          "relative flex flex-1 items-center justify-center overflow-hidden p-6",
          toolMode === "pan"
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-default"
        )}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          className="transition-transform duration-75 will-change-transform"
        >
          {effectiveCompareMode === "side-by-side" && photoDataUrl ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-center text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Aligned Photo (PNG)
                </span>
                <div
                  className={cn(
                    "relative h-[460px] w-[460px] overflow-hidden rounded-lg border border-border shadow-sm",
                    frameBgClass
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoDataUrl}
                    alt="Aligned F13 generated photo"
                    className="h-full w-full object-contain"
                    draggable={false}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-center text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Generated SVG (Interactive)
                </span>
                <div
                  ref={svgStageRef}
                  onClick={handleStageClick}
                  onMouseMove={handleStageMouseMove}
                  onMouseLeave={() => onHoverElement(null)}
                  className={cn(
                    "f13-svg-stage relative h-[460px] w-[460px] overflow-hidden rounded-lg border border-border p-3 shadow-sm",
                    frameBgClass
                  )}
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
              </div>
            </div>
          ) : effectiveCompareMode === "photo" && photoDataUrl ? (
            <div
              className={cn(
                "relative h-[560px] w-[680px] max-w-[72vw] overflow-hidden rounded-lg border border-border shadow-sm",
                frameBgClass
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Aligned F13 generated photo"
                className="h-full w-full object-contain"
                draggable={false}
              />
            </div>
          ) : effectiveCompareMode === "overlay" && photoDataUrl ? (
            <div
              className={cn(
                "relative h-[560px] w-[560px] overflow-hidden rounded-lg border border-border shadow-sm",
                frameBgClass
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Aligned F13 generated photo"
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                draggable={false}
              />
              <div
                ref={svgStageRef}
                onClick={handleStageClick}
                onMouseMove={handleStageMouseMove}
                onMouseLeave={() => onHoverElement(null)}
                style={{ opacity: overlayOpacity }}
                className="f13-svg-stage absolute inset-0 h-full w-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            </div>
          ) : effectiveCompareMode === "slider" && photoDataUrl ? (
            <div
              className={cn(
                "relative h-[560px] w-[560px] overflow-hidden rounded-lg border border-border shadow-sm",
                frameBgClass
              )}
            >
              {/* Bottom layer: Photo */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoDataUrl}
                alt="Aligned F13 generated photo"
                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                draggable={false}
              />
              {/* Clipped top layer: SVG */}
              <div
                ref={svgStageRef}
                onClick={handleStageClick}
                onMouseMove={handleStageMouseMove}
                onMouseLeave={() => onHoverElement(null)}
                style={{
                  clipPath: `inset(0 0 0 ${sliderPosition}%)`,
                }}
                className="f13-svg-stage absolute inset-0 h-full w-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
              {/* Divider line */}
              <div
                style={{ left: `${sliderPosition}%` }}
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary shadow"
              />
            </div>
          ) : (
            <div
              ref={svgStageRef}
              onClick={handleStageClick}
              onMouseMove={handleStageMouseMove}
              onMouseLeave={() => onHoverElement(null)}
              className={cn(
                "f13-svg-stage relative flex h-[540px] w-[680px] max-w-[70vw] items-center justify-center rounded-lg border border-border p-4 shadow-sm",
                frameBgClass
              )}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          )}
        </div>

        {/* Bottom status bar overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="pointer-events-auto flex items-center gap-2 rounded-md border border-border bg-panel/90 px-2.5 py-1 shadow-xs backdrop-blur-xs">
            {selectedEditorId && nodeMap[selectedEditorId] ? (
              <>
                <span className="font-mono text-primary">
                  &lt;{nodeMap[selectedEditorId].tagName}&gt;
                </span>
                <span className="max-w-44 truncate text-foreground">
                  {nodeMap[selectedEditorId].label}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectElement(null)}
                  className="ml-1 text-[10px] text-muted-foreground underline hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              </>
            ) : (
              <span>
                {toolMode === "select"
                  ? "Click any shape or text to inspect and edit"
                  : "Drag to pan · Scroll to zoom"}
              </span>
            )}
          </div>

          {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
            <Button
              variant="outline"
              size="xs"
              onClick={resetViewport}
              className="pointer-events-auto bg-panel/90 backdrop-blur-xs"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset view</span>
            </Button>
          )}
        </div>

        {/* Subtle generating veil */}
        {isGenerating && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/30 backdrop-blur-[1px]">
            <div className="rounded-lg border border-border bg-panel px-4 py-2.5 text-xs font-medium text-foreground shadow-md">
              Waiting for F13 Espresso response…
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
