/**
 * Structured request/application logger.
 *
 * Winston/Morgan are Node-process loggers and do not run in the edge worker
 * runtime this backend is deployed to, so this is a dependency-free,
 * JSON-line logger with the same shape (level, message, meta, timestamp).
 */
export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function minLevel(): LogLevel {
  const configured = (process.env["LOG_LEVEL"] ?? "").toLowerCase();
  if (configured in LEVEL_ORDER) return configured as LogLevel;
  return process.env["NODE_ENV"] === "production" ? "info" : "debug";
}

function emit(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[minLevel()]) return;
  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(meta ?? {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => emit("debug", message, meta),
  info: (message: string, meta?: Record<string, unknown>) => emit("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => emit("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) => emit("error", message, meta),
};

/** Morgan-style access log for one handled request. */
export function logRequest(input: {
  requestId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  error?: unknown;
}) {
  const { requestId, method, path, status, durationMs } = input;
  const level: LogLevel = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
  emit(level, `${method} ${path} ${status} ${durationMs}ms`, {
    requestId,
    method,
    path,
    status,
    durationMs,
    ...(input.error ? { error: serializeError(input.error) } : {}),
  });
}

export function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}
