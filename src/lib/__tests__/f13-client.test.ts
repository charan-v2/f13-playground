import { describe, expect, it, vi } from "vitest";
import { F13EspressoClient } from "@/lib/f13/client";
import { F13ApiError } from "@/lib/f13/errors";
import { generateRequestSchema } from "@/lib/validation/generate";
import { POST } from "@/app/api/generate/route";

describe("generateRequestSchema", () => {
  it("accepts valid prompt with defaults", () => {
    const res = generateRequestSchema.safeParse({ prompt: "a red bicycle" });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data).toEqual({
        prompt: "a red bicycle",
        labels: false,
        language: "en",
        photo: false,
      });
    }
  });

  it("rejects empty prompts and prompts over 8,000 characters", () => {
    expect(generateRequestSchema.safeParse({ prompt: "   " }).success).toBe(false);
    expect(
      generateRequestSchema.safeParse({ prompt: "a".repeat(8001) }).success
    ).toBe(false);
  });

  it("rejects undocumented language codes", () => {
    expect(
      generateRequestSchema.safeParse({
        prompt: "a red bicycle",
        language: "xx-INVALID",
      }).success
    ).toBe(false);
  });

  it("accepts a base64 PNG/JPEG/WebP reference image with optional prompt", () => {
    const samplePngDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const res = generateRequestSchema.safeParse({
      prompt: "",
      referenceImageDataUrl: samplePngDataUrl,
    });
    expect(res.success).toBe(true);
  });

  it("rejects external image URLs and unsupported image MIME types", () => {
    expect(
      generateRequestSchema.safeParse({
        prompt: "my watering can",
        referenceImageDataUrl: "https://example.com/can.jpg",
      }).success
    ).toBe(false);

    expect(
      generateRequestSchema.safeParse({
        prompt: "my watering can",
        referenceImageDataUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      }).success
    ).toBe(false);
  });

  it("rejects reference images exceeding 5 MB", () => {
    const overFiveMbBase64 = "A".repeat(7_000_000);
    const res = generateRequestSchema.safeParse({
      prompt: "huge photo",
      referenceImageDataUrl: `data:image/jpeg;base64,${overFiveMbBase64}`,
    });
    expect(res.success).toBe(false);
  });
});

describe("F13EspressoClient", () => {
  it("throws missing_api_key when key is absent", async () => {
    const client = new F13EspressoClient({ apiKey: "" });
    await expect(
      client.generate({
        prompt: "a red bicycle",
        labels: false,
        language: "en",
        photo: false,
      })
    ).rejects.toMatchObject({
      code: "missing_api_key",
      status: 401,
    });
  });

  it("parses valid SVG and optional aligned PNG", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "chatcmpl-123",
          created: 1795795176,
          model: "espresso",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content:
                  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#ff0000" /></svg>',
              },
            },
          ],
          generated_image: {
            image: {
              format: "png",
              width: 1024,
              height: 1024,
              b64_json: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    const result = await client.generate({
      prompt: "a hot air balloon",
      labels: true,
      language: "de",
      photo: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://ls-espresso-openai-yezmxbhcwq-ew.a.run.app/v1/chat/completions"
    );
    expect(JSON.parse(init.body)).toEqual({
      model: "espresso",
      messages: [{ role: "user", content: "a hot air balloon" }],
      labels: true,
      language: "de",
      photo: true,
    });

    expect(result.svg).toContain("<svg");
    expect(result.photo?.b64Json).toContain("iVBORw0KGgo");
    expect(result.photo?.width).toBe(1024);
  });

  it("sends multipart content array when referenceImageDataUrl is provided", async () => {
    const sampleDataUrl =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==";
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "chatcmpl-ref-1",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content:
                  '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10" /></svg>',
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    const result = await client.generate({
      prompt: "my watering can",
      referenceImageDataUrl: sampleDataUrl,
      labels: true,
      language: "en",
      photo: false,
    });

    const [, init] = mockFetch.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({
      model: "espresso",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "my watering can" },
            { type: "image_url", image_url: { url: sampleDataUrl } },
          ],
        },
      ],
      labels: true,
      language: "en",
      photo: false,
    });
    expect(result.usedReferenceImage).toBe(true);
  });

  it("sends only image_url part when reference image is sent without text prompt", async () => {
    const sampleDataUrl =
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "chatcmpl-ref-2",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    await client.generate({
      prompt: "",
      referenceImageDataUrl: sampleDataUrl,
      labels: false,
      language: "en",
      photo: false,
    });

    const [, init] = mockFetch.mock.calls[0];
    expect(JSON.parse(init.body).messages).toEqual([
      {
        role: "user",
        content: [{ type: "image_url", image_url: { url: sampleDataUrl } }],
      },
    ]);
  });

  it("handles missing optional PNG gracefully", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "chatcmpl-456",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    const result = await client.generate({
      prompt: "map of Peru",
      labels: false,
      language: "en",
      photo: true,
    });

    expect(result.photo).toBeNull();
  });

  it("handles 422 unsupported_request", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: "This request can't be drawn.",
            type: "invalid_request_error",
            param: "messages",
            code: "unsupported_request",
          },
        }),
        { status: 422 }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    await expect(
      client.generate({
        prompt: "hello how are you?",
        labels: false,
        language: "en",
        photo: false,
      })
    ).rejects.toMatchObject({
      status: 422,
      code: "unsupported_request",
    });
  });

  it("handles 429 rate_limit_exceeded with Retry-After header", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: "Too many requests",
            code: "rate_limit_exceeded",
          },
        }),
        { status: 429, headers: { "Retry-After": "3" } }
      )
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      fetchImpl: mockFetch,
    });

    try {
      await client.generate({
        prompt: "a red bicycle",
        labels: false,
        language: "en",
        photo: false,
      });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(F13ApiError);
      const apiErr = err as F13ApiError;
      expect(apiErr.status).toBe(429);
      expect(apiErr.code).toBe("rate_limit_exceeded");
      expect(apiErr.retryAfter).toBe(3);
      expect(apiErr.message).toContain("3s");
    }
  });

  it("handles 504 timeout error", async () => {
    const mockFetch = vi.fn().mockRejectedValue(
      Object.assign(new Error("The operation was aborted due to timeout"), {
        name: "TimeoutError",
      })
    );

    const client = new F13EspressoClient({
      apiKey: "test-key",
      timeoutMs: 100,
      fetchImpl: mockFetch,
    });

    await expect(
      client.generate({
        prompt: "a red bicycle",
        labels: false,
        language: "en",
        photo: false,
      })
    ).rejects.toMatchObject({
      status: 504,
      code: "timeout",
    });
  });
});

describe("POST /api/generate route handler", () => {
  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost:3000/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_json");
  });

  it("returns 401 when ESPRESSO_API_KEY is missing", async () => {
    const prev = process.env.ESPRESSO_API_KEY;
    delete process.env.ESPRESSO_API_KEY;
    try {
      const req = new Request("http://localhost:3000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "a red bicycle" }),
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.code).toBe("missing_api_key");
    } finally {
      if (prev !== undefined) process.env.ESPRESSO_API_KEY = prev;
    }
  });
});
