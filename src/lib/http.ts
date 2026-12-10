import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "HttpError";
  }
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
} as const;

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

export function created<T>(data: T) {
  return NextResponse.json(data, { status: 201, headers: NO_STORE_HEADERS });
}

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { error: message, code: "BAD_REQUEST", details },
    { status: 400 }
  );
}

export function notFound(message: string) {
  return NextResponse.json(
    { error: message, code: "NOT_FOUND" },
    { status: 404 }
  );
}

export function conflict(message: string, details?: unknown) {
  return NextResponse.json(
    { error: message, code: "CONFLICT", details },
    { status: 409 }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code ?? "HTTP_ERROR",
        details: error.details,
      },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message ?? "Validation failed",
        code: "VALIDATION_ERROR",
        details: error.flatten(),
      },
      { status: 400 }
    );
  }

  // Handle Postgres unique violation (23505) or foreign key violation (23503)
  if (typeof error === "object" && error !== null && "code" in error) {
    const pgError = error as { code?: string; detail?: string; message?: string };
    if (pgError.code === "23505") {
      return conflict("A record with this unique value already exists.", pgError.detail);
    }
    if (pgError.code === "23503") {
      return badRequest("Referenced profile or schedule record does not exist.", pgError.detail);
    }
    if (pgError.code === "22P02") {
      return badRequest("Invalid UUID or input syntax.", pgError.message);
    }
  }

  const message =
    error instanceof Error ? error.message : "An unexpected server error occurred";
  console.error("[FitSync API Error]", error);
  return NextResponse.json(
    { error: message, code: "INTERNAL_SERVER_ERROR" },
    { status: 500 }
  );
}
