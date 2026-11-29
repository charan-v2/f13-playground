import { parseSvgDom, serializeSvgDom, stripEditorAttributes } from "./parser";
import { normalizeColor } from "./transforms";

export interface SvgNormalizationOptions {
  snapPalette: boolean;
  targetPalette: string[];
  normalizeViewBox: boolean;
  targetSize: number;
  padding: number;
  normalizeStrokeWidth: boolean;
  targetStrokeWidth: number;
}

export const DEFAULT_NORMALIZATION_OPTIONS: SvgNormalizationOptions = {
  snapPalette: false,
  targetPalette: [],
  normalizeViewBox: false,
  targetSize: 512,
  padding: 32,
  normalizeStrokeWidth: false,
  targetStrokeWidth: 2,
};

export interface NormalizeSvgResult {
  svg: string;
  appliedSteps: string[];
  replacedColorsCount: number;
  normalizedStrokesCount: number;
  outputViewBox: string | null;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb | null {
  const norm = normalizeColor(hex);
  if (!norm || !/^#[0-9a-f]{6}$/i.test(norm)) return null;
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

/**
 * Redmean perceptual RGB distance between two hex colours (0 = identical).
 */
export function perceptualColorDistance(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

export function findNearestPaletteColor(
  color: string,
  palette: string[]
): string | null {
  const norm = normalizeColor(color);
  if (!norm || palette.length === 0) return null;

  let bestColor: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const candidate of palette) {
    const candNorm = normalizeColor(candidate);
    if (!candNorm) continue;
    const dist = perceptualColorDistance(norm, candNorm);
    if (dist < bestDist) {
      bestDist = dist;
      bestColor = candNorm;
    }
  }

  return bestColor;
}

function parseSourceViewBox(root: Element): {
  x: number;
  y: number;
  w: number;
  h: number;
} | null {
  const vb = root.getAttribute("viewBox");
  if (vb) {
    const nums = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (
      nums.length === 4 &&
      nums.every((n) => Number.isFinite(n)) &&
      nums[2] > 0 &&
      nums[3] > 0
    ) {
      return { x: nums[0], y: nums[1], w: nums[2], h: nums[3] };
    }
  }

  const width = parseFloat(root.getAttribute("width") ?? "");
  const height = parseFloat(root.getAttribute("height") ?? "");
  if (
    Number.isFinite(width) &&
    width > 0 &&
    Number.isFinite(height) &&
    height > 0
  ) {
    return { x: 0, y: 0, w: width, h: height };
  }

  return null;
}

/**
 * Deterministically normalizes a sanitized SVG for collection consistency
 * (palette snapping, uniform square viewBox + padding, and stroke widths)
 * without mutating the original SVG string.
 */
export function normalizeSvg(
  sanitizedOriginalSvg: string,
  options: SvgNormalizationOptions
): NormalizeSvgResult {
  const clean = stripEditorAttributes(sanitizedOriginalSvg);
  const doc = parseSvgDom(clean);
  if (!doc) {
    return {
      svg: clean,
      appliedSteps: [],
      replacedColorsCount: 0,
      normalizedStrokesCount: 0,
      outputViewBox: null,
    };
  }

  const root = doc.documentElement;
  const appliedSteps: string[] = [];
  let replacedColorsCount = 0;
  let normalizedStrokesCount = 0;

  // 1. Palette snapping
  const validPalette = options.targetPalette
    .map((c) => normalizeColor(c))
    .filter((c): c is string => Boolean(c));

  if (options.snapPalette && validPalette.length > 0) {
    const colorAttrs = ["fill", "stroke", "stop-color", "color"];
    const all = doc.getElementsByTagName("*");

    for (let i = 0; i < all.length; i += 1) {
      const el = all[i];
      for (const attr of colorAttrs) {
        const val = el.getAttribute(attr);
        if (!val) continue;
        const nearest = findNearestPaletteColor(val, validPalette);
        if (nearest && nearest !== normalizeColor(val)) {
          el.setAttribute(attr, nearest);
          replacedColorsCount += 1;
        }
      }

      const style = el.getAttribute("style");
      if (style) {
        const nextStyle = style.replace(
          /(fill|stroke|stop-color|color)\s*:\s*([^;]+)/gi,
          (match, prop: string, val: string) => {
            const nearest = findNearestPaletteColor(val, validPalette);
            if (nearest && nearest !== normalizeColor(val)) {
              replacedColorsCount += 1;
              return `${prop}: ${nearest}`;
            }
            return match;
          }
        );
        if (nextStyle !== style) {
          el.setAttribute("style", nextStyle);
        }
      }
    }

    appliedSteps.push(
      `Snapped ${replacedColorsCount} colour usage(s) to ${validPalette.length}-colour palette`
    );
  }

  // 2. Stroke width normalization
  if (
    options.normalizeStrokeWidth &&
    Number.isFinite(options.targetStrokeWidth) &&
    options.targetStrokeWidth >= 0
  ) {
    const targetSw = String(Number(options.targetStrokeWidth.toFixed(2)));
    const all = doc.getElementsByTagName("*");
    for (let i = 0; i < all.length; i += 1) {
      const el = all[i];
      const tag = el.tagName.toLowerCase();
      if (tag === "svg" || tag === "defs" || tag === "text" || tag === "tspan") {
        continue;
      }
      const stroke = el.getAttribute("stroke")?.trim().toLowerCase();
      const hasStrokeWidth = el.hasAttribute("stroke-width");
      const hasVisibleStroke =
        (stroke && stroke !== "none" && stroke !== "transparent") ||
        hasStrokeWidth;

      if (hasVisibleStroke) {
        el.setAttribute("stroke-width", targetSw);
        normalizedStrokesCount += 1;
      }
    }
    appliedSteps.push(
      `Normalized ${normalizedStrokesCount} stroke width(s) to ${targetSw}px`
    );
  }

  // 3. ViewBox-based sizing & uniform padding
  if (options.normalizeViewBox && options.targetSize > 0) {
    const size = Math.max(64, Math.round(options.targetSize));
    const pad = Math.min(Math.floor(size / 3), Math.max(0, Math.round(options.padding)));
    const srcVb = parseSourceViewBox(root);

    if (srcVb) {
      const inner = Math.max(1, size - pad * 2);
      const scale = Math.min(inner / srcVb.w, inner / srcVb.h);
      const scaledW = srcVb.w * scale;
      const scaledH = srcVb.h * scale;
      const tx = pad + (inner - scaledW) / 2 - srcVb.x * scale;
      const ty = pad + (inner - scaledH) / 2 - srcVb.y * scale;

      const wrapper = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      wrapper.setAttribute(
        "transform",
        `translate(${Number(tx.toFixed(2))} ${Number(ty.toFixed(2))}) scale(${Number(
          scale.toFixed(4)
        )})`
      );

      const childrenToMove = Array.from(root.children).filter(
        (c) =>
          c.tagName.toLowerCase() !== "defs" &&
          c.tagName.toLowerCase() !== "style"
      );
      for (const child of childrenToMove) {
        wrapper.appendChild(child);
      }
      root.appendChild(wrapper);
      root.setAttribute("viewBox", `0 0 ${size} ${size}`);
      root.setAttribute("width", String(size));
      root.setAttribute("height", String(size));

      appliedSteps.push(`Normalized viewBox to 0 0 ${size} ${size} (${pad}px padding)`);
    }
  }

  return {
    svg: serializeSvgDom(doc),
    appliedSteps,
    replacedColorsCount,
    normalizedStrokesCount,
    outputViewBox: root.getAttribute("viewBox"),
  };
}
