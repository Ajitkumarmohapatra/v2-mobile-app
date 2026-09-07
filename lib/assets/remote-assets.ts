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
  BankGeneric = 'images/common/bank-generic.webp',
  BlinkCoin = 'images/common/blink-coin.png',
  BorrowBanner = 'images/banner/borrow-page-bg-banner.png',
  Digilocker = 'images/common/digilocker.png',
  DigilockerSteps = 'images/common/digilocker-steps.webp',
  FundManagerAvatar = 'images/common/fund-manager-avatar.png',
  HoldingFd = 'images/common/holding-fd.png',
  HoldingGold = 'images/common/holding-gold.png',
  HoldingStocks = 'images/common/holding-stocks.png',
  InvestmentSuccessBadge = 'images/common/investment-success-badge.png',
  PanNotFound = 'images/common/pan-not-found.webp',
  Puppy = 'images/common/puppy.png',
  UpiBhim = 'images/common/upi-bhim.png',
  UpiGooglePay = 'images/common/upi-google-pay.png',
  UpiLogo = 'images/common/upi-logo.png',
  UpiPaytm = 'images/common/upi-paytm.png',
  UpiPhonePe = 'images/common/upi-phonepe.png',
  WealthCube = 'images/common/wealth-cube.png',
}

/** Absolute URL for any manifest path. */
export function remoteAssetUrl(path: string): string {
  return `${REMOTE_ASSET_BASE}/${path.replace(/^\/+/, '')}`;
}

export function remoteImageSource(image: RemoteImage): { uri: string } {
  return { uri: remoteAssetUrl(image) };
}
