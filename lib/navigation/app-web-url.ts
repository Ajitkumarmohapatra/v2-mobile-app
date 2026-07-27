const APP_WEB_URL = /^https:\/\/(?:www\.)?blinkmoney\.in(?=[/?#]|$)/i;

const HIDE_CTA_PARAM = 'hideDownloadCta';
const HIDE_CTA_QUERY = `${HIDE_CTA_PARAM}=true`;

export function isAppWebUrl(url: string): boolean {
  return APP_WEB_URL.test(url.trim());
}

function hasHideDownloadCta(query: string): boolean {
  return query
    .split('&')
    .some(
      (pair) =>
        pair.split('=')[0]?.toLowerCase() === HIDE_CTA_PARAM.toLowerCase(),
    );
}

export function withHideDownloadCta(url: string): string {
  const trimmed = url.trim();
  if (!isAppWebUrl(trimmed)) return url;

  const hashAt = trimmed.indexOf('#');
  const hash = hashAt === -1 ? '' : trimmed.slice(hashAt);
  const base = hashAt === -1 ? trimmed : trimmed.slice(0, hashAt);

  const queryAt = base.indexOf('?');
  const query = queryAt === -1 ? '' : base.slice(queryAt + 1);
  if (query && hasHideDownloadCta(query)) return url;

  const separator = queryAt === -1 ? '?' : query ? '&' : '';
  return `${base}${separator}${HIDE_CTA_QUERY}${hash}`;
}
