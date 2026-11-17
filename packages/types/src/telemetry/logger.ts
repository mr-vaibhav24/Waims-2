export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface StructuredLog {
  level: LogLevel;
  message: string;
  requestId?: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

export class StructuredLogger {
  private serviceName: string;

  constructor(serviceName: string = 'waims') {
    this.serviceName = serviceName;
  }

  public log(level: LogLevel, message: string, context?: Record<string, unknown>, requestId?: string): StructuredLog {
    const entry: StructuredLog = {
      level,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      context: {
        service: this.serviceName,
        ...context
      }
    };
    return entry;
  }

  public info(message: string, context?: Record<string, unknown>, requestId?: string): StructuredLog {
    return this.log('info', message, context, requestId);
  }

  public warn(message: string, context?: Record<string, unknown>, requestId?: string): StructuredLog {
    return this.log('warn', message, context, requestId);
  }

  public error(message: string, context?: Record<string, unknown>, requestId?: string): StructuredLog {
    return this.log('error', message, context, requestId);
  }
}
