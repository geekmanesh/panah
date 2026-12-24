export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function userMessage(error: unknown, fallback = "Something went wrong."): string {
  if (isApiError(error)) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return fallback;
  }
  return fallback;
}

export async function readApiError(response: Response): Promise<ApiError> {
  const fallback = statusMessage(response.status);
  try {
    const body: unknown = await response.json();
    const parsed = parseErrorBody(body);
    return new ApiError(response.status, parsed.message ?? fallback, parsed.fields);
  } catch {
    return new ApiError(response.status, fallback);
  }
}

function statusMessage(status: number): string {
  if (status === 0) {
    return "Cannot reach the server.";
  }
  if (status === 401) {
    return "Please sign in again.";
  }
  if (status === 403) {
    return "You cannot do that.";
  }
  if (status === 404) {
    return "Not found.";
  }
  if (status === 429) {
    return "Too many requests. Try again shortly.";
  }
  if (status >= 500) {
    return "The server could not complete that request.";
  }
  return "Request failed.";
}

function parseErrorBody(body: unknown): { message: string | null; fields: Record<string, string> } {
  if (!isRecord(body)) {
    return { message: null, fields: {} };
  }
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === "detail") {
      continue;
    }
    const text = firstString(value);
    if (text) {
      fields[key] = text;
    }
  }
  const detail = firstString(body.detail);
  const firstField = Object.values(fields)[0] ?? null;
  return { message: detail ?? firstField, fields };
}

function firstString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  if (Array.isArray(value)) {
    const match = value.find((item) => typeof item === "string" && item.trim());
    return typeof match === "string" ? match : null;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
