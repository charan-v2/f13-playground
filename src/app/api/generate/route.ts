import { NextResponse } from "next/server";
import { createF13Client } from "@/lib/f13/client";
import { F13ApiError } from "@/lib/f13/errors";
import type { F13ApiErrorResponse } from "@/lib/f13/types";
import { generateRequestSchema } from "@/lib/validation/generate";

export const maxDuration = 300;

function errorResponse(
  status: number,
  code: string,
  message: string,
  extra?: { param?: string | null; retryAfter?: number | null }
) {
  const payload: F13ApiErrorResponse = {
    error: {
      code,
      message,
      status,
      param: extra?.param ?? null,
      retryAfter: extra?.retryAfter ?? null,
    },
  };
  const headers: Record<string, string> = {};
  if (extra?.retryAfter) {
    headers["Retry-After"] = String(extra.retryAfter);
  }
  return NextResponse.json(payload, { status, headers });
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = generateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return errorResponse(
      400,
      "invalid_request",
      firstIssue?.message ?? "Invalid generation request parameters.",
      { param: firstIssue?.path?.join(".") || null }
    );
  }

  const client = createF13Client();
  if (!client.hasApiKey()) {
    return errorResponse(
      401,
      "missing_api_key",
      "ESPRESSO_API_KEY is not configured on the server. Add your key to .env.local and restart the dev server."
    );
  }

  try {
    const result = await client.generate(parsed.data, request.signal);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof F13ApiError) {
      const httpStatus =
        error.status >= 400 && error.status <= 599 ? error.status : 502;
      return errorResponse(httpStatus, error.code, error.message, {
        param: error.param,
        retryAfter: error.retryAfter,
      });
    }

    return errorResponse(
      500,
      "generation_failed",
      "An unexpected server error occurred during SVG generation."
    );
  }
}
