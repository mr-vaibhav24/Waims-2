export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', isOperational = true) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface SafeErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

/**
 * Recognise an AppError by its fields, not `instanceof`: Next.js can load this package twice, and an
 * error thrown by one copy fails `instanceof` against the other (every 404 then became a 500).
 */
function isOperationalAppError(err: unknown): err is AppError {
  if (err instanceof AppError) return err.isOperational;
  const e = err as Partial<AppError> | null;
  return !!e && typeof e === 'object' && e.name === 'AppError' && e.isOperational === true
    && typeof e.statusCode === 'number' && e.statusCode >= 400 && e.statusCode < 600 && typeof e.code === 'string';
}

export function toSafeErrorResponse(err: unknown): { status: number; body: SafeErrorPayload } {
  if (isOperationalAppError(err)) {
    return {
      status: err.statusCode,
      body: {
        success: false,
        error: {
          code: err.code,
          message: err.message
        }
      }
    };
  }

  // Fail-closed generic error to prevent information leakage (OWASP A05 / A09)
  return {
    status: 500,
    body: {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal error occurred. Please contact support.'
      }
    }
  };
}
