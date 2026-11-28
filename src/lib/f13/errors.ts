export type F13ErrorCode =
  | "missing_api_key"
  | "invalid_api_key"
  | "invalid_request"
  | "invalid_json"
  | "model_not_found"
  | "request_too_large"
  | "unsupported_media_type"
  | "unsupported_request"
  | "rate_limit_exceeded"
  | "generation_failed"
  | "timeout"
  | "aborted"
  | "invalid_upstream_response"
  | "network_error";

export class F13ApiError extends Error {
  public readonly status: number;
  public readonly code: F13ErrorCode | string;
  public readonly param?: string | null;
  public readonly retryAfter?: number | null;

  constructor(options: {
    message: string;
    status: number;
    code: F13ErrorCode | string;
    param?: string | null;
    retryAfter?: number | null;
  }) {
    super(options.message);
    this.name = "F13ApiError";
    this.status = options.status;
    this.code = options.code;
    this.param = options.param ?? null;
    this.retryAfter = options.retryAfter ?? null;
  }
}

export function getFriendlyF13ErrorMessage(
  code: string,
  fallbackMessage?: string,
  retryAfter?: number | null
): string {
  switch (code) {
    case "missing_api_key":
      return "ESPRESSO_API_KEY is not configured on the server. Add your key to .env.local and restart the dev server.";
    case "invalid_api_key":
      return "The F13 Espresso API key is missing, invalid, or past its 48-hour expiry. Request a fresh key and update ESPRESSO_API_KEY.";
    case "unsupported_request":
      return (
        fallbackMessage ||
        "This prompt could not be drawn. Describe a real object, textbook diagram, chart with data, or map."
      );
    case "rate_limit_exceeded":
      return retryAfter
        ? `Rate limit exceeded (max 2 requests/second). Please wait ${retryAfter}s before trying again.`
        : "Rate limit exceeded (max 2 requests/second). Wait a moment and try again.";
    case "request_too_large":
      return "The request payload exceeds the 8 MB limit. Use a smaller reference image (max 5 MB) or shorten the prompt.";
    case "timeout":
      return "Generation timed out (300s limit). Drawings can take longer; try simplifying the prompt or retrying.";
    case "generation_failed":
      return "F13 Espresso could not generate the picture. Try again or rephrase the prompt.";
    case "aborted":
      return "Generation request was cancelled.";
    case "invalid_request":
      return (
        fallbackMessage ||
        "The request parameters were rejected by F13 Espresso. Check that any reference image is a PNG, JPEG, or WebP under 5 MB."
      );
    default:
      return fallbackMessage || "An unexpected error occurred while calling F13 Espresso.";
  }
}
