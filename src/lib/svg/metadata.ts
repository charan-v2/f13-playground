import { parseSvgDom, stripEditorAttributes } from "./parser";
import { normalizeColor } from "./transforms";

export interface ColorSwatch {
  color: string;
  count: number;
}

export interface SvgDiagnostics {
  sizeBytes: number;
  width: string | null;
  height: string | null;
  viewBox: string | null;
  totalElements: number;
  pathCount: number;
  groupCount: number;
  textCount: number;
  explicitIdCount: number;
  uniqueColors: ColorSwatch[];
  tagCounts: Record<string, number>;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function computeSvgDiagnostics(svgMarkup: string): SvgDiagnostics {
  const clean = stripEditorAttributes(svgMarkup);
  const sizeBytes =
    typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(clean).length
      : clean.length;

  const empty: SvgDiagnostics = {
    sizeBytes,
    width: null,
    height: null,
    viewBox: null,
    totalElements: 0,
    pathCount: 0,
    groupCount: 0,
    textCount: 0,
    explicitIdCount: 0,
    uniqueColors: [],
    tagCounts: {},
  };

  const doc = parseSvgDom(clean);
  if (!doc) return empty;

  const root = doc.documentElement;
  const tagCounts: Record<string, number> = {};
  const colorCounts = new Map<string, number>();

  let totalElements = 0;
  let pathCount = 0;
  let groupCount = 0;
  let textCount = 0;
  let explicitIdCount = 0;

  const recordColor = (raw: string | null) => {
    const norm = normalizeColor(raw);
    if (!norm) return;
    colorCounts.set(norm, (colorCounts.get(norm) ?? 0) + 1);
  };

  const all = doc.getElementsByTagName("*");
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    const tag = el.tagName.toLowerCase();
    totalElements += 1;
    tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;

    if (tag === "path") pathCount += 1;
    if (tag === "g") groupCount += 1;
    if (tag === "text") textCount += 1;
    if (el.getAttribute("id")?.trim()) explicitIdCount += 1;

    recordColor(el.getAttribute("fill"));
    recordColor(el.getAttribute("stroke"));
    recordColor(el.getAttribute("stop-color"));

    const style = el.getAttribute("style");
    if (style) {
      const matches = style.matchAll(/(?:fill|stroke|stop-color)\s*:\s*([^;]+)/gi);
      for (const match of matches) {
        recordColor(match[1]);
      }
    }
  }

  const uniqueColors: ColorSwatch[] = Array.from(colorCounts.entries())
    .map(([color, count]) => ({ color, count }))
    .sort((a, b) => b.count - a.count);

  return {
    sizeBytes,
    width: root.getAttribute("width"),
    height: root.getAttribute("height"),
    viewBox: root.getAttribute("viewBox"),
    totalElements,
    pathCount,
    groupCount,
    textCount,
    explicitIdCount,
    uniqueColors,
    tagCounts,
  };
}
