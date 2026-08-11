import { parseRetryAfter, RateLimitError } from '@/api/errors';
import { createRequestScheduler, routeKeyFor } from '@/api/request-scheduler';
import { useQuery } from '@tanstack/react-query';

const MANIFEST_URL = 'https://assets.blinkmoney.in/mobile-app/manifest.json';
const MANIFEST_ROUTE_KEY = routeKeyFor('GET', MANIFEST_URL);
/** CloudFront is a separate origin and must never consume the core API pool. */
const cdnRequestScheduler = createRequestScheduler();

/**
 * One record per CDN asset, modelled on source/asset-manifest.json.
 * Regenerate with scripts/generate-cdn-manifest.py.
 */
export interface CdnAsset {
  path: string;
  url: string;
  contentType: string;
  bytes: number;
  sha256: string;
  kind: 'video' | 'image';
  /** Video-only fields. */
  key?: string;
  durationSeconds?: number;
  segmentDuration?: number;
  width?: number;
  height?: number;
  thumbnailPath?: string;
}

export interface CdnManifest {
  version: number;
  generatedAt: string;
  baseUrl: string;
  assets: CdnAsset[];
}

/** Video keys assigned in scripts/generate-cdn-manifest.py. */
export type VideoKey = 'onboarding' | 'first_sip';

/** The scheduler owns 429 replay; React Query may retry one other CDN error. */
export function shouldRetryVideoManifest(
  failureCount: number,
  error: unknown,
): boolean {
  return !(error instanceof RateLimitError) && failureCount < 1;
}

export function fetchVideoManifest(signal?: AbortSignal): Promise<CdnManifest> {
  return cdnRequestScheduler.schedule(
    async () => {
      // Unique query param busts any browser-cached copy whose headers predate
      // the CORS config. CloudFront ignores it in its own cache key.
      const res = await fetch(`${MANIFEST_URL}?t=${Date.now()}`, {
        cache: 'no-store',
        signal,
      });
      if (res.status === 429) {
        const now = Date.now();
        const parsed = parseRetryAfter(res.headers.get('retry-after'), now);
        throw new RateLimitError(parsed?.retryAfter ?? 60, parsed !== null, {
          retryAt: parsed?.retryAt ?? now + 60_000,
          routeKey: MANIFEST_ROUTE_KEY,
          source: parsed?.source ?? 'fallback',
        });
      }
      if (!res.ok) {
        throw new Error(`manifest fetch failed: ${res.status}`);
      }
      return (await res.json()) as CdnManifest;
    },
    {
      method: 'GET',
      routeKey: MANIFEST_ROUTE_KEY,
      signal,
      rateLimitReplay: 'safe',
    },
  );
}

export function findVideo(
  manifest: CdnManifest | undefined,
  key: VideoKey,
): CdnAsset | undefined {
  return manifest?.assets.find((a) => a.kind === 'video' && a.key === key);
}

/**
 * Absolute URL for an asset-relative path (e.g. a video's thumbnailPath).
 *
 * Appends a `?v=` cache-bust derived from the manifest so on-device image
 * caches re-fetch when an asset is swapped under the same path. We prefer the
 * matching asset's sha256 (changes with bytes); fall back to `generatedAt`.
 * CloudFront ignores the query string in its cache key, so the edge stays warm.
 */
export function cdnAssetUrl(
  manifest: CdnManifest | undefined,
  path: string | undefined,
): string | undefined {
  if (!manifest || !path) return undefined;
  const asset = manifest.assets.find((a) => a.path === path);
  const version = asset?.sha256 ?? manifest.generatedAt;
  const base = `${manifest.baseUrl}/${path}`;
  return version ? `${base}?v=${encodeURIComponent(version)}` : base;
}

/**
 * Fetches the S3/CloudFront asset manifest. Lets us swap or version story
 * videos (and their segment durations) without an app release.
 */
export function useVideoManifest() {
  return useQuery({
    queryKey: ['video-manifest'],
    queryFn: ({ signal }) => fetchVideoManifest(signal),
    staleTime: 5 * 60 * 1000,
    retry: shouldRetryVideoManifest,
  });
}
