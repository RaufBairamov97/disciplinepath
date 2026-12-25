import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  lang: z.enum(["FR", "ES"]),
  texts: z.array(z.string().max(600)).min(1).max(80),
});

const NAMES = { FR: "French", ES: "Spanish" } as const;

export const translateTexts = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { ok: false as const, map: {} as Record<string, string> };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const lovable = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const result = streamText({
        model: lovable.responses("openai/gpt-6-astra"),
        system: `You translate UI text of a fitness coaching app ("DP") into ${NAMES[data.lang]}.
Return ONLY a JSON array of strings, same length and order as the input. Keep numbers, units, emoji, punctuation, brand names (DP, Stripe, Google, Apple) and placeholders unchanged. Short, natural UI wording.`,
        prompt: JSON.stringify(data.texts),
        maxRetries: 0,
        providerOptions: {
          openai: {
            forceReasoning: true,
            reasoningEffort: "low",
            store: false,
            include: ["reasoning.encrypted_content"],
          },
        },
      });
      const text = await result.text;
      const json = text.slice(text.indexOf("["), text.lastIndexOf("]") + 1);
      const arr = JSON.parse(json) as unknown[];
      const map: Record<string, string> = {};
      data.texts.forEach((src, i) => {
        const v = arr[i];
        if (typeof v === "string" && v.trim()) map[src] = v;
      });
      return { ok: true as const, map };
    } catch (e) {
      console.error("translate failed", e);
      return { ok: false as const, map: {} as Record<string, string> };
    }
  });
