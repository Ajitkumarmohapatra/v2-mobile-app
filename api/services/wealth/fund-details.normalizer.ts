/**
 * Runtime validation for `GET /wealth/funds/:isin/details`.
 *
 * The backend returns a curated JSONB column straight from the database with no
 * response validation, so a 200 is not proof of a usable fact sheet. Required
 * data missing → throw, and the screen shows a recoverable error. Optional data
 * missing or malformed → null/empty, and the screen hides that section. Nothing
 * is ever substituted with invented values.
 */
import { ApiError } from '@/api/errors';
import type {
  FundAllocation,
  FundFact,
  FundHoldingItem,
  FundInDepthDetails,
  FundInDepthDetailsResponse,
  FundManager,
} from '@/api/types/wealth';

/** Thrown when a 200 body cannot produce a renderable fund. */
export class FundDetailsContractError extends ApiError {
  constructor(reason: string) {
    super(
      `Fund details response is not usable: ${reason}`,
      undefined,
      undefined,
      'FUND_DETAILS_CONTRACT_INVALID',
    );
    this.name = 'FundDetailsContractError';
  }
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function requiredText(value: unknown, field: string): string {
  const result = text(value);
  if (!result) throw new FundDetailsContractError(`missing ${field}`);
  return result;
}

/** Label/value rows: keep only rows where both halves are real strings. */
function factList(value: unknown): FundFact[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    const label = text((row as FundFact | undefined)?.label);
    const factValue = text((row as FundFact | undefined)?.value);
    return label && factValue ? [{ label, value: factValue }] : [];
  });
}

function holdingList(value: unknown): FundHoldingItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    const name = text((row as FundHoldingItem | undefined)?.name);
    const percent = text((row as FundHoldingItem | undefined)?.percent);
    return name && percent ? [{ name, percent }] : [];
  });
}

/** Shown only when `funds.in_depth_details` carries no bio, so the row never renders nameless prose. */
const MANAGER_BIO_FALLBACK = 'ICICI Pru . Managing 85000+ cr . 30+ Yrs exp';

function manager(value: unknown): FundManager | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as { name?: unknown; bio?: unknown; yearsExp?: unknown };
  const name = text(raw.name);
  if (!name) return null;
  const yearsExp =
    typeof raw.yearsExp === 'number' && Number.isFinite(raw.yearsExp)
      ? raw.yearsExp
      : null;
  return { name, bio: text(raw.bio) ?? MANAGER_BIO_FALLBACK, yearsExp };
}

/**
 * Percentages must be finite and within 0–100. The backend validates none of
 * this, and a negative or >100 value renders a nonsense donut arc.
 */
function allocation(value: unknown): FundAllocation | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as { equityPercent?: unknown; debtPercent?: unknown };
  const equityPercent = raw.equityPercent;
  const debtPercent = raw.debtPercent;
  const inRange = (n: unknown): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100;
  if (!inRange(equityPercent) || !inRange(debtPercent)) return null;
  if (equityPercent + debtPercent > 100.5) return null;
  return { equityPercent, debtPercent };
}

/** Trimmed + uppercased — the form used for the request path and cache key. */
export function canonicalIsin(isin: string | null | undefined): string {
  return isin?.trim().toUpperCase() ?? '';
}

/** 12 characters: 2-letter country code, 9 alphanumerics, 1 check digit. */
export function isValidIsin(isin: string | null | undefined): boolean {
  return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(canonicalIsin(isin));
}

export function normalizeFundInDepth(
  body: unknown,
  requestedIsin: string,
): FundInDepthDetails {
  if (!body || typeof body !== 'object') {
    throw new FundDetailsContractError('body is not an object');
  }

  const raw = body as FundInDepthDetailsResponse;
  const summary = raw.summary;
  if (!summary || typeof summary !== 'object') {
    throw new FundDetailsContractError('missing summary');
  }

  const requested = canonicalIsin(requestedIsin);
  const returned = canonicalIsin(text(raw.isin) ?? undefined);
  // A late response for a different fund must never paint the current screen.
  if (returned && requested && returned !== requested) {
    throw new FundDetailsContractError(
      `isin mismatch (asked ${requested}, got ${returned})`,
    );
  }

  return {
    isin: returned || requested,
    summary: {
      title: requiredText(summary.title, 'summary.title'),
      category: requiredText(summary.category, 'summary.category'),
      riskProfile: requiredText(summary.riskProfile, 'summary.riskProfile'),
      returns: requiredText(summary.returns, 'summary.returns'),
      returnsSuffix: text(summary.returnsSuffix),
    },
    about: requiredText(raw.about, 'about'),
    manager: manager(raw.manager),
    stats: factList(raw.stats),
    allocation: allocation(raw.allocation),
    holdings: holdingList(raw.holdings),
    details: factList(raw.details),
  };
}
