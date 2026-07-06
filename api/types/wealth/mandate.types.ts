export interface MandateUrlResponse {
  url: string | null;
}

export interface MandateStatusResponse {
  status: string | null;
  createdAt?: string | null;
  failureReason: string | null;
}
