import {
  BASE_TRANSFORM_ATTR,
  COLORING_ORIG_ATTR,
  COLORING_ORIG_CSS_ATTR,
  EDIT_TRANSFORM_ATTR,
  EDITOR_ID_ATTR,
  SHAPE_TAGS,
  TEXT_TAGS,
  parseSvgDom,
  serializeSvgDom,
} from "./parser";

export interface ElementTransformState {
  translateX: number;
  translateY: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  flipH: boolean;
  flipV: boolean;
}

export const DEFAULT_ELEMENT_TRANSFORM: ElementTransformState = {
  translateX: 0,
  translateY: 0,
  rotate: 0,
  scaleX: 1,
  scaleY: 1,
  flipH: false,
  flipV: false,
};

export interface GlobalTransformState {
  scale: number;
  rotate: number;
  opacity: number;
  grayscale: boolean;
  coloringPage: boolean;
  coloringStrokeWidth: number;
  flipH: boolean;
  flipV: boolean;
  hideAllText: boolean;
}

export const DEFAULT_GLOBAL_TRANSFORM: GlobalTransformState = {
  scale: 1,
  rotate: 0,
  opacity: 1,
  grayscale: false,
  coloringPage: false,
  coloringStrokeWidth: 2,
  flipH: false,
  flipV: false,
  hideAllText: false,
};

function findByEditorId(doc: Document, editorId: string): Element | null {
  return doc.querySelector(`[${EDITOR_ID_ATTR}="${CSS.escape ? CSS.escape(editorId) : editorId}"]`);
}

function findByEditorIdSafe(doc: Document, editorId: string): Element | null {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return findByEditorId(doc, editorId);
  }
  const all = doc.getElementsByTagName("*");
  for (let i = 0; i < all.length; i += 1) {
    if (all[i].getAttribute(EDITOR_ID_ATTR) === editorId) {
      return all[i];
    }
  }
  return null;
}

export function readElementTransformState(
  svgMarkup: string,
  editorId: string
): ElementTransformState {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return { ...DEFAULT_ELEMENT_TRANSFORM };
  const el = findByEditorIdSafe(doc, editorId);
  if (!el) return { ...DEFAULT_ELEMENT_TRANSFORM };
  const raw = el.getAttribute(EDIT_TRANSFORM_ATTR);
  if (!raw) return { ...DEFAULT_ELEMENT_TRANSFORM };
  try {
    const parsed = JSON.parse(raw) as Partial<ElementTransformState>;
    return { ...DEFAULT_ELEMENT_TRANSFORM, ...parsed };
  } catch {
    return { ...DEFAULT_ELEMENT_TRANSFORM };
  }
}

function buildEditTransformString(t: ElementTransformState): string {
  const parts: string[] = [];
  if (t.translateX !== 0 || t.translateY !== 0) {
    parts.push(`translate(${t.translateX} ${t.translateY})`);
  }
  if (t.rotate !== 0) {
    parts.push(`rotate(${t.rotate})`);
  }
  const sx = t.scaleX * (t.flipH ? -1 : 1);
  const sy = t.scaleY * (t.flipV ? -1 : 1);
  if (sx !== 1 || sy !== 1) {
    parts.push(`scale(${Number(sx.toFixed(4))} ${Number(sy.toFixed(4))})`);
  }
  return parts.join(" ");
}

/**
 * Applies appearance, text, or transform updates to a single element while
 * preserving any pre-existing `transform` attribute.
 */
export function updateElementAttributes(
  svgMarkup: string,
  editorId: string,
  updates: Record<string, string | null>
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el) return svgMarkup;

  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === "") {
      el.removeAttribute(key);
    } else {
      el.setAttribute(key, value);
    }
    // Also keep inline style in sync if the attribute is overridden in inline style
    const inlineStyle = el.getAttribute("style");
    if (inlineStyle && key !== "style") {
      const cssProp = key;
      const regex = new RegExp(`(^|;)\\s*${cssProp}\\s*:[^;]*`, "gi");
      if (regex.test(inlineStyle)) {
        const cleaned = inlineStyle
          .replace(regex, "")
          .replace(/^;+|;+$/g, "")
          .trim();
        if (cleaned) {
          el.setAttribute("style", cleaned);
        } else {
          el.removeAttribute("style");
        }
      }
    }
  }

  return serializeSvgDom(doc);
}

export function updateElementText(
  svgMarkup: string,
  editorId: string,
  newText: string
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el) return svgMarkup;
  el.textContent = newText;
  return serializeSvgDom(doc);
}

export function toggleElementVisibility(
  svgMarkup: string,
  editorId: string
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el) return svgMarkup;

  const isHidden =
    el.getAttribute("display")?.toLowerCase() === "none" ||
    el.getAttribute("visibility")?.toLowerCase() === "hidden";

  if (isHidden) {
    if (el.getAttribute("display")?.toLowerCase() === "none") {
      el.removeAttribute("display");
    }
    if (el.getAttribute("visibility")?.toLowerCase() === "hidden") {
      el.removeAttribute("visibility");
    }
  } else {
    el.setAttribute("display", "none");
  }

  return serializeSvgDom(doc);
}

export function updateElementTransform(
  svgMarkup: string,
  editorId: string,
  nextState: ElementTransformState
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el) return svgMarkup;

  if (!el.hasAttribute(BASE_TRANSFORM_ATTR)) {
    el.setAttribute(BASE_TRANSFORM_ATTR, el.getAttribute("transform") ?? "");
  }

  const base = (el.getAttribute(BASE_TRANSFORM_ATTR) ?? "").trim();
  const editStr = buildEditTransformString(nextState);
  el.setAttribute(EDIT_TRANSFORM_ATTR, JSON.stringify(nextState));

  const combined = [base, editStr].filter(Boolean).join(" ").trim();
  if (combined) {
    el.setAttribute("transform", combined);
  } else {
    el.removeAttribute("transform");
  }

  return serializeSvgDom(doc);
}

export function duplicateElement(
  svgMarkup: string,
  editorId: string
): { svg: string; newEditorId: string | null } {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return { svg: svgMarkup, newEditorId: null };
  const el = findByEditorIdSafe(doc, editorId);
  if (!el || !el.parentNode || el === doc.documentElement) {
    return { svg: svgMarkup, newEditorId: null };
  }

  const clone = el.cloneNode(true) as Element;
  // Clear editor IDs on clone so buildSvgTree assigns fresh unique IDs,
  // but assign a deterministic new root ID so we can select it immediately.
  const newRootId = `f13-dup-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const clearIds = (node: Element, isRoot: boolean) => {
    if (isRoot) {
      node.setAttribute(EDITOR_ID_ATTR, newRootId);
    } else {
      node.removeAttribute(EDITOR_ID_ATTR);
    }
    if (node.hasAttribute("id")) {
      node.setAttribute("id", `${node.getAttribute("id")}-copy`);
    }
    for (const child of Array.from(node.children)) {
      clearIds(child, false);
    }
  };
  clearIds(clone, true);

  // Offset clone slightly so duplicate is immediately visible on canvas
  const currentTransform = readElementTransformState(svgMarkup, editorId);
  const nextTransform: ElementTransformState = {
    ...currentTransform,
    translateX: currentTransform.translateX + 12,
    translateY: currentTransform.translateY + 12,
  };
  if (!clone.hasAttribute(BASE_TRANSFORM_ATTR)) {
    clone.setAttribute(BASE_TRANSFORM_ATTR, clone.getAttribute("transform") ?? "");
  }
  const base = (clone.getAttribute(BASE_TRANSFORM_ATTR) ?? "").trim();
  const editStr = buildEditTransformString(nextTransform);
  clone.setAttribute(EDIT_TRANSFORM_ATTR, JSON.stringify(nextTransform));
  const combined = [base, editStr].filter(Boolean).join(" ").trim();
  if (combined) {
    clone.setAttribute("transform", combined);
  }

  el.parentNode.insertBefore(clone, el.nextSibling);
  return { svg: serializeSvgDom(doc), newEditorId: newRootId };
}

export function deleteElement(svgMarkup: string, editorId: string): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el || !el.parentNode || el === doc.documentElement) {
    return svgMarkup;
  }
  el.parentNode.removeChild(el);
  return serializeSvgDom(doc);
}

export function reorderElement(
  svgMarkup: string,
  editorId: string,
  direction: "forward" | "backward"
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const el = findByEditorIdSafe(doc, editorId);
  if (!el || !el.parentNode || el === doc.documentElement) {
    return svgMarkup;
  }

  const parent = el.parentNode;
  if (direction === "forward") {
    const next = el.nextElementSibling;
    if (next) {
      parent.insertBefore(el, next.nextSibling);
    }
  } else {
    const prev = el.previousElementSibling;
    if (prev) {
      parent.insertBefore(el, prev);
    }
  }

  return serializeSvgDom(doc);
}

export function resetElementFromOriginal(
  currentSvg: string,
  originalSvgWithIds: string,
  editorId: string
): string {
  const currentDoc = parseSvgDom(currentSvg);
  const origDoc = parseSvgDom(originalSvgWithIds);
  if (!currentDoc || !origDoc) return currentSvg;

  const currentEl = findByEditorIdSafe(currentDoc, editorId);
  const origEl = findByEditorIdSafe(origDoc, editorId);
  if (!currentEl || !origEl || !currentEl.parentNode) return currentSvg;

  const imported = currentDoc.importNode(origEl, true);
  currentEl.parentNode.replaceChild(imported, currentEl);
  return serializeSvgDom(currentDoc);
}

export function normalizeColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === "none" ||
    trimmed === "transparent" ||
    trimmed === "currentcolor" ||
    trimmed === "inherit" ||
    trimmed.startsWith("url(")
  ) {
    return null;
  }

  // Expand 3-digit hex (#abc -> #aabbcc)
  const hex3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(trimmed);
  if (hex3) {
    return `#${hex3[1]}${hex3[1]}${hex3[2]}${hex3[2]}${hex3[3]}${hex3[3]}`;
  }

  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed;
  }

  const rgbMatch =
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(
      trimmed
    );
  if (rgbMatch) {
    const r = Math.min(255, Number(rgbMatch[1])).toString(16).padStart(2, "0");
    const g = Math.min(255, Number(rgbMatch[2])).toString(16).padStart(2, "0");
    const b = Math.min(255, Number(rgbMatch[3])).toString(16).padStart(2, "0");
    return `#${r}${g}${b}`;
  }

  const namedColors: Record<string, string> = {
    black: "#000000",
    white: "#ffffff",
    red: "#ff0000",
    green: "#008000",
    blue: "#0000ff",
    yellow: "#ffff00",
    orange: "#ffa500",
    purple: "#800080",
    gray: "#808080",
    grey: "#808080",
    silver: "#c0c0c0",
    maroon: "#800000",
    navy: "#000080",
    teal: "#008080",
    cyan: "#00ffff",
    magenta: "#ff00ff",
    pink: "#ffc0cb",
    brown: "#a52a2a",
    gold: "#ffd700",
  };

  if (namedColors[trimmed]) {
    return namedColors[trimmed];
  }

  return null;
}

/**
 * Replaces every occurrence of `fromColor` (normalized hex) with `toColor`
 * across fill, stroke, stop-color, and inline style declarations.
 */
export function replaceColorGlobally(
  svgMarkup: string,
  fromColor: string,
  toColor: string
): string {
  const targetNorm = normalizeColor(fromColor);
  if (!targetNorm) return svgMarkup;

  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;

  const colorAttrs = ["fill", "stroke", "stop-color", "color"];
  const all = doc.getElementsByTagName("*");

  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    for (const attr of colorAttrs) {
      const val = el.getAttribute(attr);
      if (val && normalizeColor(val) === targetNorm) {
        el.setAttribute(attr, toColor);
      }
    }

    const style = el.getAttribute("style");
    if (style) {
      const updatedStyle = style.replace(
        /(fill|stroke|stop-color|color)\s*:\s*([^;]+)/gi,
        (match, prop, val) => {
          if (normalizeColor(val) === targetNorm) {
            return `${prop}: ${toColor}`;
          }
          return match;
        }
      );
      if (updatedStyle !== style) {
        el.setAttribute("style", updatedStyle);
      }
    }
  }

  return serializeSvgDom(doc);
}

/**
 * Applies a global tint/recolour by setting fill on filled shapes and stroke on
 * stroked shapes.
 */
export function recolorSvgGlobally(svgMarkup: string, color: string): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;

  const all = doc.getElementsByTagName("*");
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    const fill = el.getAttribute("fill");
    if (fill && normalizeColor(fill)) {
      el.setAttribute("fill", color);
    }
    const stroke = el.getAttribute("stroke");
    if (stroke && normalizeColor(stroke)) {
      el.setAttribute("stroke", color);
    }
  }

  return serializeSvgDom(doc);
}

/**
 * Shows or hides all <text> elements in the SVG.
 * Note: F13 does not guarantee metadata separating component labels from other text.
 */
export function setAllTextVisibility(
  svgMarkup: string,
  hideAllText: boolean
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;

  const texts = doc.getElementsByTagName("text");
  for (let i = 0; i < texts.length; i += 1) {
    const textEl = texts[i];
    if (hideAllText) {
      textEl.setAttribute("display", "none");
    } else if (textEl.getAttribute("display")?.toLowerCase() === "none") {
      textEl.removeAttribute("display");
    }
  }

  return serializeSvgDom(doc);
}

/**
 * Applies global SVG document transforms (scale, rotate, flip, opacity, grayscale)
 * on the root <svg> element's children wrapper or root styles so exports reflect them.
 */
export function applyGlobalSvgStyles(
  svgMarkup: string,
  globalState: GlobalTransformState
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;
  const root = doc.documentElement;

  // Apply opacity & grayscale filter on root <svg>
  if (globalState.opacity < 1) {
    root.setAttribute("opacity", String(Number(globalState.opacity.toFixed(2))));
  } else {
    root.removeAttribute("opacity");
  }

  const existingStyle = (root.getAttribute("style") ?? "")
    .replace(/filter\s*:[^;]*;?/gi, "")
    .replace(/transform\s*:[^;]*;?/gi, "")
    .replace(/transform-origin\s*:[^;]*;?/gi, "")
    .trim();

  const styleParts: string[] = [];
  if (existingStyle) styleParts.push(existingStyle.replace(/;$/, ""));
  if (globalState.grayscale) {
    styleParts.push("filter: grayscale(100%)");
  }

  // Compute SVG center from viewBox for proper SVG-coordinate global transforms
  const viewBoxAttr = root.getAttribute("viewBox");
  let cx = 0;
  let cy = 0;
  if (viewBoxAttr) {
    const nums = viewBoxAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (nums.length === 4 && nums.every((n) => Number.isFinite(n))) {
      cx = nums[0] + nums[2] / 2;
      cy = nums[1] + nums[3] / 2;
    }
  } else {
    const w = parseFloat(root.getAttribute("width") ?? "0");
    const h = parseFloat(root.getAttribute("height") ?? "0");
    if (Number.isFinite(w) && Number.isFinite(h)) {
      cx = w / 2;
      cy = h / 2;
    }
  }

  // Manage a dedicated global transform wrapper <g data-f13-global-wrap="true">
  let wrapper = root.querySelector(':scope > g[data-f13-global-wrap="true"]');
  const needsTransform =
    globalState.scale !== 1 ||
    globalState.rotate !== 0 ||
    globalState.flipH ||
    globalState.flipV;

  if (needsTransform) {
    if (!wrapper) {
      wrapper = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      wrapper.setAttribute("data-f13-global-wrap", "true");
      const childrenToMove = Array.from(root.children).filter(
        (c) => c.tagName.toLowerCase() !== "defs" && c.tagName.toLowerCase() !== "style"
      );
      for (const child of childrenToMove) {
        wrapper.appendChild(child);
      }
      root.appendChild(wrapper);
    }

    const sx = globalState.scale * (globalState.flipH ? -1 : 1);
    const sy = globalState.scale * (globalState.flipV ? -1 : 1);
    const parts: string[] = [];
    if (cx !== 0 || cy !== 0) {
      parts.push(`translate(${cx} ${cy})`);
    }
    if (globalState.rotate !== 0) {
      parts.push(`rotate(${globalState.rotate})`);
    }
    if (sx !== 1 || sy !== 1) {
      parts.push(`scale(${Number(sx.toFixed(4))} ${Number(sy.toFixed(4))})`);
    }
    if (cx !== 0 || cy !== 0) {
      parts.push(`translate(${-cx} ${-cy})`);
    }
    wrapper.setAttribute("transform", parts.join(" "));
  } else if (wrapper) {
    // Unwrap back into root cleanly
    while (wrapper.firstChild) {
      root.insertBefore(wrapper.firstChild, wrapper);
    }
    root.removeChild(wrapper);
  }

  if (styleParts.length > 0) {
    root.setAttribute("style", styleParts.join("; "));
  } else {
    root.removeAttribute("style");
  }

  return serializeSvgDom(doc);
}

const COLORING_SKIP_SUBTREE_TAGS = new Set([
  "clippath",
  "mask",
  "filter",
  "pattern",
  "metadata",
  "title",
  "desc",
]);

const COLORING_CONTAINER_TAGS = new Set(["svg", "g", "a", "symbol"]);

interface InheritedPaint {
  fill: string;
  stroke: string;
  strokeWidth: number;
  fillOpacity: number;
  strokeOpacity: number;
  opacity: number;
}

interface SvgBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

function isNonePaint(value: string | null | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim().toLowerCase();
  return trimmed === "" || trimmed === "none" || trimmed === "transparent";
}

function getInlineStyleProp(
  styleStr: string | null,
  prop: string
): string | null {
  if (!styleStr) return null;
  const target = prop.toLowerCase();
  let found: string | null = null;
  for (const part of styleStr.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    if (key === target) {
      const val = part
        .slice(colon + 1)
        .replace(/!important\s*$/i, "")
        .trim();
      if (val) found = val;
    }
  }
  return found;
}

function stripInlineStyleProps(styleStr: string, props: string[]): string {
  const removeSet = new Set(props.map((p) => p.toLowerCase()));
  const kept: string[] = [];
  for (const part of styleStr.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon === -1) {
      kept.push(trimmed);
      continue;
    }
    const key = trimmed.slice(0, colon).trim().toLowerCase();
    if (!removeSet.has(key)) {
      kept.push(trimmed);
    }
  }
  return kept.join("; ");
}

function getOwnPaintProp(el: Element, prop: string): string | null {
  const fromStyle = getInlineStyleProp(el.getAttribute("style"), prop);
  if (fromStyle !== null) return fromStyle;
  const fromAttr = el.getAttribute(prop);
  return fromAttr !== null && fromAttr.trim() !== "" ? fromAttr.trim() : null;
}

function parseNumberOrDefault(raw: string | null, fallback: number): number {
  if (!raw || raw.toLowerCase() === "inherit") return fallback;
  const num = parseFloat(raw);
  return Number.isFinite(num) ? num : fallback;
}

function parseOpacityOrDefault(raw: string | null, fallback: number): number {
  const num = parseNumberOrDefault(raw, fallback);
  return Math.min(1, Math.max(0, num));
}

function parseSvgBounds(root: Element): SvgBounds | null {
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
  const w = parseFloat(root.getAttribute("width") ?? "");
  const h = parseFloat(root.getAttribute("height") ?? "");
  if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
    return { x: 0, y: 0, w, h };
  }
  return null;
}

function parseDimensionLength(raw: string | null, axisSize: number): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (trimmed.endsWith("%")) {
    const pct = parseFloat(trimmed);
    return Number.isFinite(pct) ? (pct / 100) * axisSize : 0;
  }
  const num = parseFloat(trimmed);
  return Number.isFinite(num) ? num : 0;
}

function isFullCanvasBackgroundRect(
  el: Element,
  bounds: SvgBounds | null
): boolean {
  if (!bounds || el.tagName.toLowerCase() !== "rect") return false;
  const x = parseDimensionLength(el.getAttribute("x"), bounds.w);
  const y = parseDimensionLength(el.getAttribute("y"), bounds.h);
  const w = parseDimensionLength(el.getAttribute("width"), bounds.w);
  const h = parseDimensionLength(el.getAttribute("height"), bounds.h);
  return (
    w >= bounds.w * 0.95 &&
    h >= bounds.h * 0.95 &&
    Math.abs(x - bounds.x) <= bounds.w * 0.05 &&
    Math.abs(y - bounds.y) <= bounds.h * 0.05
  );
}

function uncolorCssBlock(cssText: string): string {
  return cssText.replace(
    /([^{}@]+)\{([^{}]+)\}/g,
    (_fullMatch, selector: string, body: string) => {
      const isTextSelector = /\b(text|tspan)\b/i.test(selector);
      const fillMatch = /(?:^|;)\s*fill\s*:\s*([^;!}]+)/i.exec(body);
      const fillVal = fillMatch ? fillMatch[1].trim().toLowerCase() : null;
      const hasVisibleFill = Boolean(
        fillVal &&
          fillVal !== "none" &&
          fillVal !== "transparent" &&
          fillVal !== "inherit"
      );

      const updatedBody = body.replace(
        /(^|;)\s*(fill|stroke|stop-color|color)\s*:\s*([^;!}]+)(\s*!important)?/gi,
        (
          declMatch,
          prefix: string,
          prop: string,
          rawVal: string,
          important?: string
        ) => {
          const propLower = prop.toLowerCase();
          const valLower = rawVal.trim().toLowerCase();
          const suffix = important ?? "";

          if (propLower === "fill") {
            if (
              valLower === "none" ||
              valLower === "transparent" ||
              valLower === "inherit"
            ) {
              return declMatch;
            }
            return `${prefix} ${prop}: ${isTextSelector ? "#000000" : "#ffffff"}${suffix}`;
          }

          if (propLower === "stroke") {
            if (valLower === "transparent" || valLower === "inherit") {
              return declMatch;
            }
            if (valLower === "none") {
              if (!isTextSelector && hasVisibleFill) {
                return `${prefix} ${prop}: #000000${suffix}`;
              }
              return declMatch;
            }
            return `${prefix} ${prop}: #000000${suffix}`;
          }

          if (propLower === "stop-color") {
            return `${prefix} ${prop}: #ffffff${suffix}`;
          }

          if (propLower === "color") {
            if (valLower === "inherit") return declMatch;
            return `${prefix} ${prop}: #000000${suffix}`;
          }

          return declMatch;
        }
      );

      return `${selector}{${updatedBody}}`;
    }
  );
}

function restoreColoringPageOriginals(doc: Document): void {
  const all = doc.getElementsByTagName("*");
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    const origRaw = el.getAttribute(COLORING_ORIG_ATTR);
    if (origRaw) {
      try {
        const origAttrs = JSON.parse(origRaw) as Record<string, string | null>;
        for (const [attr, val] of Object.entries(origAttrs)) {
          if (val === null) {
            el.removeAttribute(attr);
          } else {
            el.setAttribute(attr, val);
          }
        }
      } catch {
        // Ignore malformed snapshot
      }
      el.removeAttribute(COLORING_ORIG_ATTR);
    }

    const origCss = el.getAttribute(COLORING_ORIG_CSS_ATTR);
    if (origCss !== null) {
      el.textContent = origCss;
      el.removeAttribute(COLORING_ORIG_CSS_ATTR);
    }
  }
}

/**
 * Toggles children's coloring-page mode (line art) on the SVG.
 * Strips all colors and gradients into white fillable regions with crisp black
 * outlines, preserving occlusion and relative stroke hierarchy. Original
 * attributes are stored in internal `data-f13-*` attributes so toggling off
 * restores the exact pre-coloring state and exports stay completely clean.
 */
export function setColoringPageMode(
  svgMarkup: string,
  enabled: boolean,
  strokeWidth = 2
): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;

  // Always restore any prior coloring snapshot first so toggling off or
  // adjusting outline thickness is lossless and idempotent.
  restoreColoringPageOriginals(doc);

  if (!enabled) {
    return serializeSvgDom(doc);
  }

  const root = doc.documentElement;
  const bounds = parseSvgBounds(root);
  const outlineWidth = Math.max(
    0.5,
    Number((Number.isFinite(strokeWidth) ? strokeWidth : 2).toFixed(2))
  );

  const snapshots = new Map<Element, Record<string, string | null>>();

  const recordOrig = (el: Element, attr: string) => {
    let rec = snapshots.get(el);
    if (!rec) {
      rec = {};
      snapshots.set(el, rec);
    }
    if (!(attr in rec)) {
      rec[attr] = el.hasAttribute(attr) ? el.getAttribute(attr) : null;
    }
  };

  const setAttrTracked = (el: Element, attr: string, value: string) => {
    recordOrig(el, attr);
    el.setAttribute(attr, value);
  };

  const stripStyleTracked = (el: Element, props: string[]) => {
    const existing = el.getAttribute("style");
    if (!existing) return;
    const cleaned = stripInlineStyleProps(existing, props);
    if (cleaned === existing) return;
    recordOrig(el, "style");
    if (cleaned) {
      el.setAttribute("style", cleaned);
    } else {
      el.removeAttribute("style");
    }
  };

  const walk = (el: Element, inherited: InheritedPaint) => {
    const tag = el.tagName.toLowerCase();
    if (COLORING_SKIP_SUBTREE_TAGS.has(tag)) {
      return;
    }

    if (tag === "style") {
      const originalCss = el.textContent ?? "";
      el.setAttribute(COLORING_ORIG_CSS_ATTR, originalCss);
      el.textContent = uncolorCssBlock(originalCss);
      return;
    }

    if (tag === "stop") {
      const ownStopColor = getOwnPaintProp(el, "stop-color");
      if (ownStopColor && !isNonePaint(ownStopColor)) {
        stripStyleTracked(el, ["stop-color"]);
        setAttrTracked(el, "stop-color", "#ffffff");
      }
      return;
    }

    const ownFill = getOwnPaintProp(el, "fill");
    const ownStroke = getOwnPaintProp(el, "stroke");
    const ownStrokeWidth = getOwnPaintProp(el, "stroke-width");
    const ownFillOpacity = getOwnPaintProp(el, "fill-opacity");
    const ownStrokeOpacity = getOwnPaintProp(el, "stroke-opacity");
    const ownOpacity = getOwnPaintProp(el, "opacity");
    const ownColor = getOwnPaintProp(el, "color");

    const nextInherited: InheritedPaint = {
      fill:
        ownFill && ownFill.toLowerCase() !== "inherit"
          ? ownFill
          : inherited.fill,
      stroke:
        ownStroke && ownStroke.toLowerCase() !== "inherit"
          ? ownStroke
          : inherited.stroke,
      strokeWidth: Math.max(
        0,
        parseNumberOrDefault(ownStrokeWidth, inherited.strokeWidth)
      ),
      fillOpacity: parseOpacityOrDefault(ownFillOpacity, inherited.fillOpacity),
      strokeOpacity: parseOpacityOrDefault(
        ownStrokeOpacity,
        inherited.strokeOpacity
      ),
      opacity: inherited.opacity * parseOpacityOrDefault(ownOpacity, 1),
    };

    if (COLORING_CONTAINER_TAGS.has(tag)) {
      if (
        ownFill &&
        !isNonePaint(ownFill) &&
        ownFill.toLowerCase() !== "inherit"
      ) {
        stripStyleTracked(el, ["fill"]);
        setAttrTracked(el, "fill", "#ffffff");
      }
      if (
        ownStroke &&
        !isNonePaint(ownStroke) &&
        ownStroke.toLowerCase() !== "inherit"
      ) {
        stripStyleTracked(el, ["stroke"]);
        setAttrTracked(el, "stroke", "#000000");
      }
      if (ownColor && ownColor.toLowerCase() !== "inherit") {
        stripStyleTracked(el, ["color"]);
        setAttrTracked(el, "color", "#000000");
      }
      for (const child of Array.from(el.children)) {
        walk(child, nextInherited);
      }
      return;
    }

    if (TEXT_TAGS.has(tag)) {
      const hasVisibleFill =
        !isNonePaint(nextInherited.fill) &&
        nextInherited.fillOpacity > 0 &&
        nextInherited.opacity > 0;
      const hasVisibleStroke =
        !isNonePaint(nextInherited.stroke) &&
        nextInherited.strokeWidth > 0 &&
        nextInherited.strokeOpacity > 0 &&
        nextInherited.opacity > 0;

      if (hasVisibleFill) {
        stripStyleTracked(el, ["fill"]);
        setAttrTracked(el, "fill", "#000000");
      }
      if (hasVisibleStroke) {
        stripStyleTracked(el, ["stroke"]);
        setAttrTracked(el, "stroke", "#000000");
      }
      for (const child of Array.from(el.children)) {
        walk(child, nextInherited);
      }
      return;
    }

    if (tag === "use") {
      if (
        ownFill &&
        !isNonePaint(ownFill) &&
        ownFill.toLowerCase() !== "inherit"
      ) {
        stripStyleTracked(el, ["fill"]);
        setAttrTracked(el, "fill", "#ffffff");
      }
      if (
        ownStroke &&
        !isNonePaint(ownStroke) &&
        ownStroke.toLowerCase() !== "inherit"
      ) {
        stripStyleTracked(el, ["stroke"]);
        setAttrTracked(el, "stroke", "#000000");
      }
      return;
    }

    if (SHAPE_TAGS.has(tag)) {
      const isLine = tag === "line";
      const hasVisibleFill =
        !isLine &&
        !isNonePaint(nextInherited.fill) &&
        nextInherited.fillOpacity > 0 &&
        nextInherited.opacity > 0;
      const hasVisibleStroke =
        !isNonePaint(nextInherited.stroke) &&
        nextInherited.strokeWidth > 0 &&
        nextInherited.strokeOpacity > 0 &&
        nextInherited.opacity > 0;

      if (!hasVisibleFill && !hasVisibleStroke) {
        return;
      }

      if (isFullCanvasBackgroundRect(el, bounds)) {
        if (hasVisibleFill) {
          stripStyleTracked(el, ["fill"]);
          setAttrTracked(el, "fill", "#ffffff");
        }
        if (hasVisibleStroke) {
          stripStyleTracked(el, ["stroke"]);
          setAttrTracked(el, "stroke", "#000000");
        }
        return;
      }

      if (hasVisibleFill) {
        stripStyleTracked(el, ["fill", "stroke"]);
        setAttrTracked(el, "fill", "#ffffff");
        setAttrTracked(el, "stroke", "#000000");

        if (!hasVisibleStroke) {
          stripStyleTracked(el, ["stroke-width"]);
          setAttrTracked(el, "stroke-width", String(outlineWidth));
          if (!getOwnPaintProp(el, "stroke-linejoin")) {
            setAttrTracked(el, "stroke-linejoin", "round");
          }
          if (!getOwnPaintProp(el, "stroke-linecap")) {
            setAttrTracked(el, "stroke-linecap", "round");
          }
        } else if (nextInherited.strokeWidth < outlineWidth) {
          stripStyleTracked(el, ["stroke-width"]);
          setAttrTracked(el, "stroke-width", String(outlineWidth));
        }
      } else if (hasVisibleStroke) {
        stripStyleTracked(el, ["stroke"]);
        setAttrTracked(el, "stroke", "#000000");
      }
      return;
    }

    for (const child of Array.from(el.children)) {
      walk(child, nextInherited);
    }
  };

  walk(root, {
    fill: "#000000",
    stroke: "none",
    strokeWidth: 1,
    fillOpacity: 1,
    strokeOpacity: 1,
    opacity: 1,
  });

  for (const [el, rec] of snapshots.entries()) {
    el.setAttribute(COLORING_ORIG_ATTR, JSON.stringify(rec));
  }

  return serializeSvgDom(doc);
}
