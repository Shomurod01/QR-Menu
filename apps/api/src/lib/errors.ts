/**
 * Domain errors carry an HTTP status and a stable machine-readable code that the
 * web client maps to a translated message.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message?: string,
    public readonly details?: unknown,
  ) {
    super(message ?? code);
    this.name = 'AppError';
  }
}

export const badRequest = (code: string, message?: string, details?: unknown) =>
  new AppError(400, code, message, details);
export const unauthorized = (code = 'UNAUTHORIZED') => new AppError(401, code);
export const forbidden = (code = 'FORBIDDEN') => new AppError(403, code);
export const notFound = (code = 'NOT_FOUND') => new AppError(404, code);
export const conflict = (code: string, message?: string, details?: unknown) =>
  new AppError(409, code, message, details);
export const tooManyRequests = (code: string, message?: string, details?: unknown) =>
  new AppError(429, code, message, details);
