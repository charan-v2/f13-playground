export const EDITOR_ID_ATTR = "data-f13-eid";
export const BASE_TRANSFORM_ATTR = "data-f13-base-transform";
export const EDIT_TRANSFORM_ATTR = "data-f13-edit-transform";
export const COLORING_ORIG_ATTR = "data-f13-coloring-orig";
export const COLORING_ORIG_CSS_ATTR = "data-f13-coloring-orig-css";

export const NON_SELECTABLE_TAGS = new Set([
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "clippath",
  "mask",
  "filter",
  "style",
  "metadata",
  "title",
  "desc",
  "pattern",
  "marker",
  "symbol",
  "fegaussianblur",
  "feoffset",
  "feblend",
  "fecolormatrix",
  "fecomponenttransfer",
  "fecomposite",
  "feconvolvematrix",
  "fediffuselighting",
  "fedisplacementmap",
  "feflood",
  "feimage",
  "femerge",
  "femergenode",
  "femorphology",
  "fespecularlighting",
  "fetile",
  "feturbulence",
  "fedropshadow",
]);

export const SHAPE_TAGS = new Set([
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
]);

export const TEXT_TAGS = new Set(["text", "tspan"]);

export interface SvgNodeInfo {
  editorId: string;
  tagName: string;
  domId: string | null;
  label: string;
  isSelectable: boolean;
  isVisible: boolean;
  attributes: Record<string, string>;
  textContent: string | null;
  parentEditorId: string | null;
  depth: number;
  childCount: number;
  children: SvgNodeInfo[];
}

export interface ParsedSvgDocument {
  svgWithEditorIds: string;
  root: SvgNodeInfo;
  nodeMap: Record<string, SvgNodeInfo>;
}

export function parseSvgDom(svgMarkup: string): Document | null {
  if (typeof DOMParser === "undefined") return null;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml");
  if (doc.querySelector("parsererror")) return null;
  if (!doc.documentElement || doc.documentElement.tagName.toLowerCase() !== "svg") {
    return null;
  }
  return doc;
}

export function serializeSvgDom(doc: Document): string {
  const serializer = new XMLSerializer();
  return serializer.serializeToString(doc.documentElement);
}

/**
 * Strips all internal editor attributes (data-f13-*) before exporting or
 * showing clean SVG source.
 */
export function stripEditorAttributes(svgMarkup: string): string {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return svgMarkup;

  const walk = (el: Element) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith("data-f13-")) {
        el.removeAttribute(attr.name);
      }
    }
    for (const child of Array.from(el.children)) {
      walk(child);
    }
  };

  walk(doc.documentElement);
  return serializeSvgDom(doc);
}

function deriveNodeLabel(el: Element, indexInParent: number): string {
  const tag = el.tagName.toLowerCase();
  const domId = el.getAttribute("id")?.trim();

  if (TEXT_TAGS.has(tag)) {
    const txt = (el.textContent ?? "").trim().replace(/\s+/g, " ");
    if (txt) {
      const preview = txt.length > 26 ? `${txt.slice(0, 26)}…` : txt;
      return `"${preview}"`;
    }
  }

  if (domId) {
    return `#${domId}`;
  }

  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) {
    return ariaLabel;
  }

  const className = el.getAttribute("class")?.trim();
  if (className) {
    return `.${className.split(/\s+/)[0]}`;
  }

  return `${tag} [${indexInParent + 1}]`;
}

function isElementVisible(el: Element): boolean {
  const display = el.getAttribute("display")?.trim().toLowerCase();
  const visibility = el.getAttribute("visibility")?.trim().toLowerCase();
  if (display === "none" || visibility === "hidden") {
    return false;
  }
  const style = el.getAttribute("style") ?? "";
  if (/display\s*:\s*none/i.test(style) || /visibility\s*:\s*hidden/i.test(style)) {
    return false;
  }
  return true;
}

/**
 * Parses a sanitized SVG string, ensures every element has a stable internal
 * `data-f13-eid` attribute (without fabricating semantic `id` attributes), and
 * returns the hierarchical tree plus flat lookup map.
 */
export function buildSvgTree(svgMarkup: string): ParsedSvgDocument | null {
  const doc = parseSvgDom(svgMarkup);
  if (!doc) return null;

  let counter = 0;
  const usedIds = new Set<string>();
  const nodeMap: Record<string, SvgNodeInfo> = {};

  const assignAndBuild = (
    el: Element,
    parentEditorId: string | null,
    depth: number,
    indexInParent: number,
    insideNonRendered: boolean
  ): SvgNodeInfo => {
    const tag = el.tagName.toLowerCase();
    let editorId = el.getAttribute(EDITOR_ID_ATTR);
    if (!editorId || usedIds.has(editorId)) {
      do {
        counter += 1;
        editorId = `f13-el-${counter}`;
      } while (usedIds.has(editorId));
      el.setAttribute(EDITOR_ID_ATTR, editorId);
    }
    usedIds.add(editorId);

    const isNonRendered = insideNonRendered || NON_SELECTABLE_TAGS.has(tag);
    const isSelectable = !isNonRendered && tag !== "svg";

    const attributes: Record<string, string> = {};
    for (const attr of Array.from(el.attributes)) {
      if (!attr.name.startsWith("data-f13-")) {
        attributes[attr.name] = attr.value;
      }
    }

    const children = Array.from(el.children).map((child, idx) =>
      assignAndBuild(child, editorId!, depth + 1, idx, isNonRendered)
    );

    const node: SvgNodeInfo = {
      editorId,
      tagName: el.tagName,
      domId: el.getAttribute("id")?.trim() || null,
      label: deriveNodeLabel(el, indexInParent),
      isSelectable,
      isVisible: isElementVisible(el),
      attributes,
      textContent: TEXT_TAGS.has(tag) ? el.textContent ?? "" : null,
      parentEditorId,
      depth,
      childCount: children.length,
      children,
    };

    nodeMap[editorId] = node;
    return node;
  };

  const root = assignAndBuild(doc.documentElement, null, 0, 0, false);

  return {
    svgWithEditorIds: serializeSvgDom(doc),
    root,
    nodeMap,
  };
}
