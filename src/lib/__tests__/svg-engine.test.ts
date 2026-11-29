import { describe, expect, it } from "vitest";
import { SAMPLE_LOCAL_SVG } from "@/lib/prompts/examples";
import {
  cleanSvgForExport,
  formatSvg,
  minifySvg,
  svgToReactComponent,
} from "@/lib/svg/export";
import { computeSvgDiagnostics } from "@/lib/svg/metadata";
import { buildSvgTree, parseSvgDom } from "@/lib/svg/parser";
import { sanitizeSvg } from "@/lib/svg/sanitize";
import {
  deleteElement,
  duplicateElement,
  replaceColorGlobally,
  setAllTextVisibility,
  setColoringPageMode,
  updateElementAttributes,
  updateElementText,
  updateElementTransform,
} from "@/lib/svg/transforms";

describe("sanitizeSvg", () => {
  it("strips script tags, event handlers, foreignObject, and external hrefs", () => {
    const malicious = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
      <script>alert('xss')</script>
      <foreignObject><div>hack</div></foreignObject>
      <a href="https://evil.example/steal" onclick="alert(2)">
        <rect x="0" y="0" width="50" height="50" fill="#ff0000" onmouseover="alert(3)" />
      </a>
      <image href="https://evil.example/tracker.png" width="10" height="10" />
    </svg>`;

    const result = sanitizeSvg(malicious);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.svg).not.toContain("<script");
      expect(result.svg).not.toContain("foreignObject");
      expect(result.svg).not.toContain("onload");
      expect(result.svg).not.toContain("onclick");
      expect(result.svg).not.toContain("onmouseover");
      expect(result.svg).not.toContain("https://evil.example");
      expect(result.svg).toContain("<rect");
    }
  });

  it("rejects malformed SVG XML gracefully", () => {
    const broken = `<svg xmlns="http://www.w3.org/2000/svg"><rect x="0"></svg>`;
    const result = sanitizeSvg(broken);
    expect(result.ok).toBe(false);
  });

  it("rejects non-SVG documents", () => {
    const html = `<html><body><p>Hello</p></body></html>`;
    const result = sanitizeSvg(html);
    expect(result.ok).toBe(false);
  });
});

describe("SVG parser, editing, and diagnostics", () => {
  it("builds hierarchical tree, marks defs non-selectable, and keeps nested groups", () => {
    const sanitized = sanitizeSvg(SAMPLE_LOCAL_SVG);
    expect(sanitized.ok).toBe(true);
    if (!sanitized.ok) return;

    const parsed = buildSvgTree(sanitized.svg);
    expect(parsed).not.toBeNull();
    if (!parsed) return;

    const defsNode = Object.values(parsed.nodeMap).find(
      (n) => n.tagName.toLowerCase() === "defs"
    );
    expect(defsNode?.isSelectable).toBe(false);

    const rearWheel = Object.values(parsed.nodeMap).find(
      (n) => n.domId === "rear-wheel"
    );
    expect(rearWheel?.isSelectable).toBe(true);
    expect(rearWheel?.children.length).toBeGreaterThan(3);

    const diagnostics = computeSvgDiagnostics(parsed.svgWithEditorIds);
    expect(diagnostics.groupCount).toBeGreaterThanOrEqual(5);
    expect(diagnostics.textCount).toBe(5);
    expect(diagnostics.uniqueColors.length).toBeGreaterThan(3);
  });

  it("edits color, opacity, text, preserves existing transforms, and strips editor attrs on export", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
      <g id="box-group" transform="translate(10 20)">
        <rect x="0" y="0" width="50" height="50" fill="#dc2626" stroke="#1e293b" stroke-width="2" />
        <text x="10" y="30" fill="#334155">Hello</text>
      </g>
    </svg>`;

    const parsed = buildSvgTree(svg)!;
    const group = Object.values(parsed.nodeMap).find((n) => n.domId === "box-group")!;
    const rect = Object.values(parsed.nodeMap).find((n) => n.tagName === "rect")!;
    const text = Object.values(parsed.nodeMap).find((n) => n.tagName === "text")!;

    let edited = updateElementAttributes(parsed.svgWithEditorIds, rect.editorId, {
      fill: "#2563eb",
      opacity: "0.5",
    });
    expect(edited).toContain('fill="#2563eb"');
    expect(edited).toContain('opacity="0.5"');

    edited = updateElementText(edited, text.editorId, "Updated Label");
    expect(edited).toContain("Updated Label");

    // Preserve existing translate(10 20) when applying new rotation/translation
    edited = updateElementTransform(edited, group.editorId, {
      translateX: 5,
      translateY: 0,
      rotate: 45,
      scaleX: 1,
      scaleY: 1,
      flipH: false,
      flipV: false,
    });
    expect(edited).toContain("translate(10 20)");
    expect(edited).toContain("rotate(45)");

    // Global color replacement
    edited = replaceColorGlobally(edited, "#2563eb", "#16a34a");
    expect(edited).toContain('fill="#16a34a"');
    expect(edited).not.toContain('fill="#2563eb"');

    // Global text hide
    edited = setAllTextVisibility(edited, true);
    expect(edited).toContain('display="none"');

    // Duplicate & delete
    const dup = duplicateElement(edited, rect.editorId);
    expect(dup.newEditorId).not.toBeNull();
    const afterDelete = deleteElement(dup.svg, dup.newEditorId!);
    expect(afterDelete).not.toContain(dup.newEditorId!);

    // Clean export strips internal data-f13-* attributes
    const exported = cleanSvgForExport(edited);
    expect(exported).not.toContain("data-f13-");
    expect(formatSvg(edited)).toContain("\n");
    expect(minifySvg(edited)).not.toContain("\n");

    // React JSX export converts hyphenated attributes properly
    const jsx = svgToReactComponent(edited, "TestGraphic");
    expect(jsx.ok).toBe(true);
    if (jsx.ok) {
      expect(jsx.code).toContain("strokeWidth=");
      expect(jsx.code).not.toContain("stroke-width=");
      expect(jsx.code).toContain("export function TestGraphic");
    }
  });
});

describe("setColoringPageMode", () => {
  it("uncolors SAMPLE_LOCAL_SVG to black outlines & white fills and restores losslessly", () => {
    const sanitized = sanitizeSvg(SAMPLE_LOCAL_SVG);
    expect(sanitized.ok).toBe(true);
    if (!sanitized.ok) return;

    const parsed = buildSvgTree(sanitized.svg)!;
    const beforeClean = cleanSvgForExport(parsed.svgWithEditorIds);

    const coloredOut = setColoringPageMode(parsed.svgWithEditorIds, true, 2.5);
    const diagnostics = computeSvgDiagnostics(coloredOut);
    const paletteHexes = diagnostics.uniqueColors.map((c) => c.color).sort();
    expect(paletteHexes).toEqual(["#000000", "#ffffff"]);

    const doc = parseSvgDom(coloredOut)!;
    // Filled shape with no original stroke (handlebar grip rect) gets white fill + black outline
    const grip = doc.querySelector('rect[x="508"]')!;
    expect(grip.getAttribute("fill")).toBe("#ffffff");
    expect(grip.getAttribute("stroke")).toBe("#000000");
    expect(grip.getAttribute("stroke-width")).toBe("2.5");

    // Stroke-only shape (bicycle frame path) keeps fill="none", black stroke, and original stroke-width="11"
    const framePath = doc.querySelector("#bicycle-frame > path")!;
    expect(framePath.getAttribute("fill")).toBe("none");
    expect(framePath.getAttribute("stroke")).toBe("#000000");
    expect(framePath.getAttribute("stroke-width")).toBe("11");

    // Text stays readable black fill without added outline
    const labelText = doc.querySelector("text")!;
    expect(labelText.getAttribute("fill")).toBe("#000000");
    expect(labelText.getAttribute("stroke")).toBeNull();

    // Adjusting outline thickness updates cleanly without losing originals
    const thicker = setColoringPageMode(coloredOut, true, 4);
    const thickerDoc = parseSvgDom(thicker)!;
    expect(thickerDoc.querySelector('rect[x="508"]')?.getAttribute("stroke-width")).toBe("4");

    // Export strips all internal data-f13-coloring-* attributes while keeping uncolored output
    const exported = cleanSvgForExport(thicker);
    expect(exported).not.toContain("data-f13-");
    expect(exported).toContain('fill="#ffffff"');
    expect(exported).toContain('stroke="#000000"');

    // Toggling off restores the exact original SVG
    const restored = setColoringPageMode(thicker, false);
    expect(restored).not.toContain("data-f13-coloring-");
    expect(cleanSvgForExport(restored)).toBe(beforeClean);
  });

  it("handles full-canvas background rects, inline styles, CSS <style> blocks, and preserves <mask>", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <defs>
        <mask id="m1"><rect x="0" y="0" width="400" height="300" fill="#ffffff" /></mask>
      </defs>
      <style>
        .sun { fill: #facc15; stroke: none; }
        .ray { fill: none; stroke: #f97316; stroke-width: 3; }
      </style>
      <rect id="bg" x="0" y="0" width="100%" height="100%" fill="#bae6fd" />
      <circle id="sun" class="sun" cx="100" cy="80" r="30" />
      <line id="ray" class="ray" x1="100" y1="30" x2="100" y2="10" />
      <path id="house" d="M150 200 L250 200 L250 120 Z" style="fill: #ef4444; opacity: 0.9" />
    </svg>`;

    const uncolored = setColoringPageMode(svg, true, 2);
    const doc = parseSvgDom(uncolored)!;

    // Background rect becomes white without getting an artificial border stroke
    const bg = doc.querySelector("#bg")!;
    expect(bg.getAttribute("fill")).toBe("#ffffff");
    expect(bg.getAttribute("stroke")).toBeNull();

    // Mask child stays completely untouched
    const maskRect = doc.querySelector("mask rect")!;
    expect(maskRect.getAttribute("fill")).toBe("#ffffff");
    expect(maskRect.getAttribute("stroke")).toBeNull();

    // <style> block colors are uncolored
    const styleText = doc.querySelector("style")!.textContent ?? "";
    expect(styleText).not.toContain("#facc15");
    expect(styleText).not.toContain("#f97316");
    expect(styleText).toContain("#ffffff");
    expect(styleText).toContain("#000000");

    // Inline styled shape loses inline fill color, preserves opacity, gains white fill + black outline
    const house = doc.querySelector("#house")!;
    expect(house.getAttribute("fill")).toBe("#ffffff");
    expect(house.getAttribute("stroke")).toBe("#000000");
    expect(house.getAttribute("stroke-width")).toBe("2");
    expect(house.getAttribute("style")).toContain("opacity: 0.9");
    expect(house.getAttribute("style")).not.toContain("#ef4444");

    // Toggling off restores <style> and inline styles completely
    const restored = setColoringPageMode(uncolored, false);
    const restoredDoc = parseSvgDom(restored)!;
    expect(restoredDoc.querySelector("#bg")?.getAttribute("fill")).toBe("#bae6fd");
    expect(restoredDoc.querySelector("#house")?.getAttribute("style")).toContain("#ef4444");
    expect(restoredDoc.querySelector("style")?.textContent).toContain("#facc15");
    expect(restoredDoc.querySelector("style")?.textContent).toContain("#f97316");
  });
});
