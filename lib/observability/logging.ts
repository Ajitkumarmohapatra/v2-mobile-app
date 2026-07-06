/**
 * Tiny logging facade. Routes through console today; swap the sinks here to add
 * a remote logger without touching call sites.
 */

type LogArgs = unknown[];

export function logDebug(message: string, ...args: LogArgs): void {
  if (__DEV__) console.log(`[debug] ${message}`, ...args);
}

export function logInfo(message: string, ...args: LogArgs): void {
  console.log(`[info] ${message}`, ...args);
}

export function logWarn(message: string, ...args: LogArgs): void {
  console.warn(`[warn] ${message}`, ...args);
}

export function logError(message: string, error?: unknown): void {
  console.error(`[error] ${message}`, error);
}
