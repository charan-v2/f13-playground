import type { StyleProfile } from "@/lib/styles/profiles";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export type EspressoCategory =
  | "drawing"
  | "diagram"
  | "chart"
  | "map"
  | "game_asset";

export interface VisualSpecification {
  subject: string;
  perspective: string;
  composition: string;
  colorPalette: string[];
  outlineStyle: string;
  shading: string;
  detailLevel: string;
  background: string;
}

export interface EnhancePromptRequest {
  rawPrompt: string;
  styleProfile?: StyleProfile | null;
  categoryHint?: EspressoCategory | "auto";
  model?: string;
}

export interface EnhancePromptResponse {
  rawPrompt: string;
  enhancedPrompt: string;
  detectedCategory: EspressoCategory;
  visualSpecification: VisualSpecification;
  potentialLimitations: string[];
  model: string;
  durationMs: number;
  styleProfileId?: string | null;
  styleProfileName?: string | null;
}

export interface GeminiApiErrorResponse {
  error: {
    code: string;
    message: string;
    status: number;
  };
}
