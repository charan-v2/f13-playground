import { parseSvgDom, stripEditorAttributes } from "./parser";

export function cleanSvgForExport(svgMarkup: string): string {
  return stripEditorAttributes(svgMarkup);
}

export function minifySvg(svgMarkup: string): string {
  const clean = cleanSvgForExport(svgMarkup);
  return clean
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function formatSvg(svgMarkup: string): string {
  const clean = cleanSvgForExport(svgMarkup);
  const compact = clean.replace(/>\s+</g, "><").trim();
  const tokens = compact.replace(/(>)(<)(\/*)/g, "$1\n$2$3").split("\n");

  let indent = 0;
  const lines: string[] = [];

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) continue;

    const isClosing = /^<\/[^>]+>$/.test(token);
    const isSelfClosing =
      /\/>$/.test(token) ||
      /^<[^/][^>]*>.*<\/[^>]+>$/.test(token) ||
      /^<\?.*\?>$/.test(token) ||
      /^<!--.*-->$/.test(token);
    const isOpening = /^<[^/!?][^>]*>$/.test(token) && !isSelfClosing;

    if (isClosing) {
      indent = Math.max(0, indent - 1);
    }

    lines.push(`${"  ".repeat(indent)}${token}`);

    if (isOpening) {
      indent += 1;
    }
  }

  return lines.join("\n");
}

export function svgToHtmlEmbed(svgMarkup: string): string {
  const formatted = formatSvg(svgMarkup);
  return `<!-- Embedded F13 Espresso SVG -->\n<figure class="f13-svg-figure">\n${formatted
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n")}\n</figure>`;
}

const SVG_ATTR_TO_JSX: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  "xlink:href": "xlinkHref",
  "xml:space": "xmlSpace",
  "xml:lang": "xmlLang",
  "xmlns:xlink": "xmlnsXlink",
  tabindex: "tabIndex",
  "accent-height": "accentHeight",
  "alignment-baseline": "alignmentBaseline",
  "arabic-form": "arabicForm",
  "baseline-shift": "baselineShift",
  "cap-height": "capHeight",
  "clip-path": "clipPath",
  "clip-rule": "clipRule",
  "color-interpolation": "colorInterpolation",
  "color-interpolation-filters": "colorInterpolationFilters",
  "color-profile": "colorProfile",
  "color-rendering": "colorRendering",
  "dominant-baseline": "dominantBaseline",
  "enable-background": "enableBackground",
  "fill-opacity": "fillOpacity",
  "fill-rule": "fillRule",
  "flood-color": "floodColor",
  "flood-opacity": "floodOpacity",
  "font-family": "fontFamily",
  "font-size": "fontSize",
  "font-size-adjust": "fontSizeAdjust",
  "font-stretch": "fontStretch",
  "font-style": "fontStyle",
  "font-variant": "fontVariant",
  "font-weight": "fontWeight",
  "glyph-name": "glyphName",
  "glyph-orientation-horizontal": "glyphOrientationHorizontal",
  "glyph-orientation-vertical": "glyphOrientationVertical",
  "horiz-adv-x": "horizAdvX",
  "horiz-origin-x": "horizOriginX",
  "image-rendering": "imageRendering",
  "letter-spacing": "letterSpacing",
  "lighting-color": "lightingColor",
  "marker-end": "markerEnd",
  "marker-mid": "markerMid",
  "marker-start": "markerStart",
  "overline-position": "overlinePosition",
  "overline-thickness": "overlineThickness",
  "paint-order": "paintOrder",
  "panose-1": "panose1",
  "pointer-events": "pointerEvents",
  "rendering-intent": "renderingIntent",
  "shape-rendering": "shapeRendering",
  "stop-color": "stopColor",
  "stop-opacity": "stopOpacity",
  "strikethrough-position": "strikethroughPosition",
  "strikethrough-thickness": "strikethroughThickness",
  "stroke-dasharray": "strokeDasharray",
  "stroke-dashoffset": "strokeDashoffset",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "stroke-miterlimit": "strokeMiterlimit",
  "stroke-opacity": "strokeOpacity",
  "stroke-width": "strokeWidth",
  "text-anchor": "textAnchor",
  "text-decoration": "textDecoration",
  "text-rendering": "textRendering",
  "underline-position": "underlinePosition",
  "underline-thickness": "underlineThickness",
  "unicode-bidi": "unicodeBidi",
  "unicode-range": "unicodeRange",
  "units-per-em": "unitsPerEm",
  "v-alphabetic": "vAlphabetic",
  "v-hanging": "vHanging",
  "v-ideographic": "vIdeographic",
  "v-mathematical": "vMathematical",
  "vector-effect": "vectorEffect",
  "vert-adv-y": "vertAdvY",
  "vert-origin-x": "vertOriginX",
  "vert-origin-y": "vertOriginY",
  "word-spacing": "wordSpacing",
  "writing-mode": "writingMode",
  "x-height": "xHeight",
};

function toCamelCaseAttr(name: string): string {
  if (name.startsWith("data-") || name.startsWith("aria-")) {
    return name;
  }
  const lower = name.toLowerCase();
  if (SVG_ATTR_TO_JSX[lower]) {
    return SVG_ATTR_TO_JSX[lower];
  }
  if (name.includes("-") || name.includes(":")) {
    return name.replace(/[-:]([a-z])/gi, (_, ch: string) => ch.toUpperCase());
  }
  return name;
}

function cssPropertyToCamel(prop: string): string {
  const trimmed = prop.trim();
  if (trimmed.startsWith("--")) return trimmed;
  return trimmed
    .toLowerCase()
    .replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function parseStyleToJsxObject(styleStr: string): string {
  const entries: string[] = [];
  for (const decl of styleStr.split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim();
    const val = decl.slice(colonIdx + 1).trim();
    if (!prop || !val) continue;
    const key = cssPropertyToCamel(prop);
    const keyLiteral = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)
      ? key
      : JSON.stringify(key);
    entries.push(`${keyLiteral}: ${JSON.stringify(val)}`);
  }
  return `{{ ${entries.join(", ")} }}`;
}

function escapeJsxText(text: string): string {
  return text.replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
}

function serializeNodeToJsx(node: Node, depth: number, isRoot: boolean): string {
  const indent = "  ".repeat(depth);

  if (node.nodeType === 3) {
    // TEXT_NODE
    const content = node.textContent ?? "";
    if (!content.trim()) return "";
    return `${indent}${escapeJsxText(content.trim())}`;
  }

  if (node.nodeType !== 1) {
    return "";
  }

  const el = node as Element;
  const tag = el.tagName;
  const attrStrings: string[] = [];

  for (const attr of Array.from(el.attributes)) {
    if (attr.name.startsWith("data-f13-")) continue;
    if (attr.name === "style") {
      const jsxStyle = parseStyleToJsxObject(attr.value);
      if (jsxStyle !== "{{  }}") {
        attrStrings.push(`style={${jsxStyle}}`);
      }
      continue;
    }
    const jsxName = toCamelCaseAttr(attr.name);
    attrStrings.push(`${jsxName}=${JSON.stringify(attr.value)}`);
  }

  if (isRoot) {
    attrStrings.push("{...props}");
  }

  const attrsInline = attrStrings.length > 0 ? ` ${attrStrings.join(" ")}` : "";
  const childOutputs = Array.from(el.childNodes)
    .map((child) => serializeNodeToJsx(child, depth + 1, false))
    .filter(Boolean);

  if (childOutputs.length === 0) {
    return `${indent}<${tag}${attrsInline} />`;
  }

  // Keep simple text-only nodes on one line
  if (
    el.childNodes.length === 1 &&
    el.childNodes[0].nodeType === 3 &&
    childOutputs.length === 1
  ) {
    return `${indent}<${tag}${attrsInline}>${escapeJsxText(
      (el.childNodes[0].textContent ?? "").trim()
    )}</${tag}>`;
  }

  return `${indent}<${tag}${attrsInline}>\n${childOutputs.join("\n")}\n${indent}</${tag}>`;
}

/**
 * Converts a sanitized SVG into a valid TypeScript React component with proper
 * JSX attribute and style-object conversion.
 */
export function svgToReactComponent(
  svgMarkup: string,
  componentName = "GeneratedGraphic"
): { ok: true; code: string } | { ok: false; error: string } {
  const clean = cleanSvgForExport(svgMarkup);
  const doc = parseSvgDom(clean);
  if (!doc) {
    return {
      ok: false,
      error: "Unable to parse SVG for React JSX conversion.",
    };
  }

  const safeName =
    componentName.replace(/[^a-zA-Z0-9]/g, "").replace(/^[0-9]+/, "") ||
    "GeneratedGraphic";
  const jsxBody = serializeNodeToJsx(doc.documentElement, 2, true);

  const code = `import type { SVGProps } from "react";

export function ${safeName}(props: SVGProps<SVGSVGElement>) {
  return (
${jsxBody}
  );
}
`;

  return { ok: true, code };
}

export function triggerFileDownload(
  content: Blob | string,
  filename: string,
  mimeType = "image/svg+xml;charset=utf-8"
): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBase64Png(b64Json: string, filename: string): void {
  const byteChars = atob(b64Json);
  const byteArray = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    byteArray[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([byteArray], { type: "image/png" });
  triggerFileDownload(blob, filename, "image/png");
}

export async function renderSvgToPngBlob(
  svgMarkup: string,
  scale = 2
): Promise<Blob> {
  const clean = cleanSvgForExport(svgMarkup);
  const doc = parseSvgDom(clean);
  let width = 1024;
  let height = 1024;

  if (doc) {
    const root = doc.documentElement;
    const vb = root.getAttribute("viewBox");
    if (vb) {
      const nums = vb.trim().split(/[\s,]+/).map(Number);
      if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
        width = nums[2];
        height = nums[3];
      }
    }
    const wAttr = parseFloat(root.getAttribute("width") ?? "");
    const hAttr = parseFloat(root.getAttribute("height") ?? "");
    if (Number.isFinite(wAttr) && wAttr > 0 && Number.isFinite(hAttr) && hAttr > 0) {
      width = wAttr;
      height = hAttr;
    }
  }

  const svgBlob = new Blob([clean], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to rasterize SVG to PNG."));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context.");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!pngBlob) throw new Error("Failed to encode PNG blob.");
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Prints the SVG centered on a clean white page using a hidden iframe,
 * suitable for printing children's coloring pages.
 */
export function printSvgColoringPage(
  svgMarkup: string,
  title = "Coloring Page"
): void {
  if (typeof document === "undefined") return;
  const clean = cleanSvgForExport(svgMarkup);
  const safeTitle = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <style>
      @page { margin: 12mm; }
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      svg {
        max-width: 100%;
        max-height: 95vh;
        width: auto;
        height: auto;
        display: block;
      }
    </style>
  </head>
  <body>${clean}</body>
</html>`;

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener("afterprint", cleanup, { once: true });
    win.focus();
    win.print();
    window.setTimeout(cleanup, 60_000);
  };

  document.body.appendChild(iframe);
  iframe.srcdoc = html;
}
