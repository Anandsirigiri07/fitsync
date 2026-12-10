import type { ApiErrorResponse } from "@/types/fitsync";

export class FitSyncApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "FitSyncApiError";
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
    cache: options.cache ?? "no-store",
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text };
    }
  }

  if (!response.ok) {
    const errPayload = (parsed ?? {}) as Partial<ApiErrorResponse>;
    throw new FitSyncApiError(
      response.status,
      errPayload.error || `Request failed with status ${response.status}`,
      errPayload.code,
      errPayload.details
    );
  }

  return parsed as T;
}
