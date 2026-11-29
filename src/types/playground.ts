import type {
  F13GenerationConfig,
  F13PhotoResult,
  F13ReferenceImage,
} from "@/lib/f13/types";
import type { VisualSpecification } from "@/lib/gemini/types";
import type { StyleProfile } from "@/lib/styles/profiles";
import type { SvgDiagnostics } from "@/lib/svg/metadata";

export type WorkspaceMode = "playground" | "consistency";

export type CanvasBackground = "checkerboard" | "white" | "dark";

export type PhotoCompareMode =
  | "svg"
  | "photo"
  | "side-by-side"
  | "overlay"
  | "slider";

export type InspectorTab = "properties" | "layers" | "source" | "metadata";

export interface ActiveSvgDocument {
  id: string;
  source: "f13-api" | "sample" | "import";
  prompt: string;
  config: F13GenerationConfig;
  timestamp: number;
  durationMs: number;
  /** Unmodified API response or raw imported SVG (never rendered unsanitized) */
  rawOriginalSvg: string;
  /** Sanitized original SVG without editor mutations */
  sanitizedOriginalSvg: string;
  /** Sanitized original SVG with stable internal editor IDs (for per-element reset) */
  sanitizedOriginalWithIds: string;
  /** Current edited SVG with internal editor IDs */
  currentSvg: string;
  /** Optional aligned PNG returned by F13 when photo: true */
  photo: F13PhotoResult | null;
  /** Optional reference image sent to F13 for image-to-SVG generation */
  referenceImage?: F13ReferenceImage | null;
  /** Optional requested style metadata when generated via Prompt Studio / Style Profile */
  requestedStyle?: {
    rawPrompt: string;
    enhancedPrompt?: string | null;
    styleProfile?: StyleProfile | null;
    visualSpecification?: VisualSpecification | null;
    potentialLimitations?: string[];
  } | null;
  /** Warnings emitted during sanitization */
  sanitizationWarnings: string[];
  /** Diagnostics computed from the original sanitized SVG */
  originalMetadata: SvgDiagnostics;
}
