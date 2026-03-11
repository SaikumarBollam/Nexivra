import { NextResponse } from "next/server";
import { logger } from "@/lib/observability/logger";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly headers?: Record<string, string>;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    options?: { details?: unknown; headers?: Record<string, string>; cause?: unknown }
  ) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = options?.details;
    this.headers = options?.headers;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request input.", details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", { details });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Request conflicts with current resource state.") {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfterSeconds: number, message = "Too many requests. Please try again later.") {
    super(message, 429, "RATE_LIMITED", {
      headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    });
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Required service is currently unavailable.", code = "SERVICE_UNAVAILABLE") {
    super(message, 503, code);
  }
}

export function getRequestId(req?: Request): string {
  const fromHeader = req?.headers.get("x-request-id");
  if (fromHeader && fromHeader.length <= 128) {
    return fromHeader;
  }
  return crypto.randomUUID();
}

export function handleApiError(error: unknown, requestId?: string): NextResponse {
  const id = requestId || crypto.randomUUID();

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      logger.error(error.message, {
        requestId: id,
        code: error.code,
        statusCode: error.statusCode,
        error: error.cause ?? error,
      });
    } else {
      logger.warn(error.message, {
        requestId: id,
        code: error.code,
        statusCode: error.statusCode,
      });
    }

    const body: {
      error: { code: string; message: string; requestId: string; details?: unknown };
    } = {
      error: {
        code: error.code,
        message: error.message,
        requestId: id,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    };

    return NextResponse.json(body, {
      status: error.statusCode,
      headers: {
        "x-request-id": id,
        ...(error.headers ?? {}),
      },
    });
  }

  logger.error("Unhandled API error", {
    requestId: id,
    error,
  });

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again later.",
        requestId: id,
      },
    },
    {
      status: 500,
      headers: {
        "x-request-id": id,
      },
    }
  );
}
