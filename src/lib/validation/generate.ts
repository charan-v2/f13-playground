import { z } from "zod";
import {
  F13_LANGUAGE_CODES,
  F13_MAX_PROMPT_LENGTH,
  type F13LanguageCode,
} from "@/lib/f13/types";

const languageEnum = z.enum(
  F13_LANGUAGE_CODES as [F13LanguageCode, ...F13LanguageCode[]]
);

export const generateRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Please enter a prompt describing what to draw.")
    .max(
      F13_MAX_PROMPT_LENGTH,
      `Prompt exceeds the maximum length of ${F13_MAX_PROMPT_LENGTH.toLocaleString()} characters.`
    ),
  labels: z.boolean().default(false),
  language: languageEnum.default("en"),
  photo: z.boolean().default(false),
});

export type GenerateRequestInput = z.infer<typeof generateRequestSchema>;
