/**
 * The distributor identity printed under a transaction record.
 *
 * AMFI requires the distributor's ARN to appear alongside a transaction the
 * user could rely on as a record. It is a fixed registration number rather than
 * account data, so it is stated once here and read by every surface that has to
 * show it — the profile page already carries the long form of the same details.
 */
export const DISTRIBUTOR_ARN = 'ARN-330047';

/** One-line regulatory footer, e.g. `BlinkMoney • AMFI-registered • ARN-330047`. */
export const DISTRIBUTOR_FOOTER_LINE = `BlinkMoney • AMFI-registered • ${DISTRIBUTOR_ARN}`;
