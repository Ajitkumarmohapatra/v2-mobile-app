// Re-export all helpers
export * from './currency';
export * from './date';
export * from './ifsc';
export * from './pan';
export * from './phone';

export interface InputProcessor {
  sanitize: (value: string, options?: Record<string, unknown>) => string;
  format: (value: string) => string;
  parse: (value: string) => string;
  validate?: (value: string) => string | null;
}
