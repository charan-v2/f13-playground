export type BuiltInStyleProfileId =
  | "flat-vector"
  | "isometric"
  | "cartoon"
  | "pixel-art"
  | "technical-illustration"
  | "blueprint"
  | "line-art"
  | "custom";

export interface StyleProfile {
  id: string;
  name: string;
  description: string;
  isBuiltIn: boolean;
  perspective: string;
  colorPalette: string[];
  colorPaletteDescription: string;
  outlineStyle: string;
  shading: string;
  detailLevel: string;
  background: string;
  composition: string;
}

export const BUILT_IN_STYLE_PROFILES: StyleProfile[] = [
  {
    id: "flat-vector",
    name: "Flat vector",
    description: "Clean geometric vector shapes with bold solid fills and minimal clutter.",
    isBuiltIn: true,
    perspective: "Straight-on orthographic side or front view",
    colorPalette: ["#2563eb", "#0f172a", "#f59e0b", "#10b981", "#f8fafc"],
    colorPaletteDescription: "Vibrant primary cobalt, slate charcoal, warm amber, emerald, crisp off-white",
    outlineStyle: "No outlines or very thin subtle edges",
    shading: "Flat solid color blocks with minimal two-tone shadow shapes",
    detailLevel: "Medium — simplified iconic silhouettes",
    background: "Plain clean transparent or solid white background",
    composition: "Centered single subject with balanced padding on all sides",
  },
  {
    id: "isometric",
    name: "Isometric",
    description: "30-degree isometric projection suited for game worlds and city/map tiles.",
    isBuiltIn: true,
    perspective: "30-degree isometric three-quarter view from above",
    colorPalette: ["#3b82f6", "#1e293b", "#f97316", "#22c55e", "#e2e8f0"],
    colorPaletteDescription: "Cohesive mid-saturation game palette with distinct top/left/right value steps",
    outlineStyle: "Consistent crisp 1.5px dark slate outlines",
    shading: "Directional three-plane shading (light top, mid left, darker right face)",
    detailLevel: "Medium-high — clean architectural/prop geometry",
    background: "Plain isolated white background with no environment clutter",
    composition: "Centered isometric object sitting cleanly on an invisible ground plane",
  },
  {
    id: "cartoon",
    name: "Cartoon",
    description: "Playful rounded silhouettes with bold ink strokes and lively colours.",
    isBuiltIn: true,
    perspective: "Slight three-quarter view for expressive depth",
    colorPalette: ["#ef4444", "#facc15", "#38bdf8", "#4ade80", "#18181b"],
    colorPaletteDescription: "Bright saturated primary colors with deep charcoal ink",
    outlineStyle: "Bold uniform dark outlines with rounded caps and joins",
    shading: "Cel-shaded hard highlights and crisp shadow crescents",
    detailLevel: "Medium — exaggerated readable shapes",
    background: "Plain clean white background",
    composition: "Centered full-body or full-object framing with generous margins",
  },
  {
    id: "pixel-art",
    name: "Pixel art",
    description: "Experimental retro grid-aligned blocky vector approximation.",
    isBuiltIn: true,
    perspective: "Orthographic side or top-down retro 2D game view",
    colorPalette: ["#1d4ed8", "#dc2626", "#f59e0b", "#15803d", "#111827", "#f3f4f6"],
    colorPaletteDescription: "Limited 6-color retro 16-bit palette with high contrast",
    outlineStyle: "Stepped dark pixel-like outer border",
    shading: "Stepped blocky 2-level shading without smooth gradients",
    detailLevel: "Low-medium — simplified chunky geometric blocks",
    background: "Plain solid white background",
    composition: "Centered sprite-like object occupying ~75% of the frame",
  },
  {
    id: "technical-illustration",
    name: "Technical illustration",
    description: "Clean cutaway or mechanical illustration inspired by textbooks and manuals.",
    isBuiltIn: true,
    perspective: "Precise orthographic side view or clean 3/4 cutaway",
    colorPalette: ["#475569", "#94a3b8", "#0284c7", "#d97706", "#0f172a"],
    colorPaletteDescription: "Cool metallic steel grays with muted industrial blue and amber accents",
    outlineStyle: "Crisp uniform fine black technical ink lines (1–1.5px)",
    shading: "Clean subtle planar shading to distinguish depth and bevels",
    detailLevel: "High — distinct mechanical parts and clear component boundaries",
    background: "Plain clean white manual page background",
    composition: "Centered technical subject with clear separation of components",
  },
  {
    id: "blueprint",
    name: "Blueprint",
    description: "Engineering schematic aesthetic with high-contrast lines on technical layout.",
    isBuiltIn: true,
    perspective: "Strict orthographic plan, elevation, or schematic view",
    colorPalette: ["#1e3a8a", "#eff6ff", "#93c5fd", "#ffffff", "#1d4ed8"],
    colorPaletteDescription: "Deep blueprint navy and crisp white/ice-blue linework",
    outlineStyle: "Uniform precise thin white/light-blue technical strokes",
    shading: "None — wireframe and flat architectural fills only",
    detailLevel: "High — structured lines, alignment guides, and clean geometry",
    background: "Deep blueprint blue or clean plain technical background",
    composition: "Centered orthographic drawing aligned strictly horizontally and vertically",
  },
  {
    id: "line-art",
    name: "Line art",
    description: "Monochrome minimalist vector ink drawing suitable for colouring or plotting.",
    isBuiltIn: true,
    perspective: "Clear side or three-quarter profile view",
    colorPalette: ["#111827", "#ffffff"],
    colorPaletteDescription: "Pure black ink lines on white, no color fills",
    outlineStyle: "Clean consistent 2px black strokes with open white interiors",
    shading: "None — contour lines and minimal structural inner lines only",
    detailLevel: "Medium — crisp closed vector paths without hatching clutter",
    background: "Pure plain white background",
    composition: "Centered single subject with clean margins",
  },
  {
    id: "custom",
    name: "Custom",
    description: "Editable custom style template — tweak any visual dimension and save locally.",
    isBuiltIn: true,
    perspective: "Front three-quarter view",
    colorPalette: ["#2563eb", "#10b981", "#f59e0b", "#1e293b", "#f8fafc"],
    colorPaletteDescription: "Custom curated palette",
    outlineStyle: "Clean 1.5px dark outlines",
    shading: "Simple flat two-tone shading",
    detailLevel: "Medium",
    background: "Plain white background",
    composition: "Centered single object with consistent framing",
  },
];

export function getStyleProfileById(
  id: string,
  customProfiles: StyleProfile[] = []
): StyleProfile {
  const all = [...BUILT_IN_STYLE_PROFILES, ...customProfiles];
  return all.find((p) => p.id === id) ?? BUILT_IN_STYLE_PROFILES[0];
}
