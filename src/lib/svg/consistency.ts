import type { VisualSpecification } from "@/lib/gemini/types";
import type { StyleProfile } from "@/lib/styles/profiles";
import { computeSvgDiagnostics, type SvgDiagnostics } from "./metadata";
import { perceptualColorDistance } from "./normalize";
import { parseSvgDom } from "./parser";
import { normalizeColor } from "./transforms";

export interface ObservedStyleMetrics {
  diagnostics: SvgDiagnostics;
  observedStrokeWidths: number[];
  hasOutlines: boolean;
  hasGradients: boolean;
  aspectRatio: string;
}

export interface RequestedVsObservedReport {
  requested: {
    profileName: string | null;
    perspective: string | null;
    colorPalette: string[];
    outlineStyle: string | null;
    shading: string | null;
    detailLevel: string | null;
    background: string | null;
    composition: string | null;
  };
  observed: ObservedStyleMetrics;
  paletteAdherencePercent: number | null;
  matchedPaletteColors: string[];
  unmatchedObservedColors: string[];
}

export function extractObservedStyleMetrics(
  svgMarkup: string
): ObservedStyleMetrics {
  const diagnostics = computeSvgDiagnostics(svgMarkup);
  const doc = parseSvgDom(svgMarkup);
  const strokeWidthSet = new Set<number>();
  let hasOutlines = false;
  let hasGradients = false;

  if (doc) {
    const all = doc.getElementsByTagName("*");
    for (let i = 0; i < all.length; i += 1) {
      const el = all[i];
      const tag = el.tagName.toLowerCase();
      if (tag === "lineargradient" || tag === "radialgradient") {
        hasGradients = true;
      }
      const stroke = el.getAttribute("stroke")?.trim().toLowerCase();
      if (stroke && stroke !== "none" && stroke !== "transparent") {
        hasOutlines = true;
        const sw = parseFloat(el.getAttribute("stroke-width") ?? "1");
        if (Number.isFinite(sw) && sw > 0) {
          strokeWidthSet.add(Number(sw.toFixed(2)));
        }
      }
    }
  }

  let aspectRatio = "unknown";
  if (diagnostics.viewBox) {
    const nums = diagnostics.viewBox.trim().split(/[\s,]+/).map(Number);
    if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
      aspectRatio = (nums[2] / nums[3]).toFixed(2);
    }
  } else if (diagnostics.width && diagnostics.height) {
    const w = parseFloat(diagnostics.width);
    const h = parseFloat(diagnostics.height);
    if (Number.isFinite(w) && Number.isFinite(h) && h > 0) {
      aspectRatio = (w / h).toFixed(2);
    }
  }

  return {
    diagnostics,
    observedStrokeWidths: Array.from(strokeWidthSet).sort((a, b) => a - b),
    hasOutlines,
    hasGradients,
    aspectRatio,
  };
}

/**
 * Compares requested style properties (from a StyleProfile or Gemini visual
 * specification) against what is actually observed in the generated SVG DOM.
 */
export function buildRequestedVsObservedReport(
  svgMarkup: string,
  styleProfile?: StyleProfile | null,
  visualSpec?: VisualSpecification | null
): RequestedVsObservedReport {
  const observed = extractObservedStyleMetrics(svgMarkup);

  const rawRequestedPalette =
    styleProfile?.colorPalette && styleProfile.colorPalette.length > 0
      ? styleProfile.colorPalette
      : (visualSpec?.colorPalette ?? []);

  const normalizedRequestedPalette = rawRequestedPalette
    .map((c) => normalizeColor(c))
    .filter((c): c is string => Boolean(c));

  const matchedPaletteColors: string[] = [];
  const unmatchedObservedColors: string[] = [];

  // Threshold of 75 in redmean perceptual space = visibly close shade
  const CLOSE_COLOR_THRESHOLD = 75;

  if (
    normalizedRequestedPalette.length > 0 &&
    observed.diagnostics.uniqueColors.length > 0
  ) {
    let weightedMatched = 0;
    let totalWeight = 0;

    for (const swatch of observed.diagnostics.uniqueColors) {
      totalWeight += swatch.count;
      let minDist = Number.POSITIVE_INFINITY;
      for (const reqHex of normalizedRequestedPalette) {
        const d = perceptualColorDistance(swatch.color, reqHex);
        if (d < minDist) minDist = d;
      }
      if (minDist <= CLOSE_COLOR_THRESHOLD) {
        weightedMatched += swatch.count;
        matchedPaletteColors.push(swatch.color);
      } else {
        unmatchedObservedColors.push(swatch.color);
      }
    }

    const paletteAdherencePercent =
      totalWeight > 0 ? Math.round((weightedMatched / totalWeight) * 100) : null;

    return {
      requested: {
        profileName: styleProfile?.name ?? null,
        perspective: visualSpec?.perspective ?? styleProfile?.perspective ?? null,
        colorPalette: normalizedRequestedPalette,
        outlineStyle: visualSpec?.outlineStyle ?? styleProfile?.outlineStyle ?? null,
        shading: visualSpec?.shading ?? styleProfile?.shading ?? null,
        detailLevel: visualSpec?.detailLevel ?? styleProfile?.detailLevel ?? null,
        background: visualSpec?.background ?? styleProfile?.background ?? null,
        composition: visualSpec?.composition ?? styleProfile?.composition ?? null,
      },
      observed,
      paletteAdherencePercent,
      matchedPaletteColors,
      unmatchedObservedColors,
    };
  }

  return {
    requested: {
      profileName: styleProfile?.name ?? null,
      perspective: visualSpec?.perspective ?? styleProfile?.perspective ?? null,
      colorPalette: normalizedRequestedPalette,
      outlineStyle: visualSpec?.outlineStyle ?? styleProfile?.outlineStyle ?? null,
      shading: visualSpec?.shading ?? styleProfile?.shading ?? null,
      detailLevel: visualSpec?.detailLevel ?? styleProfile?.detailLevel ?? null,
      background: visualSpec?.background ?? styleProfile?.background ?? null,
      composition: visualSpec?.composition ?? styleProfile?.composition ?? null,
    },
    observed,
    paletteAdherencePercent: null,
    matchedPaletteColors: [],
    unmatchedObservedColors: observed.diagnostics.uniqueColors.map(
      (c) => c.color
    ),
  };
}
