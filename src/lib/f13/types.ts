export const F13_BASE_URL =
  "https://ls-espresso-openai-yezmxbhcwq-ew.a.run.app/v1";

export const F13_MODEL = "espresso" as const;

export const F13_TIMEOUT_MS = 300_000;
export const F13_MAX_PROMPT_LENGTH = 8_000;
export const F13_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB max per F13 Espresso docs
export const F13_SUPPORTED_IMAGE_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type F13SupportedImageMime = (typeof F13_SUPPORTED_IMAGE_MIMES)[number];

export interface F13ReferenceImage {
  /** Base64 data URL: data:image/(png|jpeg|webp);base64,... */
  dataUrl: string;
  fileName?: string;
  mimeType: string;
  sizeBytes: number;
}

export interface F13LanguageOption {
  code: F13LanguageCode;
  name: string;
}

export const F13_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "de", name: "German" },
  { code: "fr", name: "French" },
  { code: "es", name: "Spanish" },
  { code: "it", name: "Italian" },
  { code: "pt-PT", name: "Portuguese (Portugal)" },
  { code: "pt-BR", name: "Portuguese (Brazil)" },
  { code: "nl", name: "Dutch" },
  { code: "ca", name: "Catalan" },
  { code: "eu", name: "Basque" },
  { code: "gl", name: "Galician" },
  { code: "cy", name: "Welsh" },
  { code: "ga", name: "Irish" },
  { code: "mt", name: "Maltese" },
  { code: "sv", name: "Swedish" },
  { code: "da", name: "Danish" },
  { code: "nb", name: "Norwegian Bokmål" },
  { code: "fi", name: "Finnish" },
  { code: "is", name: "Icelandic" },
  { code: "pl", name: "Polish" },
  { code: "cs", name: "Czech" },
  { code: "sk", name: "Slovak" },
  { code: "hu", name: "Hungarian" },
  { code: "sl", name: "Slovenian" },
  { code: "hr", name: "Croatian" },
  { code: "ro", name: "Romanian" },
  { code: "et", name: "Estonian" },
  { code: "lv", name: "Latvian" },
  { code: "lt", name: "Lithuanian" },
  { code: "bg", name: "Bulgarian" },
  { code: "sr", name: "Serbian (Cyrillic)" },
  { code: "sr-Latn", name: "Serbian (Latin)" },
  { code: "bs", name: "Bosnian" },
  { code: "mk", name: "Macedonian" },
  { code: "sq", name: "Albanian" },
  { code: "el", name: "Greek" },
  { code: "tr", name: "Turkish" },
  { code: "uk", name: "Ukrainian" },
  { code: "ru", name: "Russian" },
  { code: "be", name: "Belarusian" },
  { code: "zh-Hans", name: "Chinese (Simplified)" },
  { code: "zh-Hant", name: "Chinese (Traditional)" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "id", name: "Indonesian" },
  { code: "ms", name: "Malay" },
  { code: "fil", name: "Filipino" },
  { code: "vi", name: "Vietnamese" },
  { code: "th", name: "Thai" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ar", name: "Arabic" },
  { code: "fa", name: "Persian" },
  { code: "ur", name: "Urdu" },
  { code: "he", name: "Hebrew" },
] as const;

export type F13LanguageCode = (typeof F13_LANGUAGES)[number]["code"];

export const F13_LANGUAGE_CODES: readonly F13LanguageCode[] = F13_LANGUAGES.map(
  (lang) => lang.code
);

export interface F13GenerationConfig {
  labels: boolean;
  language: F13LanguageCode;
  photo: boolean;
}

export interface F13GenerateRequest extends F13GenerationConfig {
  prompt: string;
  /** Optional base64 data URL (PNG, JPEG, or WebP, max 5 MB) */
  referenceImageDataUrl?: string | null;
}

export type F13MessageContentPart =
  | {
      type: "text";
      text: string;
    }
  | {
      type: "image_url";
      image_url: {
        url: string;
      };
    };

export interface F13UpstreamRequestBody {
  model: typeof F13_MODEL;
  messages: Array<{
    role: "user";
    content: string | F13MessageContentPart[];
  }>;
  labels?: boolean;
  language?: F13LanguageCode;
  photo?: boolean;
}

export interface F13UpstreamChoice {
  index: number;
  message: {
    role: "assistant";
    content: string | null;
    refusal?: string | null;
  };
  logprobs?: null;
  finish_reason?: string | null;
}

export interface F13GeneratedImagePayload {
  svg?: string;
  image?: {
    format?: string;
    width?: number;
    height?: number;
    b64_json?: string;
  };
}

export interface F13UpstreamResponse {
  id?: string;
  object?: string;
  created?: number;
  model?: string;
  choices?: F13UpstreamChoice[];
  generated_image?: F13GeneratedImagePayload | null;
}

export interface F13PhotoResult {
  b64Json: string;
  format: string;
  width?: number;
  height?: number;
}

export interface F13GenerateResponse {
  id: string;
  created: number;
  model: string;
  prompt: string;
  usedReferenceImage: boolean;
  config: F13GenerationConfig;
  svg: string;
  photo: F13PhotoResult | null;
  durationMs: number;
}

export interface F13ApiErrorResponse {
  error: {
    code: string;
    message: string;
    status: number;
    param?: string | null;
    retryAfter?: number | null;
  };
}
