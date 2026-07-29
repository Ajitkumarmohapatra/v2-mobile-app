/**
 * Remote asset resolution.
 *
 * Every hosted image the app renders lives on the CDN described by
 * `https://assets.blinkmoney.in/mobile-app/manifest.json`. Paths are declared
 * here as enums so a URL is never hand-typed at a call site, and so a renamed
 * asset breaks at compile time rather than as a blank image on a user's screen.
 *
 * The two families that resolve from backend data rather than a fixed path get
 * their own mappers: `./amc-logos` for fund houses, `./bank-logos` for banks.
 */

export const REMOTE_ASSET_BASE = 'https://assets.blinkmoney.in/mobile-app';

/** Non-AMC manifest images, keyed by their manifest path. */
export enum RemoteImage {
  Digilocker = 'images/common/digilocker.png',
  WealthCube = 'images/common/wealth-cube.png',
  BorrowBanner = 'images/banner/borrow-page-bg-banner.png',
}

/** Absolute URL for any manifest path. */
export function remoteAssetUrl(path: string): string {
  return `${REMOTE_ASSET_BASE}/${path.replace(/^\/+/, '')}`;
}

export function remoteImageSource(image: RemoteImage): { uri: string } {
  return { uri: remoteAssetUrl(image) };
}
