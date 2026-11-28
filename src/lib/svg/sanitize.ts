import DOMPurify from "dompurify";

export type SanitizeSvgResult =
  | {
      ok: true;
      svg: string;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    };

const FORBIDDEN_TAGS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "applet",
  "audio",
  "video",
  "canvas",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "textarea",
  "button",
]);

const URL_ATTRIBUTES = new Set([
  "href",
  "xlink:href",
  "src",
  "action",
  "formaction",
  "poster",
  "background",
]);

const EXTERNAL_URL_PATTERN =
  /^\s*(?:https?:|ftp:|file:|\/\/|javascript:|vbscript:|data:)/i;

const STYLE_EXTERNAL_URL_PATTERN =
  /url\(\s*['"]?\s*(?:https?:|ftp:|file:|\/\/|javascript:|vbscript:|data:)/i;

function getPurifier() {
  if (typeof window === "undefined") {
    return null;
  }
  return DOMPurify;
}

function isSafeFragmentOrEmpty(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("#")) return true;
  return !EXTERNAL_URL_PATTERN.test(trimmed);
}

/**
 * Sanitizes an untrusted SVG string using DOMPurify (SVG profile) followed by
 * strict XML parsing and DOM-level security checks to strip scripts, event
 * handlers, foreignObject, and external resource references.
 */
export function sanitizeSvg(rawSvg: string): SanitizeSvgResult {
  if (typeof rawSvg !== "string" || !rawSvg.trim()) {
    return { ok: false, error: "SVG input is empty." };
  }

  const warnings: string[] = [];
  const trimmed = rawSvg.trim();

  // Strip XML declaration or DOCTYPE before sanitizing to avoid parser issues
  const withoutProlog = trimmed
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .trim();

  if (!withoutProlog.toLowerCase().includes("<svg")) {
    return {
      ok: false,
      error: "Input does not contain a root <svg> element.",
    };
  }

  // First validate XML well-formedness on the raw input so malformed XML is rejected cleanly
  if (typeof DOMParser !== "undefined") {
    const preParser = new DOMParser();
    const preDoc = preParser.parseFromString(withoutProlog, "image/svg+xml");
    const preParseError = preDoc.querySelector("parsererror");
    if (preParseError) {
      return {
        ok: false,
        error: `Malformed SVG XML: ${preParseError.textContent?.trim().slice(0, 220) || "Unable to parse SVG markup."}`,
      };
    }
    if (preDoc.documentElement.tagName.toLowerCase() !== "svg") {
      return {
        ok: false,
        error: `Expected root <svg> element, found <${preDoc.documentElement.tagName}>.`,
      };
    }
  }

  const purifier = getPurifier();
  let purified = withoutProlog;

  if (purifier && typeof purifier.sanitize === "function") {
    purified = purifier.sanitize(withoutProlog, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: [
        "script",
        "foreignObject",
        "foreignobject",
        "iframe",
        "object",
        "embed",
        "audio",
        "video",
        "link",
        "meta",
        "base",
      ],
      FORBID_ATTR: [
        "onerror",
        "onload",
        "onclick",
        "onmouseover",
        "onfocus",
        "onblur",
        "onbegin",
        "onend",
        "onrepeat",
        "formaction",
      ],
      ALLOW_DATA_ATTR: false,
      RETURN_DOM: false,
    });
  }

  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return { ok: true, svg: purified, warnings };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(purified, "image/svg+xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    return {
      ok: false,
      error: `Sanitized SVG could not be parsed: ${parseError.textContent?.trim().slice(0, 220) || "Invalid XML."}`,
    };
  }

  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") {
    return {
      ok: false,
      error: "Sanitized output does not have a valid root <svg> element.",
    };
  }

  if (!root.getAttribute("xmlns")) {
    root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }

  // Deep DOM walk to enforce strict security invariants
  const toRemove: Element[] = [];
  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      toRemove.push(el);
      warnings.push(`Removed unsafe <${el.tagName}> element.`);
      return;
    }

    // Strip external @import / url(...) in <style> elements
    if (tag === "style" && el.textContent) {
      if (
        /@import/i.test(el.textContent) ||
        STYLE_EXTERNAL_URL_PATTERN.test(el.textContent)
      ) {
        el.textContent = el.textContent
          .replace(/@import[^;]*;?/gi, "")
          .replace(/url\([^)]*\)/gi, (match) =>
            STYLE_EXTERNAL_URL_PATTERN.test(match) ? "none" : match
          );
        warnings.push("Stripped external resource references from <style>.");
      }
    }

    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const nameLower = attr.name.toLowerCase();
      const val = attr.value;

      // Remove any event handler attributes
      if (nameLower.startsWith("on")) {
        el.removeAttribute(attr.name);
        warnings.push(`Removed event attribute ${attr.name}.`);
        continue;
      }

      // Block external URLs in href/xlink:href/src
      if (URL_ATTRIBUTES.has(nameLower)) {
        if (!isSafeFragmentOrEmpty(val)) {
          el.removeAttribute(attr.name);
          warnings.push(`Removed external reference in ${attr.name}.`);
          continue;
        }
      }

      // Block SMIL animations targeting href / xlink:href
      if (
        (tag === "animate" || tag === "set") &&
        nameLower === "attributename" &&
        /href/i.test(val)
      ) {
        toRemove.push(el);
        warnings.push(`Removed unsafe animation targeting ${val}.`);
        return;
      }

      // Block external URLs in inline style or fill/stroke/filter/clip-path
      if (STYLE_EXTERNAL_URL_PATTERN.test(val)) {
        el.removeAttribute(attr.name);
        warnings.push(`Removed external URL in ${attr.name}.`);
        continue;
      }
    }

    for (const child of Array.from(el.children)) {
      walk(child);
    }
  };

  walk(root);
  for (const el of toRemove) {
    el.parentNode?.removeChild(el);
  }

  const serializer = new XMLSerializer();
  const serialized = serializer.serializeToString(root);

  return {
    ok: true,
    svg: serialized,
    warnings,
  };
}
