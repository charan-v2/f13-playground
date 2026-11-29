import { NextResponse } from "next/server";
import {
  createGeminiEnhancerClient,
  GeminiApiError,
} from "@/lib/gemini/client";
import type { GeminiApiErrorResponse } from "@/lib/gemini/types";
import { enhancePromptRequestSchema } from "@/lib/validation/enhance";

export const maxDuration = 60;

function errorResponse(status: number, code: string, message: string) {
  const payload: GeminiApiErrorResponse = {
    error: { code, message, status },
  };
  return NextResponse.json(payload, { status });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = enhancePromptRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return errorResponse(
      400,
      "invalid_request",
      firstIssue?.message ?? "Invalid prompt enhancement request."
    );
  }

  const client = createGeminiEnhancerClient();
  if (!client.hasApiKey()) {
    return errorResponse(
      401,
      "missing_gemini_api_key",
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to .env.local and restart the dev server."
    );
  }

  try {
    const result = await client.enhance(parsed.data, request.signal);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiApiError) {
      const httpStatus =
        error.status >= 400 && error.status <= 599 ? error.status : 502;
      return errorResponse(httpStatus, error.code, error.message);
    }

    return errorResponse(
      500,
      "gemini_request_failed",
      "An unexpected server error occurred while enhancing the prompt."
    );
  }
}
