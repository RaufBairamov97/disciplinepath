import { z } from "zod";

/**
 * All values in DP are rendered as React text nodes (never dangerouslySetInnerHTML),
 * so React escapes them. These helpers add defence in depth: strip control characters
 * and zero-width/bidi-override characters, collapse runaway whitespace and cap length
 * so stored strings cannot be used for spoofing or storage abuse.
 */
const CONTROL_AND_INVISIBLE =
  // Matching control characters is the point here.
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return value
    .replace(CONTROL_AND_INVISIBLE, "")
    .replace(/[ \t]{3,}/g, "  ")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeLine(value: unknown, maxLength = 120): string {
  return sanitizeText(typeof value === "string" ? value.replace(/[\r\n]+/g, " ") : "", maxLength);
}

export function clampNumber(value: unknown, min: number, max: number, fallback = min): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Only allow small, self-contained raster data URLs — never remote or svg/script-bearing URLs. */
const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_IMAGE_DATA_URL_CHARS = 4_000_000; // ~3MB decoded

export function isSafeImageDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= MAX_IMAGE_DATA_URL_CHARS &&
    SAFE_IMAGE_DATA_URL.test(value)
  );
}

export function sanitizeImageList(values: unknown, max = 3): string[] {
  if (!Array.isArray(values)) return [];
  return values.filter(isSafeImageDataUrl).slice(0, max);
}

const SIGNATURE_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export function isSafeSignature(value: unknown): value is string {
  return typeof value === "string" && value.length <= 1_500_000 && SIGNATURE_DATA_URL.test(value);
}

export const nameSchema = z
  .string()
  .transform((v) => sanitizeLine(v, 80))
  .refine((v) => v.length >= 2, { message: "Enter your full name (min 2 characters)." })
  .refine((v) => /^[\p{L}\p{M}][\p{L}\p{M}'\- .]*$/u.test(v), {
    message: "Names can only contain letters, spaces, apostrophes and hyphens.",
  });

export const emailSchema = z
  .string()
  .transform((v) => sanitizeLine(v, 254).toLowerCase())
  .pipe(z.string().email({ message: "Enter a valid email address." }));

export const passwordSchema = z
  .string()
  .min(8, { message: "Password must be at least 8 characters." })
  .max(128, { message: "Password must be under 128 characters." });

export const promoSchema = z
  .string()
  .transform((v) =>
    sanitizeLine(v, 24)
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, ""),
  )
  .refine((v) => v.length >= 3, { message: "Promo codes are at least 3 characters." });

export const amountSchema = z
  .number()
  .finite()
  .min(0, { message: "Amount cannot be negative." })
  .max(10_000, { message: "Enter an amount under $10,000." });

export const onboardingInputSchema = z.object({
  goal: z.string().transform((v) => sanitizeLine(v, 40)),
  sport: z.string().transform((v) => sanitizeLine(v, 60)),
  age: z.number().int().min(13, { message: "DP is for ages 13 and over." }).max(100),
  weight: z.number().min(30, { message: "Enter a weight in kg." }).max(400),
  height: z.number().min(100, { message: "Enter a height in cm." }).max(250),
  activityLevel: z.string().transform((v) => sanitizeLine(v, 30)),
  sleepHours: z.number().min(3).max(12),
  bodyType: z.string().transform((v) => sanitizeLine(v, 30)),
  injuries: z.string().transform((v) => sanitizeText(v, 1000)),
  jointIssues: z.array(z.string().transform((v) => sanitizeLine(v, 30))).max(12),
  fractures: z.string().transform((v) => sanitizeText(v, 1000)),
  asthma: z.string().transform((v) => sanitizeText(v, 1000)),
  medication: z.string().transform((v) => sanitizeText(v, 1000)),
  otherConditions: z.string().transform((v) => sanitizeText(v, 1000)),
});

export const checkInInputSchema = z.object({
  weight: z.number().min(30, { message: "Enter a weight between 30 and 400 kg." }).max(400),
  energy: z.number().int().min(1).max(10),
  hunger: z.number().int().min(1).max(10),
  recovery: z.number().int().min(1).max(10),
  notes: z.string().transform((v) => sanitizeText(v, 1000)),
  photos: z.array(z.string()).transform((v) => sanitizeImageList(v, 3)),
});

export const messageSchema = z
  .string()
  .transform((v) => sanitizeText(v, 2000))
  .refine((v) => v.length > 0, { message: "Write a message first." });

export const foodInputSchema = z.object({
  name: z
    .string()
    .transform((v) => sanitizeLine(v, 80))
    .refine((v) => v.length > 0, { message: "Name the food first." }),
  meal: z.string().transform((v) => sanitizeLine(v, 24)),
  kcal: z.number().min(0).max(10_000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(1000),
  fat: z.number().min(0).max(1000),
});

/** Turn a ZodError into one short, user-friendly line. */
export function firstIssue(
  error: unknown,
  fallback = "Please check the values you entered.",
): string {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? fallback;
  return fallback;
}
