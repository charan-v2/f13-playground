import { F13ApiError, getFriendlyF13ErrorMessage } from "./errors";
import {
  F13_BASE_URL,
  F13_MODEL,
  F13_TIMEOUT_MS,
  type F13GenerateRequest,
  type F13GenerateResponse,
  type F13MessageContentPart,
  type F13PhotoResult,
  type F13UpstreamRequestBody,
  type F13UpstreamResponse,
} from "./types";

export interface F13ClientOptions {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface UpstreamErrorBody {
  error?: {
    message?: string;
    type?: string;
    param?: string | null;
    code?: string;
  };
}

function parseRetryAfter(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const parsed = Number(headerValue);
  return Number.isFinite(parsed) && parsed > 0 ? Math.ceil(parsed) : null;
}

export class F13EspressoClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: F13ClientOptions = {}) {
    this.apiKey = (options.apiKey ?? process.env.ESPRESSO_API_KEY ?? "").trim();
    this.baseUrl = (options.baseUrl ?? F13_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? F13_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  public async generate(
    input: F13GenerateRequest,
    externalSignal?: AbortSignal
  ): Promise<F13GenerateResponse> {
    if (!this.apiKey) {
      throw new F13ApiError({
        status: 401,
        code: "missing_api_key",
        message: getFriendlyF13ErrorMessage("missing_api_key"),
      });
    }

    const trimmedPrompt = input.prompt.trim();
    const hasReferenceImage = Boolean(input.referenceImageDataUrl);

    let messageContent: string | F13MessageContentPart[];
    if (input.referenceImageDataUrl) {
      const parts: F13MessageContentPart[] = [];
      if (trimmedPrompt) {
        parts.push({ type: "text", text: trimmedPrompt });
      }
      parts.push({
        type: "image_url",
        image_url: { url: input.referenceImageDataUrl },
      });
      messageContent = parts;
    } else {
      messageContent = trimmedPrompt;
    }

    const body: F13UpstreamRequestBody = {
      model: F13_MODEL,
      messages: [{ role: "user", content: messageContent }],
      labels: input.labels,
      language: input.language,
      photo: input.photo,
    };

    const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, timeoutSignal])
      : timeoutSignal;

    const startedAt = Date.now();
    let response: Response;

    try {
      // Automatic retries are explicitly disabled per F13 Espresso API guidance.
      response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal,
        cache: "no-store",
      });
    } catch (error) {
      if (externalSignal?.aborted) {
        throw new F13ApiError({
          status: 499,
          code: "aborted",
          message: getFriendlyF13ErrorMessage("aborted"),
        });
      }

      if (
        timeoutSignal.aborted ||
        (error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError"))
      ) {
        throw new F13ApiError({
          status: 504,
          code: "timeout",
          message: getFriendlyF13ErrorMessage("timeout"),
        });
      }

      throw new F13ApiError({
        status: 502,
        code: "network_error",
        message:
          "Failed to reach the F13 Espresso API. Check your network connection and try again.",
      });
    }

    const durationMs = Date.now() - startedAt;

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new F13ApiError({
        status: response.ok ? 502 : response.status,
        code: "invalid_upstream_response",
        message: `F13 Espresso returned a non-JSON response (HTTP ${response.status}).`,
      });
    }

    if (!response.ok) {
      const errBody = payload as UpstreamErrorBody;
      const code = errBody?.error?.code ?? this.statusToErrorCode(response.status);
      const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
      const rawMessage = errBody?.error?.message;
      throw new F13ApiError({
        status: response.status,
        code,
        param: errBody?.error?.param ?? null,
        retryAfter,
        message: getFriendlyF13ErrorMessage(code, rawMessage, retryAfter),
      });
    }

    const parsed = payload as F13UpstreamResponse;
    const svg = parsed.choices?.[0]?.message?.content;

    if (typeof svg !== "string" || !svg.trim().includes("<svg")) {
      throw new F13ApiError({
        status: 502,
        code: "invalid_upstream_response",
        message:
          "F13 Espresso returned a response without valid SVG content in choices[0].message.content.",
      });
    }

    let photo: F13PhotoResult | null = null;
    const imagePayload = parsed.generated_image?.image;
    if (
      imagePayload &&
      typeof imagePayload.b64_json === "string" &&
      imagePayload.b64_json.length > 0
    ) {
      photo = {
        b64Json: imagePayload.b64_json,
        format: imagePayload.format ?? "png",
        width: imagePayload.width,
        height: imagePayload.height,
      };
    }

    return {
      id: parsed.id ?? `espresso-${Date.now()}`,
      created: parsed.created ?? Math.floor(Date.now() / 1000),
      model: parsed.model ?? F13_MODEL,
      prompt: trimmedPrompt,
      usedReferenceImage: hasReferenceImage,
      config: {
        labels: input.labels,
        language: input.language,
        photo: input.photo,
      },
      svg,
      photo,
      durationMs,
    };
  }

  private statusToErrorCode(status: number): string {
    switch (status) {
      case 400:
        return "invalid_request";
      case 401:
        return "invalid_api_key";
      case 404:
        return "model_not_found";
      case 413:
        return "request_too_large";
      case 415:
        return "unsupported_media_type";
      case 422:
        return "unsupported_request";
      case 429:
        return "rate_limit_exceeded";
      case 504:
        return "timeout";
      default:
        return "generation_failed";
    }
  }
}

export function createF13Client(options?: F13ClientOptions): F13EspressoClient {
  return new F13EspressoClient(options);
}
