import type { MandateLink } from '@/lib/wealth/mandate-url';

export interface MandateUrlResponse {
  /**
   * The authorization link, already normalized and classified — see
   * `normalizeMandateLink`. Null means the response genuinely carried nothing
   * openable, which is the only case a caller may report as a missing link.
   */
  link: MandateLink | null;
  /**
   * The link exactly as the wire body carried it, kept only for observability
   * when {@link link} is null. Never rendered.
   */
  rawUrl: string | null;
}

export interface MandateStatusResponse {
  status: string | null;
  createdAt?: string | null;
  failureReason: string | null;
}
