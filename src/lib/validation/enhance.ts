import { z } from "zod";
import { F13_MAX_PROMPT_LENGTH } from "@/lib/f13/types";

export const styleProfileInputSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(80),
  description: z.string().max(400).default(""),
  isBuiltIn: z.boolean().default(false),
  perspective: z.string().min(1).max(300),
  colorPalette: z.array(z.string().max(40)).max(16).default([]),
  colorPaletteDescription: z.string().max(300).default(""),
  outlineStyle: z.string().min(1).max(300),
  shading: z.string().min(1).max(300),
  detailLevel: z.string().min(1).max(300),
  background: z.string().min(1).max(300),
  composition: z.string().min(1).max(300),
});

export const enhancePromptRequestSchema = z.object({
  rawPrompt: z
    .string()
    .trim()
    .min(1, "Enter a prompt to enhance.")
    .max(
      F13_MAX_PROMPT_LENGTH,
      `Prompt exceeds ${F13_MAX_PROMPT_LENGTH.toLocaleString()} characters.`
    ),
  styleProfile: styleProfileInputSchema.nullable().optional(),
  categoryHint: z
    .enum(["auto", "drawing", "diagram", "chart", "map", "game_asset"])
    .default("auto"),
  model: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]+$/, "Invalid Gemini model identifier.")
    .max(80)
    .optional(),
});

export const geminiStructuredOutputSchema = z.object({
  enhancedPrompt: z.string().trim().min(1).max(F13_MAX_PROMPT_LENGTH),
  detectedCategory: z.enum([
    "drawing",
    "diagram",
    "chart",
    "map",
    "game_asset",
  ]),
  visualSpecification: z.object({
    subject: z.string().min(1),
    perspective: z.string().min(1),
    composition: z.string().min(1),
    colorPalette: z.array(z.string()).default([]),
    outlineStyle: z.string().min(1),
    shading: z.string().min(1),
    detailLevel: z.string().min(1),
    background: z.string().min(1),
  }),
  potentialLimitations: z.array(z.string()).default([]),
});

export type EnhancePromptInput = z.infer<typeof enhancePromptRequestSchema>;
