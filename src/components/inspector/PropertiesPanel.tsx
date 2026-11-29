"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  CornerLeftUp,
  Palette,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { StyleProfile } from "@/lib/styles/profiles";
import type { ColorSwatch } from "@/lib/svg/metadata";
import type { SvgNormalizationOptions } from "@/lib/svg/normalize";
import { TEXT_TAGS, type SvgNodeInfo } from "@/lib/svg/parser";
import {
  DEFAULT_ELEMENT_TRANSFORM,
  normalizeColor,
  type ElementTransformState,
  type GlobalTransformState,
} from "@/lib/svg/transforms";

export interface PropertiesPanelProps {
  selectedNode: SvgNodeInfo | null;
  selectedTransform: ElementTransformState;
  globalTransform: GlobalTransformState;
  palette: ColorSwatch[];
  activeStyleProfile: StyleProfile | null;
  hasEdits: boolean;
  onSelectElement: (editorId: string | null) => void;
  onUpdateAttributes: (
    editorId: string,
    updates: Record<string, string | null>
  ) => void;
  onUpdateText: (editorId: string, text: string) => void;
  onToggleVisibility: (editorId: string) => void;
  onUpdateTransform: (editorId: string, next: ElementTransformState) => void;
  onDuplicateElement: (editorId: string) => void;
  onDeleteElement: (editorId: string) => void;
  onReorderElement: (editorId: string, dir: "forward" | "backward") => void;
  onResetElement: (editorId: string) => void;
  onGlobalTransformChange: (next: GlobalTransformState) => void;
  onReplaceColorGlobally: (fromColor: string, toColor: string) => void;
  onRecolorGlobally: (color: string) => void;
  onApplyNormalization: (options: SvgNormalizationOptions) => void;
  onPrintColoringPage: () => void;
  onResetAllEdits: () => void;
}

export function PropertiesPanel({
  selectedNode,
  selectedTransform,
  globalTransform,
  palette,
  activeStyleProfile,
  hasEdits,
  onSelectElement,
  onUpdateAttributes,
  onUpdateText,
  onToggleVisibility,
  onUpdateTransform,
  onDuplicateElement,
  onDeleteElement,
  onReorderElement,
  onResetElement,
  onGlobalTransformChange,
  onReplaceColorGlobally,
  onRecolorGlobally,
  onApplyNormalization,
  onPrintColoringPage,
  onResetAllEdits,
}: PropertiesPanelProps) {
  const [uniformScale, setUniformScale] = React.useState(true);
  const [activePaletteColor, setActivePaletteColor] = React.useState<
    string | null
  >(null);
  const [replacementColor, setReplacementColor] = React.useState("#2563eb");
  const [globalTintColor, setGlobalTintColor] = React.useState("#2563eb");
  const [normSnapPalette, setNormSnapPalette] = React.useState(true);
  const [normViewBox, setNormViewBox] = React.useState(true);
  const [normSize, setNormSize] = React.useState(512);
  const [normPadding, setNormPadding] = React.useState(32);
  const [normStroke, setNormStroke] = React.useState(false);
  const [normStrokeWidth, setNormStrokeWidth] = React.useState(2);

  const isTextNode = selectedNode
    ? TEXT_TAGS.has(selectedNode.tagName.toLowerCase())
    : false;

  const currentFill = selectedNode?.attributes.fill ?? "";
  const normalizedFill = normalizeColor(currentFill) ?? "#000000";
  const currentStroke = selectedNode?.attributes.stroke ?? "";
  const normalizedStroke = normalizeColor(currentStroke) ?? "#000000";
  const currentStrokeWidth = parseFloat(
    selectedNode?.attributes["stroke-width"] ?? "1"
  );
  const currentOpacity = Math.round(
    Math.min(
      1,
      Math.max(0, parseFloat(selectedNode?.attributes.opacity ?? "1") || 1)
    ) * 100
  );

  return (
    <div className="playground-scroll flex h-full flex-col divide-y divide-border overflow-y-auto">
      {/* Selected Element Section */}
      {selectedNode ? (
        <div className="space-y-3 p-3">
          {/* Header & operations */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Badge variant="default" className="font-mono">
                  &lt;{selectedNode.tagName}&gt;
                </Badge>
                {selectedNode.domId ? (
                  <span className="truncate font-mono text-[11px] text-foreground">
                    #{selectedNode.domId}
                  </span>
                ) : (
                  <span className="truncate font-mono text-[10px] text-muted-foreground">
                    {selectedNode.editorId}
                  </span>
                )}
              </div>
              {selectedNode.parentEditorId && (
                <button
                  type="button"
                  onClick={() => onSelectElement(selectedNode.parentEditorId)}
                  className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <CornerLeftUp className="h-2.5 w-2.5" />
                  <span>Select parent</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onToggleVisibility(selectedNode.editorId)}
                title={selectedNode.isVisible ? "Hide element" : "Show element"}
              >
                {selectedNode.isVisible ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onDuplicateElement(selectedNode.editorId)}
                title="Duplicate element"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() =>
                  onReorderElement(selectedNode.editorId, "forward")
                }
                title="Bring forward"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() =>
                  onReorderElement(selectedNode.editorId, "backward")
                }
                title="Send backward"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onResetElement(selectedNode.editorId)}
                title="Reset element to original"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => onDeleteElement(selectedNode.editorId)}
                title="Delete element"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Text properties (only for text / tspan) */}
          {isTextNode && (
            <div className="space-y-2 rounded-md border border-border/70 bg-muted/30 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Text
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-muted-foreground">
                  Content
                </label>
                <input
                  type="text"
                  value={selectedNode.textContent ?? ""}
                  onChange={(e) =>
                    onUpdateText(selectedNode.editorId, e.target.value)
                  }
                  className="h-7 w-full rounded border border-border bg-background px-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">
                    Font size
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={240}
                    step={1}
                    value={parseFloat(
                      selectedNode.attributes["font-size"] ?? "14"
                    )}
                    onChange={(e) =>
                      onUpdateAttributes(selectedNode.editorId, {
                        "font-size": e.target.value || null,
                      })
                    }
                    className="h-7 w-full rounded border border-border bg-background px-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">
                    Font weight
                  </label>
                  <select
                    value={selectedNode.attributes["font-weight"] ?? "normal"}
                    onChange={(e) =>
                      onUpdateAttributes(selectedNode.editorId, {
                        "font-weight": e.target.value,
                      })
                    }
                    className="h-7 w-full rounded border border-border bg-background px-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="300">Light (300)</option>
                    <option value="normal">Normal (400)</option>
                    <option value="500">Medium (500)</option>
                    <option value="600">Semibold (600)</option>
                    <option value="bold">Bold (700)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Appearance */}
          <div className="space-y-2.5 rounded-md border border-border/70 bg-muted/30 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Appearance
            </div>

            {/* Fill */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {isTextNode ? "Text colour" : "Fill"}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Fill colour picker"
                  value={normalizedFill}
                  onChange={(e) =>
                    onUpdateAttributes(selectedNode.editorId, {
                      fill: e.target.value,
                    })
                  }
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                />
                <input
                  type="text"
                  aria-label="Fill colour value"
                  value={currentFill}
                  placeholder="inherit / none"
                  onChange={(e) =>
                    onUpdateAttributes(selectedNode.editorId, {
                      fill: e.target.value.trim() || null,
                    })
                  }
                  className="h-6 w-24 rounded border border-border bg-background px-1.5 font-mono text-[11px] text-foreground focus:border-primary focus:outline-none"
                />
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    onUpdateAttributes(selectedNode.editorId, { fill: "none" })
                  }
                  title="Set fill to none"
                >
                  None
                </Button>
              </div>
            </div>

            {/* Stroke (not usually needed for text, still allowed) */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Stroke</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Stroke colour picker"
                  value={normalizedStroke}
                  onChange={(e) =>
                    onUpdateAttributes(selectedNode.editorId, {
                      stroke: e.target.value,
                    })
                  }
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                />
                <input
                  type="text"
                  aria-label="Stroke colour value"
                  value={currentStroke}
                  placeholder="none"
                  onChange={(e) =>
                    onUpdateAttributes(selectedNode.editorId, {
                      stroke: e.target.value.trim() || null,
                    })
                  }
                  className="h-6 w-24 rounded border border-border bg-background px-1.5 font-mono text-[11px] text-foreground focus:border-primary focus:outline-none"
                />
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    onUpdateAttributes(selectedNode.editorId, {
                      stroke: "none",
                    })
                  }
                  title="Set stroke to none"
                >
                  None
                </Button>
              </div>
            </div>

            {/* Stroke width */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Stroke width</span>
              <input
                type="number"
                min={0}
                max={64}
                step={0.5}
                value={Number.isFinite(currentStrokeWidth) ? currentStrokeWidth : 1}
                onChange={(e) =>
                  onUpdateAttributes(selectedNode.editorId, {
                    "stroke-width": e.target.value || null,
                  })
                }
                className="h-6 w-20 rounded border border-border bg-background px-2 font-mono text-[11px] text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            {/* Opacity */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Opacity</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {currentOpacity}%
                </span>
              </div>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[currentOpacity]}
                onValueChange={([v]) =>
                  onUpdateAttributes(selectedNode.editorId, {
                    opacity: v === 100 ? null : String(Number((v / 100).toFixed(2))),
                  })
                }
              />
            </div>
          </div>

          {/* Element Transforms */}
          <div className="space-y-2.5 rounded-md border border-border/70 bg-muted/30 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Transform (preserves existing)
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateTransform(selectedNode.editorId, {
                    ...DEFAULT_ELEMENT_TRANSFORM,
                  })
                }
                className="text-[10px] text-muted-foreground underline hover:text-foreground cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-muted-foreground">
                  Translate X
                </label>
                <input
                  type="number"
                  step={2}
                  value={selectedTransform.translateX}
                  onChange={(e) =>
                    onUpdateTransform(selectedNode.editorId, {
                      ...selectedTransform,
                      translateX: Number(e.target.value) || 0,
                    })
                  }
                  className="h-6 w-full rounded border border-border bg-background px-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-muted-foreground">
                  Translate Y
                </label>
                <input
                  type="number"
                  step={2}
                  value={selectedTransform.translateY}
                  onChange={(e) =>
                    onUpdateTransform(selectedNode.editorId, {
                      ...selectedTransform,
                      translateY: Number(e.target.value) || 0,
                    })
                  }
                  className="h-6 w-full rounded border border-border bg-background px-1.5 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">Rotate</span>
                <span className="font-mono tabular-nums">
                  {selectedTransform.rotate}°
                </span>
              </div>
              <Slider
                min={-180}
                max={180}
                step={1}
                value={[selectedTransform.rotate]}
                onValueChange={([v]) =>
                  onUpdateTransform(selectedNode.editorId, {
                    ...selectedTransform,
                    rotate: v,
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Uniform scale</span>
              <Switch
                checked={uniformScale}
                onCheckedChange={setUniformScale}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-muted-foreground">
                  Scale X
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={5}
                  step={0.05}
                  value={selectedTransform.scaleX}
                  onChange={(e) => {
                    const val = Math.max(0.1, Number(e.target.value) || 1);
                    onUpdateTransform(selectedNode.editorId, {
                      ...selectedTransform,
                      scaleX: val,
                      scaleY: uniformScale ? val : selectedTransform.scaleY,
                    });
                  }}
                  className="h-6 w-full rounded border border-border bg-background px-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-muted-foreground">
                  Scale Y
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={5}
                  step={0.05}
                  value={selectedTransform.scaleY}
                  disabled={uniformScale}
                  onChange={(e) =>
                    onUpdateTransform(selectedNode.editorId, {
                      ...selectedTransform,
                      scaleY: Math.max(0.1, Number(e.target.value) || 1),
                    })
                  }
                  className="h-6 w-full rounded border border-border bg-background px-1.5 font-mono text-[11px] disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant={selectedTransform.flipH ? "default" : "outline"}
                size="xs"
                className="flex-1"
                onClick={() =>
                  onUpdateTransform(selectedNode.editorId, {
                    ...selectedTransform,
                    flipH: !selectedTransform.flipH,
                  })
                }
              >
                <FlipHorizontal className="h-3 w-3" />
                <span>Flip H</span>
              </Button>
              <Button
                variant={selectedTransform.flipV ? "default" : "outline"}
                size="xs"
                className="flex-1"
                onClick={() =>
                  onUpdateTransform(selectedNode.editorId, {
                    ...selectedTransform,
                    flipV: !selectedTransform.flipV,
                  })
                }
              >
                <FlipVertical className="h-3 w-3" />
                <span>Flip V</span>
              </Button>
            </div>
          </div>

          {/* Element Attributes inspection */}
          <details className="rounded-md border border-border/70 bg-muted/20 p-2">
            <summary className="cursor-pointer text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Attributes ({Object.keys(selectedNode.attributes).length})
            </summary>
            <div className="mt-2 space-y-1 font-mono text-[10px]">
              {Object.entries(selectedNode.attributes).map(([k, v]) => (
                <div key={k} className="flex gap-2 break-all">
                  <span className="shrink-0 text-primary">{k}:</span>
                  <span className="text-muted-foreground">
                    {v.length > 90 ? `${v.slice(0, 90)}…` : v}
                  </span>
                </div>
              ))}
            </div>
          </details>
        </div>
      ) : (
        <div className="p-3 text-xs text-muted-foreground">
          Select an element on the canvas or in the{" "}
          <span className="font-medium text-foreground">Layers</span> tree to
          inspect and edit its individual properties.
        </div>
      )}

      {/* Extracted Colour Palette & Global Replacement */}
      <div className="space-y-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Palette className="h-3 w-3" />
            Extracted Palette ({palette.length})
          </span>
        </div>

        {palette.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No explicit fill or stroke colours detected.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {palette.slice(0, 24).map((swatch) => {
                const isSelected = activePaletteColor === swatch.color;
                return (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => {
                      setActivePaletteColor(isSelected ? null : swatch.color);
                      setReplacementColor(swatch.color);
                    }}
                    title={`Replace ${swatch.color} (${swatch.count} uses)`}
                    className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-mono transition-colors cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background hover:border-foreground/40"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-xs border border-black/15"
                      style={{ backgroundColor: swatch.color }}
                    />
                    <span>{swatch.color}</span>
                  </button>
                );
              })}
            </div>

            {activePaletteColor && (
              <div className="flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 p-2">
                <span
                  className="h-5 w-5 shrink-0 rounded border border-black/20"
                  style={{ backgroundColor: activePaletteColor }}
                />
                <span className="text-[10px] text-muted-foreground">→</span>
                <input
                  type="color"
                  aria-label="Replacement colour"
                  value={replacementColor}
                  onChange={(e) => setReplacementColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                />
                <Button
                  size="xs"
                  onClick={() => {
                    onReplaceColorGlobally(
                      activePaletteColor,
                      replacementColor
                    );
                    setActivePaletteColor(null);
                  }}
                >
                  Replace all
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Global SVG Manipulation */}
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Global SVG Controls
          </span>
          {hasEdits && (
            <button
              type="button"
              onClick={onResetAllEdits}
              className="text-[10px] text-primary underline cursor-pointer"
            >
              Reset to original
            </button>
          )}
        </div>

        {/* Scale */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Global scale</span>
            <span className="font-mono text-[11px] tabular-nums">
              {Math.round(globalTransform.scale * 100)}%
            </span>
          </div>
          <Slider
            min={25}
            max={200}
            step={5}
            value={[Math.round(globalTransform.scale * 100)]}
            onValueChange={([v]) =>
              onGlobalTransformChange({
                ...globalTransform,
                scale: v / 100,
              })
            }
          />
        </div>

        {/* Rotate */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Global rotate</span>
            <span className="font-mono text-[11px] tabular-nums">
              {globalTransform.rotate}°
            </span>
          </div>
          <Slider
            min={-180}
            max={180}
            step={5}
            value={[globalTransform.rotate]}
            onValueChange={([v]) =>
              onGlobalTransformChange({
                ...globalTransform,
                rotate: v,
              })
            }
          />
        </div>

        {/* Global Opacity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Global opacity</span>
            <span className="font-mono text-[11px] tabular-nums">
              {Math.round(globalTransform.opacity * 100)}%
            </span>
          </div>
          <Slider
            min={10}
            max={100}
            step={5}
            value={[Math.round(globalTransform.opacity * 100)]}
            onValueChange={([v]) =>
              onGlobalTransformChange({
                ...globalTransform,
                opacity: v / 100,
              })
            }
          />
        </div>

        {/* Flip & Grayscale */}
        <div className="flex items-center gap-1.5">
          <Button
            variant={globalTransform.flipH ? "default" : "outline"}
            size="xs"
            className="flex-1"
            onClick={() =>
              onGlobalTransformChange({
                ...globalTransform,
                flipH: !globalTransform.flipH,
              })
            }
          >
            <FlipHorizontal className="h-3 w-3" />
            <span>Flip H</span>
          </Button>
          <Button
            variant={globalTransform.flipV ? "default" : "outline"}
            size="xs"
            className="flex-1"
            onClick={() =>
              onGlobalTransformChange({
                ...globalTransform,
                flipV: !globalTransform.flipV,
              })
            }
          >
            <FlipVertical className="h-3 w-3" />
            <span>Flip V</span>
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Grayscale</span>
          <Switch
            aria-label="Grayscale"
            checked={globalTransform.grayscale}
            onCheckedChange={(checked) =>
              onGlobalTransformChange({
                ...globalTransform,
                grayscale: checked,
              })
            }
          />
        </div>

        {/* Coloring page / Uncolor mode for children */}
        <div className="space-y-2 rounded-md border border-border/70 bg-muted/30 p-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              Coloring page (uncolor)
            </span>
            <Switch
              aria-label="Coloring page mode"
              checked={globalTransform.coloringPage}
              onCheckedChange={(checked) =>
                onGlobalTransformChange({
                  ...globalTransform,
                  coloringPage: checked,
                })
              }
            />
          </div>
          <p className="text-[10px] leading-snug text-muted-foreground">
            Uncolors all fills and gradients to white with crisp black outlines
            so children can print and color the SVG.
          </p>
          {globalTransform.coloringPage && (
            <div className="space-y-2 border-t border-border/60 pt-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">
                    Outline thickness
                  </span>
                  <span className="font-mono text-[10px] tabular-nums">
                    {globalTransform.coloringStrokeWidth}px
                  </span>
                </div>
                <Slider
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={[globalTransform.coloringStrokeWidth]}
                  onValueChange={([v]) =>
                    onGlobalTransformChange({
                      ...globalTransform,
                      coloringStrokeWidth: v,
                    })
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="w-full"
                onClick={onPrintColoringPage}
              >
                <Printer className="h-3 w-3" />
                <span>Print coloring page</span>
              </Button>
            </div>
          )}
        </div>

        {/* Hide all SVG text */}
        <div className="space-y-1 rounded-md border border-border/70 bg-muted/30 p-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              Hide all &lt;text&gt; elements
            </span>
            <Switch
              aria-label="Hide all text elements"
              checked={globalTransform.hideAllText}
              onCheckedChange={(checked) =>
                onGlobalTransformChange({
                  ...globalTransform,
                  hideAllText: checked,
                })
              }
            />
          </div>
          <p className="text-[10px] leading-snug text-muted-foreground">
            Toggles all SVG text nodes. F13 does not guarantee metadata
            distinguishing component labels from other text.
          </p>
        </div>

        {/* Global Recolour */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">Recolour all</span>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              aria-label="Global recolour picker"
              value={globalTintColor}
              onChange={(e) => setGlobalTintColor(e.target.value)}
              className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
            />
            <Button
              variant="outline"
              size="xs"
              onClick={() => onRecolorGlobally(globalTintColor)}
            >
              Apply tint
            </Button>
          </div>
        </div>
      </div>

      {/* Deterministic SVG Normalization */}
      <div className="space-y-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            SVG Normalization
          </span>
          <Badge variant="outline" className="text-[9px]">
            Preserves original
          </Badge>
        </div>

        <div className="space-y-2 rounded-md border border-border/70 bg-muted/25 p-2 text-[11px]">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-foreground">
              Snap palette
              {activeStyleProfile ? ` (${activeStyleProfile.name})` : ""}
            </span>
            <input
              type="checkbox"
              checked={normSnapPalette}
              disabled={!activeStyleProfile}
              onChange={(e) => setNormSnapPalette(e.target.checked)}
            />
          </label>

          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-foreground">Uniform viewBox &amp; padding</span>
            <input
              type="checkbox"
              checked={normViewBox}
              onChange={(e) => setNormViewBox(e.target.checked)}
            />
          </label>

          {normViewBox && (
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Size (px)
                </span>
                <select
                  value={normSize}
                  onChange={(e) => setNormSize(Number(e.target.value))}
                  className="h-6 w-full rounded border border-border bg-background px-1 font-mono text-[10px]"
                >
                  <option value={256}>256×256</option>
                  <option value={512}>512×512</option>
                  <option value={1024}>1024×1024</option>
                </select>
              </div>
              <div>
                <span className="block text-[10px] text-muted-foreground">
                  Padding (px)
                </span>
                <input
                  type="number"
                  min={0}
                  max={128}
                  step={4}
                  value={normPadding}
                  onChange={(e) =>
                    setNormPadding(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="h-6 w-full rounded border border-border bg-background px-1.5 font-mono text-[10px]"
                />
              </div>
            </div>
          )}

          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-foreground">Uniform stroke width</span>
            <input
              type="checkbox"
              checked={normStroke}
              onChange={(e) => setNormStroke(e.target.checked)}
            />
          </label>

          {normStroke && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-muted-foreground">
                Target stroke (px)
              </span>
              <input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={normStrokeWidth}
                onChange={(e) =>
                  setNormStrokeWidth(Math.max(0.5, Number(e.target.value) || 2))
                }
                className="h-6 w-16 rounded border border-border bg-background px-1.5 font-mono text-[10px]"
              />
            </div>
          )}

          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="w-full"
            onClick={() =>
              onApplyNormalization({
                snapPalette: normSnapPalette && Boolean(activeStyleProfile),
                targetPalette: activeStyleProfile?.colorPalette ?? [],
                normalizeViewBox: normViewBox,
                targetSize: normSize,
                padding: normPadding,
                normalizeStrokeWidth: normStroke,
                targetStrokeWidth: normStrokeWidth,
              })
            }
          >
            Normalize from sanitized original
          </Button>
        </div>
      </div>
    </div>
  );
}
