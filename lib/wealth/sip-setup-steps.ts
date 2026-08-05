/**
 * The progress bar's ladder for SIP setup — one entry per screen the user has
 * to get through, in order.
 *
 * Hard-coded per screen, the ladder drifted: nothing ever showed step 2, and
 * both details screens showed step 4, so filling in a whole page of fields
 * moved the bar not at all. A shared ladder makes that impossible to reintroduce
 * — inserting a step here is the only way to change what any screen reports.
 */
export const SIP_SETUP_TOTAL_STEPS = 7;

export const SIP_SETUP_STEP = {
  /** Choose the fund and the instalment amount. */
  amount: 1,
  /** Link the bank account instalments are debited from. */
  bankAccount: 2,
  /** Authorise the AutoPay mandate with that bank. */
  mandate: 3,
  /** Compliance answers SEBI requires (marital status, income, …). */
  complianceDetails: 4,
  /** Personal identity fields the KYC provider needs. */
  personalDetails: 5,
  /** Aadhaar KYC — DigiLocker, and the signature capture it can ask for. */
  identityKyc: 6,
  /** Final consent before the order is placed. */
  consent: 7,
} as const;
