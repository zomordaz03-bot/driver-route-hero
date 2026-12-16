export class AppError extends Error {
  constructor(
    message: string,
    readonly code: "network" | "auth" | "validation" | "unknown" = "unknown",
  ) {
    super(message);
    this.name = "AppError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Generic retry with exponential backoff, used by every repository call. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  { retries = 2, baseDelay = 400 }: { retries?: number; baseDelay?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (error instanceof AppError && error.code !== "network") throw error;
      if (attempt < retries) await sleep(baseDelay * 2 ** attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new AppError(UNKNOWN_ERROR);
}

export const UNKNOWN_ERROR = "حصلت مشكلة، حاول تاني";

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) return new AppError(error.message);
  return new AppError(UNKNOWN_ERROR);
}
