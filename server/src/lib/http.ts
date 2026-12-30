import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodSchema } from "zod";

export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function asyncRoute(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response, next).catch(next);
  };
}

export function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
    );
  }
  return parsed.data;
}

export function requireAuthUser(request: Request) {
  if (!request.auth) {
    throw new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  }
  return request.auth;
}

export function pathParam(request: Request, key: string) {
  const value = request.params[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new HttpError(400, "INVALID_ID", "The requested ID is not valid.");
  }
  return value;
}

export function sendError(error: unknown, _request: Request, response: Response, _next: NextFunction) {
  void _next;
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }
  if (error instanceof Error && error.name === "ValidationError") {
    response.status(400).json({
      error: { code: "VALIDATION_ERROR", message: error.message },
    });
    return;
  }
  if (error instanceof Error && "code" in error && error.code === 11000) {
    response.status(409).json({
      error: { code: "DUPLICATE_RESOURCE", message: "That resource already exists." },
    });
    return;
  }

  console.error("Unhandled API error", error);
  response.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." },
  });
}
