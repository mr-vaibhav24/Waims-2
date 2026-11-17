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

export function toSafeErrorResponse(err: unknown): { status: number; body: SafeErrorPayload } {
  if (err instanceof AppError && err.isOperational) {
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
