import { describe, expect, it, vi } from "vitest";
import { GeminiPromptEnhancerClient } from "@/lib/gemini/client";
import { BUILT_IN_STYLE_PROFILES } from "@/lib/styles/profiles";
import { enhancePromptRequestSchema } from "@/lib/validation/enhance";
import { POST } from "@/app/api/enhance-prompt/route";

describe("enhancePromptRequestSchema", () => {
  it("validates rawPrompt and optional styleProfile", () => {
    const isometric = BUILT_IN_STYLE_PROFILES.find((p) => p.id === "isometric")!;
    const res = enhancePromptRequestSchema.safeParse({
      rawPrompt: "a fantasy treasure chest",
      styleProfile: isometric,
    });
    expect(res.success).toBe(true);
  });

  it("rejects empty prompt and invalid model identifiers", () => {
    expect(enhancePromptRequestSchema.safeParse({ rawPrompt: "  " }).success).toBe(
      false
    );
    expect(
      enhancePromptRequestSchema.safeParse({
        rawPrompt: "a red bicycle",
        model: "../bad/model",
      }).success
    ).toBe(false);
  });
});

describe("GeminiPromptEnhancerClient", () => {
  it("throws missing_gemini_api_key when key is missing", async () => {
    const client = new GeminiPromptEnhancerClient({ apiKey: "" });
    await expect(
      client.enhance({ rawPrompt: "a fantasy treasure chest" })
    ).rejects.toMatchObject({
      status: 401,
      code: "missing_gemini_api_key",
    });
  });

  it("returns structured JSON with enhancedPrompt, visualSpecification, and potentialLimitations", async () => {
    const structured = {
      enhancedPrompt:
        "An isometric 30-degree view of a wooden fantasy treasure chest with brass iron bands, centered on a plain white background, crisp 1.5px dark slate outlines, three-plane flat shading in warm orange, cobalt blue, and slate tones.",
      detectedCategory: "game_asset",
      visualSpecification: {
        subject: "Wooden fantasy treasure chest with brass fittings",
        perspective: "30-degree isometric three-quarter view",
        composition: "Centered isolated game prop with clean margins",
        colorPalette: ["#f97316", "#1e293b", "#3b82f6"],
        outlineStyle: "Consistent crisp 1.5px dark slate outlines",
        shading: "Three-plane directional shading",
        detailLevel: "Medium-high clean geometric detail",
        background: "Plain isolated white background",
      },
      potentialLimitations: [
        "Isometric game props are an experimental F13 Espresso use case.",
        "Exact hex colour codes are not strictly enforced across requests.",
      ],
    };

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(structured) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const isometric = BUILT_IN_STYLE_PROFILES.find((p) => p.id === "isometric")!;
    const client = new GeminiPromptEnhancerClient({
      apiKey: "test-gemini-key",
      defaultModel: "gemini-2.5-flash",
      fetchImpl: mockFetch,
    });

    const result = await client.enhance({
      rawPrompt: "a fantasy treasure chest",
      styleProfile: isometric,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toContain("/models/gemini-2.5-flash:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("test-gemini-key");

    expect(result.enhancedPrompt).toContain("treasure chest");
    expect(result.detectedCategory).toBe("game_asset");
    expect(result.visualSpecification.colorPalette).toEqual([
      "#f97316",
      "#1e293b",
      "#3b82f6",
    ]);
    expect(result.potentialLimitations.length).toBe(2);
    expect(result.model).toBe("gemini-2.5-flash");
  });
});

describe("POST /api/enhance-prompt route handler", () => {
  it("returns 401 when GEMINI_API_KEY is missing", async () => {
    const prev = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = new Request("http://localhost:3000/api/enhance-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawPrompt: "a red bicycle" }),
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.code).toBe("missing_gemini_api_key");
    } finally {
      if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
    }
  });
});
