import { describe, expect, it } from "vitest";
import { BUILT_IN_STYLE_PROFILES } from "@/lib/styles/profiles";
import { buildRequestedVsObservedReport } from "@/lib/svg/consistency";
import { computeSvgDiagnostics } from "@/lib/svg/metadata";
import { normalizeSvg } from "@/lib/svg/normalize";

const SAMPLE_ASSET = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
  <rect x="20" y="20" width="200" height="160" fill="#e11d48" stroke="#0f172a" stroke-width="5" />
  <circle cx="500" cy="200" r="90" fill="#38bdf8" stroke="#1e293b" stroke-width="1.25" />
</svg>`;

describe("normalizeSvg", () => {
  it("deterministically snaps colours, normalizes viewBox + padding, and standardizes stroke width without mutating original", () => {
    const originalCopy = SAMPLE_ASSET;
    const res = normalizeSvg(SAMPLE_ASSET, {
      snapPalette: true,
      targetPalette: ["#dc2626", "#2563eb", "#111827"],
      normalizeViewBox: true,
      targetSize: 512,
      padding: 32,
      normalizeStrokeWidth: true,
      targetStrokeWidth: 2,
    });

    // Original string untouched
    expect(SAMPLE_ASSET).toBe(originalCopy);

    // Output viewBox and dimensions are normalized
    expect(res.outputViewBox).toBe("0 0 512 512");
    expect(res.svg).toContain('viewBox="0 0 512 512"');
    expect(res.svg).toContain('width="512"');
    expect(res.svg).toContain('height="512"');

    // Colours snapped to nearest target palette hex
    const diag = computeSvgDiagnostics(res.svg);
    const observedHexes = diag.uniqueColors.map((c) => c.color);
    for (const hex of observedHexes) {
      expect(["#dc2626", "#2563eb", "#111827"]).toContain(hex);
    }

    // Strokes normalized to 2
    expect(res.normalizedStrokesCount).toBe(2);
    expect(res.svg).toContain('stroke-width="2"');
    expect(res.svg).not.toContain('stroke-width="5"');
  });
});

describe("buildRequestedVsObservedReport", () => {
  it("separates requested profile properties from observed SVG metrics", () => {
    const blueprint = BUILT_IN_STYLE_PROFILES.find((p) => p.id === "blueprint")!;
    const report = buildRequestedVsObservedReport(SAMPLE_ASSET, blueprint);

    expect(report.requested.profileName).toBe("Blueprint");
    expect(report.requested.colorPalette.length).toBeGreaterThan(0);
    expect(report.observed.hasOutlines).toBe(true);
    expect(report.observed.observedStrokeWidths).toEqual([1.25, 5]);
    expect(report.observed.aspectRatio).toBe("2.00");
    expect(report.paletteAdherencePercent).toBeTypeOf("number");
  });
});
