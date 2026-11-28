import { z } from "zod";
import {
  F13_LANGUAGE_CODES,
  F13_MAX_IMAGE_BYTES,
  F13_MAX_PROMPT_LENGTH,
  type F13LanguageCode,
} from "@/lib/f13/types";

const languageEnum = z.enum(
  F13_LANGUAGE_CODES as [F13LanguageCode, ...F13LanguageCode[]]
);

const DATA_URL_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

export function estimateBase64Bytes(base64Payload: string): number {
  const cleaned = base64Payload.replace(/\s+/g, "");
  const padding = cleaned.endsWith("==") ? 2 : cleaned.endsWith("=") ? 1 : 0;
  return Math.floor((cleaned.length * 3) / 4) - padding;
}

const referenceImageSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    const match = DATA_URL_IMAGE_REGEX.exec(val);
    if (!match) {
      ctx.addIssue({
        code: "custom",
        message:
          "Reference image must be a base64 data URL of a PNG, JPEG, or WebP image (external http/https links are not accepted by F13 Espresso).",
      });
      return;
    }

    const decodedBytes = estimateBase64Bytes(match[2]);
    if (decodedBytes <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "Reference image data is empty.",
      });
      return;
    }

    if (decodedBytes > F13_MAX_IMAGE_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: "Reference image exceeds the 5 MB limit.",
      });
    }
  });

export const generateRequestSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .max(
        F13_MAX_PROMPT_LENGTH,
        `Prompt exceeds the maximum length of ${F13_MAX_PROMPT_LENGTH.toLocaleString()} characters.`
      )
      .default(""),
    referenceImageDataUrl: referenceImageSchema.nullable().optional(),
    labels: z.boolean().default(false),
    language: languageEnum.default("en"),
    photo: z.boolean().default(false),
  })
  .refine(
    (data) => data.prompt.length > 0 || Boolean(data.referenceImageDataUrl),
    {
      message:
        "Please enter a prompt or attach a reference image (PNG, JPEG, or WebP).",
      path: ["prompt"],
    }
  );

export type GenerateRequestInput = z.infer<typeof generateRequestSchema>;
