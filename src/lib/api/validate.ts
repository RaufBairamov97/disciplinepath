import type { ZodType } from "zod";

import { AppError } from "./app-error";

/**
 * Reusable validation helpers. Throwing AppError keeps every failure on the
 * same structured JSON error contract as the rest of the API.
 */
export function validate<T>(schema: ZodType<T>, input: unknown, label = "payload"): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw AppError.validation(`Invalid ${label}`, {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

/** Validator factory for `createServerFn().inputValidator(...)`. */
export function zodValidator<T>(schema: ZodType<T>) {
  return (input: unknown): T => validate(schema, input, "input");
}

/** Parse + validate a JSON request body in an API route handler. */
export async function validateBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw AppError.badRequest("Request body must be valid JSON");
  }
  return validate(schema, raw, "request body");
}

/** Validate query-string parameters from the request URL. */
export function validateQuery<T>(request: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  return validate(schema, params, "query parameters");
}
