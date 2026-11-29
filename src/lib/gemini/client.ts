import {
  DEFAULT_GEMINI_MODEL,
  type EnhancePromptRequest,
  type EnhancePromptResponse,
} from "./types";
import { geminiStructuredOutputSchema } from "@/lib/validation/enhance";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_TIMEOUT_MS = 45_000;

export class GeminiApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(options: { status: number; code: string; message: string }) {
    super(options.message);
    this.name = "GeminiApiError";
    this.status = options.status;
    this.code = options.code;
  }
}

export interface GeminiClientOptions {
  apiKey?: string;
  defaultModel?: string;
  fetchImpl?: typeof fetch;
}

const SYSTEM_INSTRUCTION = `You are a specialist prompt engineer for F13 Espresso, a text-to-SVG generation model.

Your job is to transform a user's raw description into a concrete, F13-compatible visual prompt and structured visual specification.

Core F13 Espresso facts & constraints you MUST respect:
1. F13 Espresso routes requests based on wording into 4 core modes:
   - Drawing (a real thing as it looks; default when not asking for diagram/chart/map)
   - Diagram (textbook science/maths/anatomy/geography diagram, e.g. "a labelled plant cell", "free-body diagram of...")
   - Chart (bar, stacked bar, line, scatter, pie, donut, radar, Gantt, timeline, flowchart, sequence diagram, decision tree, mind map, org chart, Venn, cycle, 2x2 matrix)
   - Map (a place with cities/landmarks marked or countries highlighted, e.g. "map of Germany with...")
2. Experimental game assets (isometric buildings, sprites, pixel art, fantasy props, top-down vehicles) are UNDOCUMENTED experimental use cases — preserve the user's subject and describe concrete geometry, angle, silhouette, colours, outlines, shading, and plain background, while honestly noting experimental limitations in potentialLimitations.
3. Preserve the user's exact subject and intent. Do NOT change what the user asked for.
4. Do NOT assume F13 Espresso supports arbitrary fine-art styles, multi-turn conversational memory, targeted SVG editing, exact hex-code obedience, or guaranteed cross-request character consistency. Call out those risks honestly in potentialLimitations when relevant!
5. Adapt your wording to the detected category:
   - For drawings & game assets: write one crisp, descriptive prompt specifying the single subject, exact perspective/angle, composition/framing, colour palette (using clear colour names, plus hex hints only if helpful), outline weight/style, shading style, detail level, and plain background.
   - For diagrams: keep textbook naming clarity ("cross-section of...", "labelled diagram of...") and clear visual hierarchy without breaking F13's diagram routing.
   - For charts: keep the exact chart type prefix ("bar chart of...", "flowchart of...") and preserve ALL user-supplied numbers/steps verbatim!
   - For maps: keep the "map of..." prefix and preserve all named places/highlights verbatim!
6. Keep enhancedPrompt concise (typically 35–110 words), natural English, single-scene, and free of meta-commentary or markdown formatting.`;

const RESPONSE_JSON_SCHEMA = {
  type: "OBJECT",
  required: [
    "enhancedPrompt",
    "detectedCategory",
    "visualSpecification",
    "potentialLimitations",
  ],
  properties: {
    enhancedPrompt: {
      type: "STRING",
      description:
        "The single ready-to-send F13 Espresso prompt preserving the user's subject and incorporating the visual specification.",
    },
    detectedCategory: {
      type: "STRING",
      enum: ["drawing", "diagram", "chart", "map", "game_asset"],
    },
    visualSpecification: {
      type: "OBJECT",
      required: [
        "subject",
        "perspective",
        "composition",
        "colorPalette",
        "outlineStyle",
        "shading",
        "detailLevel",
        "background",
      ],
      properties: {
        subject: { type: "STRING" },
        perspective: { type: "STRING" },
        composition: { type: "STRING" },
        colorPalette: {
          type: "ARRAY",
          items: { type: "STRING" },
          description: "Requested colours (hex codes or named colours).",
        },
        outlineStyle: { type: "STRING" },
        shading: { type: "STRING" },
        detailLevel: { type: "STRING" },
        background: { type: "STRING" },
      },
    },
    potentialLimitations: {
      type: "ARRAY",
      items: { type: "STRING" },
      description:
        "Honest list of F13 Espresso limitations or consistency caveats relevant to this prompt.",
    },
  },
};

function buildUserMessage(input: EnhancePromptRequest): string {
  const parts: string[] = [`Raw user description:\n"${input.rawPrompt}"`];

  if (input.categoryHint && input.categoryHint !== "auto") {
    parts.push(`Requested category hint: ${input.categoryHint}`);
  }

  if (input.styleProfile) {
    const p = input.styleProfile;
    parts.push(
      `Apply this reusable Style Profile ("${p.name}"):\n` +
        `- Perspective: ${p.perspective}\n` +
        `- Colour palette: ${p.colorPalette.join(", ")}${p.colorPaletteDescription ? ` (${p.colorPaletteDescription})` : ""}\n` +
        `- Outline style: ${p.outlineStyle}\n` +
        `- Shading: ${p.shading}\n` +
        `- Detail level: ${p.detailLevel}\n` +
        `- Background: ${p.background}\n` +
        `- Composition: ${p.composition}`
    );
  } else {
    parts.push(
      "No explicit style profile was selected; choose clean, F13-friendly vector defaults appropriate to the subject."
    );
  }

  parts.push(
    "Return valid JSON matching the schema with enhancedPrompt, detectedCategory, visualSpecification, and potentialLimitations."
  );

  return parts.join("\n\n");
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export class GeminiPromptEnhancerClient {
  private readonly apiKey: string;
  private readonly defaultModel: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GeminiClientOptions = {}) {
    this.apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.defaultModel = (
      options.defaultModel ??
      process.env.GEMINI_MODEL ??
      DEFAULT_GEMINI_MODEL
    ).trim();
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  public getConfiguredModel(override?: string): string {
    return (override?.trim() || this.defaultModel || DEFAULT_GEMINI_MODEL);
  }

  public async enhance(
    input: EnhancePromptRequest,
    externalSignal?: AbortSignal
  ): Promise<EnhancePromptResponse> {
    if (!this.apiKey) {
      throw new GeminiApiError({
        status: 401,
        code: "missing_gemini_api_key",
        message:
          "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to .env.local and restart the server.",
      });
    }

    const model = this.getConfiguredModel(input.model);
    const timeoutSignal = AbortSignal.timeout(GEMINI_TIMEOUT_MS);
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, timeoutSignal])
      : timeoutSignal;

    const startedAt = Date.now();
    let response: Response;

    try {
      response = await this.fetchImpl(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: buildUserMessage(input) }],
              },
            ],
            generationConfig: {
              temperature: 0.35,
              responseMimeType: "application/json",
              responseSchema: RESPONSE_JSON_SCHEMA,
            },
          }),
          signal,
          cache: "no-store",
        }
      );
    } catch (error) {
      if (externalSignal?.aborted) {
        throw new GeminiApiError({
          status: 499,
          code: "aborted",
          message: "Prompt enhancement was cancelled.",
        });
      }
      if (
        timeoutSignal.aborted ||
        (error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError"))
      ) {
        throw new GeminiApiError({
          status: 504,
          code: "gemini_timeout",
          message: "Gemini prompt enhancement timed out. Please try again.",
        });
      }
      throw new GeminiApiError({
        status: 502,
        code: "gemini_network_error",
        message: "Failed to reach the Gemini API. Check your network connection.",
      });
    }

    const durationMs = Date.now() - startedAt;

    let body: GeminiGenerateContentResponse;
    try {
      body = (await response.json()) as GeminiGenerateContentResponse;
    } catch {
      throw new GeminiApiError({
        status: response.ok ? 502 : response.status,
        code: "invalid_gemini_response",
        message: `Gemini API returned a non-JSON response (HTTP ${response.status}).`,
      });
    }

    if (!response.ok) {
      const msg =
        body.error?.message ||
        `Gemini API request failed with HTTP ${response.status}.`;
      const code =
        response.status === 401 || response.status === 403
          ? "invalid_gemini_api_key"
          : response.status === 429
            ? "gemini_rate_limited"
            : "gemini_request_failed";
      throw new GeminiApiError({
        status: response.status,
        code,
        message: msg,
      });
    }

    const rawText = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new GeminiApiError({
        status: 502,
        code: "empty_gemini_response",
        message: "Gemini returned an empty response without structured prompt JSON.",
      });
    }

    let parsedJson: unknown;
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new GeminiApiError({
        status: 502,
        code: "invalid_gemini_json",
        message: "Gemini returned malformed JSON that could not be parsed.",
      });
    }

    const validated = geminiStructuredOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new GeminiApiError({
        status: 502,
        code: "invalid_gemini_schema",
        message:
          "Gemini returned JSON that did not match the expected visual specification schema.",
      });
    }

    return {
      rawPrompt: input.rawPrompt,
      enhancedPrompt: validated.data.enhancedPrompt,
      detectedCategory: validated.data.detectedCategory,
      visualSpecification: validated.data.visualSpecification,
      potentialLimitations: validated.data.potentialLimitations,
      model,
      durationMs,
      styleProfileId: input.styleProfile?.id ?? null,
      styleProfileName: input.styleProfile?.name ?? null,
    };
  }
}

export function createGeminiEnhancerClient(
  options?: GeminiClientOptions
): GeminiPromptEnhancerClient {
  return new GeminiPromptEnhancerClient(options);
}
