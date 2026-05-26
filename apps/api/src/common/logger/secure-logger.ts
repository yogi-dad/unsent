import { LoggerService } from '@nestjs/common';

export class SecureLogger implements LoggerService {
  log(message: string, context?: string): void {
    console.log(`[${context ?? 'App'}] ${this.sanitize(message)}`);
  }

  error(message: string, trace?: string, context?: string): void {
    console.error(`[${context ?? 'App'}] ${this.sanitize(message)}`);
    if (trace) console.error(trace);
  }

  warn(message: string, context?: string): void {
    console.warn(`[${context ?? 'App'}] ${this.sanitize(message)}`);
  }

  debug(message: string, context?: string): void {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[${context ?? 'App'}] ${this.sanitize(message)}`);
    }
  }

  verbose(message: string, context?: string): void {
    // intentionally suppressed — prevents request body logging
  }

  private sanitize(msg: string): string {
    return msg.length > 100 ? `${msg.substring(0, 100)}[TRUNCATED]` : msg;
  }
}
