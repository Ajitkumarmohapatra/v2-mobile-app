export type AnalyticsParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export type CleanParams = Record<string, string | number | boolean>;

export interface AnalyticsProvider {
  readonly name: string;
  init(): Promise<void> | void;
  track(event: string, params: CleanParams): void;
  screen(name: string, params: CleanParams): void;
  identify(userId: string, traits?: CleanParams): void;
  reset(): void;
}
