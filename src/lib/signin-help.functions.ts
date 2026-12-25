import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  problem: z.string().trim().min(10).max(1500),
  kind: z.enum(["signin", "email"]),
});

const SYSTEM = `You are the support assistant for DP, a fitness coaching web app.
Help users fix sign-in and email-delivery problems. Facts about the app:
- Sign-in: email + password, Google, or Apple on the main sign-in page; coaches use the separate coach portal.
- "Forgot password?" is under the Log in form and on the coach portal; it emails a reset link that opens a "New password" page.
- New accounts may need to confirm their email before password sign-in works.
- Emails currently come from a generic default sender, so they often land in Spam/Promotions and can take a few minutes.
- Requesting many emails quickly can temporarily block sending; wait ~5 minutes between attempts.
- Reset links must be opened in the same browser and expire after a while; request a fresh one if it fails.
Reply with 3-6 short numbered steps in plain, friendly language, most likely fix first. No jargon.
Never ask for or repeat passwords. If nothing works, suggest contacting their coach or support. Keep under 180 words.`;

export const getSignInHelp = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { ok: false as const, error: "The help assistant isn't configured yet." };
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
        system: SYSTEM,
        prompt: `Problem type: ${data.kind === "signin" ? "Signing in" : "Not receiving emails"}\nUser description: ${data.problem}`,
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
      const text = (await result.text).trim();
      if (!text)
        return {
          ok: false as const,
          error: "The assistant couldn't answer that. Try describing it differently.",
        };
      return { ok: true as const, text };
    } catch (e: unknown) {
      const status = (e as { statusCode?: number })?.statusCode;
      if (status === 429)
        return {
          ok: false as const,
          error: "Too many requests right now. Please wait a minute and try again.",
        };
      if (status === 402)
        return {
          ok: false as const,
          error: "The help assistant is temporarily unavailable (AI credits used up).",
        };
      console.error("signin-help failed", e);
      return {
        ok: false as const,
        error: "The help assistant is unavailable right now. Please try again later.",
      };
    }
  });
