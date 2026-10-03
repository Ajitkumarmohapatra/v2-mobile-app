import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { AnalyticsParams } from '@/analytics/types';
import { FAQPage, type FaqItem } from '@/lib/faq/faq-page';
import { HISTORY_FAQ_ITEMS } from '@/lib/home/faq-content';
import { REWARDS_FAQ_ITEMS } from '@/lib/rewards';
import {
  MANDATE_FAQ_ITEMS,
  MANDATE_REFUND_WINDOW,
  MANDATE_SETUP_CHARGE,
} from '@/lib/wealth/mandate-copy';
import {
  PAYMENT_FAQ_ITEMS,
  PAYMENT_STUCK_FAQ_ITEMS,
} from '@/lib/wealth/payment-screen-model';

type AnalyticsEventName =
  (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

export interface FaqPageConfig {
  /** Drawer heading. */
  title?: string;
  /** One line under the heading. */
  subtitle?: string;
  /**
   * The questions this screen answers. Empty is a valid state — the drawer
   * still opens and still offers Call and WhatsApp, which is the whole point
   * of the control. Fill these in here and the screen picks them up untouched.
   */
  items: readonly FaqItem[];
  /** Tags this screen's support escalation in logs. */
  support: { flow: string; screen: string };
  /** Logged when the drawer opens. Only where the funnel already counts it. */
  event?: AnalyticsEventName;
  eventProps?: AnalyticsParams;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                        */
/* -------------------------------------------------------------------------- */

const SIP_SUBTITLE = 'Everything about your SIP, in plain words';
const ORDER_SUBTITLE = 'Everything about this investment, in plain words';
const WITHDRAW_SUBTITLE =
  'Everything about withdrawing your money, in plain words';
const SIGNUP_SUBTITLE =
  'Everything about setting up your account, in plain words';

/** FAQ copy for the SIP setup and management screens (`4960:21772`). */
export const SIP_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Can I change or stop my SIP anytime?',
    answer:
      "Yes, there's zero lock-in. You can change your instalment amount or cancel the SIP whenever you want, and withdraw what you've already invested. To move between daily and monthly, cancel this SIP and start a fresh one.",
  },
  {
    question: 'What if I miss a day?',
    answer: 'No penalty. Your SIP simply skips that day and resumes the next.',
  },
  {
    question: 'How are the returns calculated?',
    answer:
      'Projections use an approximate 15% p.a.* drawn from historical returns. It is an illustration, not a promise — your actual return will differ with the market and is never guaranteed.',
  },
  {
    question: 'How does borrowing against funds work?',
    answer:
      'Once your holdings reach ₹25,000*, you can borrow up to 50%* of their value at 9.99% p.a.*, with no credit check and without selling your units.',
  },
  {
    question: 'Can I borrow against an old portfolio?',
    answer:
      'Yes, bring holdings you already own elsewhere and get a loan against them instantly. No need to switch apps.',
  },
  {
    question: 'Is my money safe?',
    answer:
      'You invest in SEBI-regulated mutual funds via an AMFI-registered, ISO 27001-certified platform. Your units stay in your name.',
  },
];

/**
 * FAQ copy for a one-time order's details screen.
 *
 * Not a variant of {@link SIP_FAQ_ITEMS} with words swapped: two of those
 * answers are about a schedule ("Can I pause or stop anytime?", "What if I miss
 * a day?") and have no one-time reading at all — a payment taken once cannot be
 * paused and cannot miss a day. They are replaced by the two questions a
 * one-time investor actually asks, about cancelling and about when units land.
 *
 * The last three are shared verbatim with the SIP set. They are about the
 * platform, not the product, so they must not drift apart from it — if one of
 * them changes there, change it here too.
 */
export const ONE_TIME_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Can I take this money out?',
    answer:
      "Yes, there's zero lock-in. Withdraw whenever you want, once your units are allotted.",
  },
  {
    question: 'Can I cancel this order?',
    answer:
      'Not once it is placed with the fund house. You can withdraw the units after they are allotted.',
  },
  {
    question: 'When will I get my units?',
    answer:
      "The fund house allots units at its next cut-off, so they appear a working day or so after your payment. You'll see them on this order.",
  },
  {
    question: 'How are the returns calculated?',
    answer:
      'Projections use an approximate 15% p.a.* drawn from historical returns. It is an illustration, not a promise — your actual return will differ with the market and is never guaranteed.',
  },
  {
    question: 'How does borrowing against funds work?',
    answer:
      'Once your holdings reach ₹25,000*, you can borrow up to 50%* of their value at 9.99% p.a.*, with no credit check and without selling your units.',
  },
  {
    question: 'Is my money safe?',
    answer:
      'You invest in SEBI-regulated mutual funds via an AMFI-registered, ISO 27001-certified platform. Your units stay in your name.',
  },
];

export const WITHDRAW_FAQ_ITEMS = [
  {
    id: 'balance',
    question:
      'Why does my available balance drop before the money reaches my bank?',
    answer:
      'Money committed to an accepted withdrawal may no longer be available to withdraw again while the fund house processes it. Open the withdrawal status to track the sale and payout separately.',
  },
  {
    id: 'sip',
    question: 'Does withdrawing stop my SIP?',
    answer:
      'No. Withdrawing sells the selected units. Your SIP continues unless you cancel it separately. Taking money out reduces the amount invested toward your goal.',
  },
  {
    id: 'cancelled',
    question: 'Can I withdraw from a cancelled SIP?',
    answer:
      'Yes. Cancelling stops future SIP payments. Money already invested remains available to withdraw once its units are redeemable.',
  },
  {
    id: 'payout',
    question: 'When will the money reach my bank?',
    answer:
      'Check the payout dates shown before you confirm. Requests after the market cut-off, on weekends or on market holidays go to the fund house on the next market working day. Fund-house payout and bank credit can happen at different times; track the withdrawal for the latest status.',
  },
  {
    id: 'folios',
    question: 'Can I choose which folios to withdraw from?',
    answer:
      'Yes. Pick one investment, enter your amount and select its folios. The screen shows how much will come from each selected folio. You can withdraw from another investment in a separate request.',
  },
] as const;

/* -------------------------------------------------------------------------- */
/* Per-screen copy, fact-checked against core-server and this app              */
/* -------------------------------------------------------------------------- */

/**
 * Every figure below is one an endpoint does not return, so it is stated here
 * and nowhere else. Three of them are worth naming, because getting them wrong
 * is a claim about somebody's money:
 *
 * - The credit line unlocks at ₹25,000 of holdings and lends up to 50% of them
 *   at 9.99% p.a. (`CREDIT_LINE_UNLOCK_AMOUNT`, and the borrow banner).
 * - Redemption reaches the bank in about 3 working days — the only figure the
 *   app states, on the withdraw-vs-borrow table.
 * - Projections use 15% p.a. (`DEFAULT_INVESTMENT_RETURN_RATE`), which is a
 *   platform-wide illustration and not any one fund's measured return. It is
 *   worded as an approximation everywhere it appears, deliberately.
 *
 * Minimums and exit load are per-fund and arrive on the fact sheet, so no
 * answer here names a rupee minimum or a load percentage.
 */

/** Home → Invest. Carries the questions the old Grow/Borrow chooser answered. */
export const HOME_INVEST_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Can I do both — grow and borrow?',
    answer:
      'Yes. They are not a choice between two products: you keep investing through your SIP, and once your holdings are large enough you can borrow against them without selling anything. Nothing on this screen moves money on its own — you pick your amount and confirm before anything is debited.',
  },
  {
    question: "What's the difference between Grow and Borrow?",
    answer:
      'Grow invests your money into a professionally managed, diversified fund so it builds over time. Borrow lets you take cash against investments you already hold, without selling them, so your money keeps working. Start with Grow if you are here to build wealth — Borrow makes sense once you hold investments, including ones you already own outside BlinkMoney.',
  },
  {
    question:
      'What does "Stocks + FD + Gold" mean — is the FD part guaranteed?',
    answer:
      'It describes how a diversified fund spreads your money across three asset types: equity, debt (worded as "FD" in plain language — it is the fund’s debt allocation, not a bank fixed deposit) and gold. Because the debt sits inside a mutual fund there is no lock-in and no fixed or guaranteed return. The mix is designed to help your investment hold up through market ups and downs, and it is actively managed, so it shifts over time.',
  },
  {
    question: 'The calculator shows ~12% a year — will I actually get that?',
    answer:
      'No. 12% a year is an approximation we use to illustrate how an investment could grow. It is not a typical yearly return and not a promise. Mutual fund investments are subject to market risk, your actual return will differ, and it depends on the market and on how long you stay invested.',
  },
  {
    question: 'How liquid is my money, and what does borrowing really cost?',
    answer:
      'You can withdraw your money at any time — redeeming your mutual fund units takes about 3 working days* to reach your bank. If you need cash sooner, borrowing is usually the better route: once your holdings reach ₹25,000* you can borrow up to 50%* of their value at 9.99% p.a.*, charged only on what you draw and repayable anytime with no lock-in. A partner lender provides the loan, and if your portfolio value falls sharply a margin call may require you to top up or repay.',
  },
  {
    question: 'Is my money locked in if I change my mind?',
    answer:
      'There is no lock-in. You can change your instalment amount or cancel your SIP whenever you want, and withdraw what you have already invested. Withdrawals take about 3 working days* to reach your bank; if you need money faster, that is what the credit line is for.',
  },
];

/** Home → Borrow. The same facts, read from the borrowing side. */
export const HOME_BORROW_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'How does borrowing against my funds work?',
    answer:
      'You pledge mutual fund units you already hold instead of selling them. Your investments stay yours and keep growing while you draw cash against them. A partner lender provides the loan.',
  },
  {
    question: 'How much can I borrow, and what does it cost?',
    answer:
      'Once your holdings reach ₹25,000* you can borrow up to 50%* of their value at 9.99% p.a.* Interest is charged only on what you actually draw, there are no EMIs, and you can repay anytime with no lock-in.',
  },
  {
    question: 'Can I borrow against a portfolio I hold elsewhere?',
    answer:
      'Yes. Investments you already own outside BlinkMoney can be brought in and borrowed against — you do not have to move them or switch apps. Borrow is the right choice when you already hold investments; Grow is where you start if you do not.',
  },
  {
    question: 'What happens if the market falls while I have a loan?',
    answer:
      'Your loan is secured against your holdings, so if your portfolio value falls sharply the lender may raise a margin call — you would need to top up the collateral or repay part of the loan to bring it back in line.',
  },
  {
    question: 'Why borrow instead of just withdrawing?',
    answer:
      'Withdrawing breaks your investment: you stop earning on the amount you take out, an exit load may apply and it can create a capital gains event. Borrowing leaves the investment intact and is not a taxable event. Withdrawing is still available and takes about 3 working days* to reach your bank.',
  },
];

/** The amount / frequency screen (`FAQPage.SIP_CREATE`). */
export const SIP_AMOUNT_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "What's the minimum I can start with?",
    answer:
      'The minimum is set by the fund itself, not by us, so it is shown on this screen for whichever fund and frequency you pick — the amount box will tell you if you go under it. The suggested amounts above the box are deliberately small so you can begin without any real financial planning.',
  },
  {
    question: 'Should I pick Daily, Monthly or One-time?',
    answer:
      'Pick whatever matches how your income arrives. Daily suits steady cash flow, Monthly works well if you are salaried, and One-time is a single investment with no recurring debit. If you have no idea where to start, take the suggested daily amount marked for you — ₹100* a day is a comfortable starting point.',
  },
  {
    question: 'Can I change the amount or frequency later?',
    answer:
      'You can change your instalment amount at any time from the SIP details screen, and you can cancel the SIP whenever you want — there is no lock-in. Switching between daily, monthly and one-time is not an edit: cancel this SIP and start a fresh one on the frequency you want.',
  },
  {
    question:
      'The screen shows my money could grow to a large figure — is that guaranteed?',
    answer:
      'No. That projection is an illustration built on an approximate 15% p.a.* drawn from historical returns — not a promise, and not any single fund’s measured return. Mutual fund investments are subject to market risk, your actual outcome will differ, and it depends on the market and how long you stay invested.',
  },
  {
    question: 'What does the "Stocks / FD / Gold" split of my amount mean?',
    answer:
      'It shows roughly how your money would be spread across the fund’s asset types — equity, debt (shown as "FD", which is the fund’s debt allocation and not a bank fixed deposit) and gold. The split is indicative and actively managed by the fund, so the exact mix shifts over time.',
  },
  {
    question:
      'Do I have to pick a goal, and does it change how my money is invested?',
    answer:
      'No. The goal — Freedom, Startup, Gadgets, Emergencies, Car, Vacation, My 1st Crore or Diversification — is only a label that helps you track what you are saving toward. It does not change the fund, the allocation or the returns, and you can change it later.',
  },
];

/** The fund fact sheet (`FAQPage.FUND_DETAILS`). Deliberately fund-agnostic. */
export const FUND_DETAILS_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'What exactly am I investing in?',
    answer:
      'A SEBI-regulated mutual fund, chosen for diversification rather than for betting on one asset — the funds we offer spread your money across equity, debt and gold instead of a single holding. Where more than one fund is available you can compare them and switch before you invest. Units are held in your own name.',
  },
  {
    question: 'Who manages the fund, and why does that matter?',
    answer:
      'Each fund is run by a professional, credentialed fund manager at a SEBI-regulated fund house — you can see who they are on this screen. That is the whole "effortless" idea: what to hold and when to rebalance is decided by them, not left to you to research.',
  },
  {
    question: 'What are the fees and charges?',
    answer:
      'You pay BlinkMoney nothing — there is no platform fee and no subscription. The only ongoing cost is the fund’s own expense ratio, which is already built into the fund and reflected in its returns. An exit load may also apply if you redeem early. Both figures are listed on this fund’s details, so please check them before you invest.',
  },
  {
    question: 'Is there a lock-in? Can I exit whenever I want?',
    answer:
      'There is no lock-in — you can withdraw anytime, and redemption takes about 3 working days* to reach your bank. Exiting within the first year may trigger an exit load, which varies by fund, so check this fund’s details before investing.',
  },
  {
    question:
      'The comparison against an FD looks very favourable — is that fair?',
    answer:
      'It compares indicative returns, and it is meant to illustrate rather than guarantee. The projection uses an approximate 15% p.a.* drawn from historical returns and your actual outcome will differ. A mutual fund carries market risk that a bank FD does not — it can rise or fall — so the two are not like-for-like on safety. Past performance may or may not be sustained in the future.',
  },
];

/** PAN entry and verification (`FAQPage.SIGNUP_PAN`). */
export const SIGNUP_PAN_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why do you need my PAN?',
    answer:
      'PAN is mandatory for opening any mutual fund account and completing KYC in India. It is used to verify your identity and to meet regulatory requirements. This is a read-only check — we are confirming your details, not changing anything.',
  },
  {
    question: 'Where did my pre-filled details come from?',
    answer:
      'Your name and date of birth are pulled from official records linked to the mobile number you just verified, to save you typing. Your PAN itself is never pre-filled — you enter it yourself. Please check everything on screen for accuracy before you continue.',
  },
  {
    question: "What if the name on my PAN doesn't match my other details?",
    answer:
      'Enter your full name exactly as it appears on your Aadhaar card — first name, middle name if you have one, and last name, in that order and with the same spelling. Names must line up across your records for KYC to pass, and correcting it here lets you continue.',
  },
  {
    question: 'Is my PAN information safe?',
    answer:
      'Yes. Your PAN is stored encrypted and used only for KYC verification. The check itself is read-only and your details are handled through regulated KYC systems.',
  },
  {
    question: "Do I need to enter my PAN if I've done KYC before?",
    answer:
      'Yes. You still confirm your PAN so we can match your existing KYC and open your account against it correctly. If your KYC is already registered, this step simply verifies and moves you on.',
  },
];

/** Email capture and its OTP (`FAQPage.SIGNUP_EMAIL`). */
export const SIGNUP_EMAIL_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why do you need my email?',
    answer:
      'SEBI requires that your investment statements and alerts reach you, and email is how those official communications are delivered. It is a required step, not optional marketing.',
  },
  {
    question: 'Will you read my emails or spam me?',
    answer:
      'No. We only send your statements, confirmations and important account alerts. We do not read your inbox, and marketing preferences are separate from these required communications.',
  },
  {
    question: "I didn't receive the email OTP — what should I do?",
    answer:
      'Check your spam and promotions folders first, and confirm the address is typed correctly. "Resend OTP" becomes tappable once the countdown on screen finishes. If it still does not arrive, re-enter the email to rule out a typo.',
  },
  {
    question: 'Can I change the email later?',
    answer:
      'Not from the app — your email is shown in your profile but cannot be edited there. Write to support and we will change it for you. Use an address you actually check, since your statements and alerts go there.',
  },
  {
    question: 'Can I use a work email, or does it need to be personal?',
    answer:
      'Either works, but a personal address you will keep long-term is best — your investment records will be sent there for the life of your account.',
  },
];

/** Linking and verifying a bank account (add and select). */
export const BANK_ACCOUNT_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why do you need my bank account?',
    answer:
      'Your investment amount is debited from this account, and anything you withdraw is credited back to it. Linking and verifying it is required so money can move both ways securely.',
  },
  {
    question: 'Whose name must the bank account be in?',
    answer:
      'It must belong to you — the same person whose PAN and Aadhaar we verify for this account. Your PAN and Aadhaar KYC are what open the mutual fund account, and the money has to be funded from and returned to that same person, so an account in someone else’s name cannot be linked.',
  },
  {
    question: 'Is it safe to share my bank details here?',
    answer:
      'Yes. Your details are encrypted and used only to move money to and from your investments. Verifying that the account genuinely belongs to you is mandated by SEBI.',
  },
  {
    question: 'Why is ₹1 being charged to fetch my account?',
    answer:
      'Fetching your account through UPI raises a ₹1 request so your bank can confirm the account is yours. It is refunded automatically. Approve it in your UPI app and your account appears here as soon as your bank confirms it — or skip it and enter your details manually instead.',
  },
  {
    question: "My account details won't verify — what's wrong?",
    answer:
      'Most failures are the UPI check never being confirmed by your bank rather than anything wrong with your account. Retry it once, or enter your details manually instead. If you are typing them in, double-check the account number (both entries must match), the IFSC format (like ABCD0123456) and that the holder name matches your KYC before you submit.',
  },
  {
    question: 'Can I add more than one bank account, or change it later?',
    answer:
      'You can add another account here during setup and choose which one funds your investment. Afterwards your profile shows the linked account but does not let you edit it — write to support to change or remove one.',
  },
];

/** The extra KYC data screens — personal, address and the declarations. */
export const KYC_DETAILS_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why do you need all this extra personal information?',
    answer:
      'Date of birth, marital status, father’s name, address, income bracket, occupation and residency are all required by SEBI to open a mutual fund account. They are standard KYC data points for any regulated investment in India, not optional profiling.',
  },
  {
    question: 'Why do my income and occupation matter for investing?',
    answer:
      'Regulators require them for KYC and anti-money-laundering checks — this is about verifying who you are, not deciding how much you can invest. Your income bracket does not limit you: the only floor on your instalment is the fund’s own minimum, shown on the amount screen.',
  },
  {
    question:
      'What is a "politically exposed person (PEP)" and why am I declaring it?',
    answer:
      'A PEP is someone who holds — or is closely related to someone who holds — a prominent public position, such as a senior government or political role. Declaring it is mandatory for financial accounts. If that is not you, leave the box unticked and continue.',
  },
  {
    question: 'Do I have to be an Indian resident to use BlinkMoney?',
    answer:
      'Yes. BlinkMoney is currently available to Indian residents only, which is why confirming your residency is a required tick-box on this screen. Without it you cannot continue.',
  },
  {
    question: 'My address is pre-filled — can I edit it?',
    answer:
      'Yes. It is pulled from your verified records for convenience, and every field stays editable, so correct anything that is outdated before you save. Accurate details avoid KYC problems later.',
  },
  {
    question: 'Is the accuracy declaration legally binding?',
    answer:
      'Yes. By continuing you are confirming the information is correct, and your account is opened on the basis of that declaration. Incorrect information can cause KYC or withdrawal problems later.',
  },
];

/** The DigiLocker hand-off for Aadhaar KYC (`FAQPage.KYC_DIGILOCKER`). */
export const KYC_DIGILOCKER_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'What is DigiLocker and why am I being sent there?',
    answer:
      'DigiLocker is the Government of India’s secure digital document platform. You are redirected there so your Aadhaar KYC can be fetched straight from official records, which makes verification paperless, fast and far more secure than uploading documents yourself.',
  },
  {
    question: 'What am I authorising when I continue to DigiLocker?',
    answer:
      'You are permitting Capline Ventures Pvt. Ltd. (BlinkMoney) to fetch your Aadhaar KYC details from DigiLocker, solely to open your mutual fund account. You are not handing over login access to anything else in your DigiLocker.',
  },
  {
    question: 'Is my Aadhaar data safe? Are you storing my Aadhaar number?',
    answer:
      'No, your Aadhaar number is not stored in our database. The fetch happens through DigiLocker’s government-secured system and the data is used only for KYC, under regulated KYC norms. This step verifies your identity — it does not expose your Aadhaar to the app for anything else.',
  },
  {
    question: "What if I don't have a DigiLocker account?",
    answer:
      'DigiLocker is free and can be set up on the spot with your Aadhaar-linked mobile number. You create it or log in during the redirect, then authorise the fetch — it only takes a moment.',
  },
  {
    question: 'Why is Aadhaar needed if I already gave my PAN?',
    answer:
      'They cover different parts of KYC — PAN for tax and identity matching, Aadhaar for the full identity verification required to activate a mutual fund account. Both are standard for regulated investing in India, and together they are also what ties your bank account to you.',
  },
  {
    question: 'The screen is stuck on fetching my KYC — what should I do?',
    answer:
      'Do not close it; the fetch usually completes in a few seconds. If it does not finish, check your connection and retry. Your progress is saved, so you will not lose the steps you have already done.',
  },
  {
    question: 'What happens after DigiLocker?',
    answer:
      'You sign your KYC application electronically, which is the last step before your account is opened. Your KYC is only complete once that signature is registered — coming back from DigiLocker on its own is not the end of the journey.',
  },
];

/** The final order authorisation (`FAQPage.SIP_CONSENT_OTP`). */
export const SIP_CONSENT_OTP_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'When will the first amount actually leave my account?',
    answer:
      'On the first payment date shown in the summary above — your money is not taken the instant you confirm. Just keep enough balance available by that date.',
  },
  {
    question:
      'What is the difference between the payment date and the unit allocation date?',
    answer:
      'The payment date is when money is debited. The unit allocation date is when your units are actually bought and credited, at that day’s fund price (NAV), which is a little later. That gap is normal for mutual funds — your money is not lost in between, it is being processed.',
  },
  {
    question: 'Can I still change the amount, fund or goal at this point?',
    answer:
      'This screen is the final review, so check the summary carefully before you authorise. If something is wrong, go back rather than confirming — once you enter the OTP the order is placed. Afterwards you can still change the instalment amount or cancel the SIP, but the fund and the frequency cannot be edited on an existing order.',
  },
  {
    question: 'My OTP is incorrect or expired — what do I do?',
    answer:
      'Re-check the SMS and enter it again, or tap Resend for a fresh code once the countdown finishes — codes are valid only briefly, for security. No investment is placed until a valid OTP is entered.',
  },
  {
    question: 'What exactly am I agreeing to by entering this OTP?',
    answer:
      'You are authorising this specific investment order on your behalf — the amount, the frequency and the fund shown above. It is your consent for that transaction, which is why the full summary sits directly above it.',
  },
  {
    question:
      'I already paid ₹1 for AutoPay — why am I confirming again with an OTP?',
    answer:
      'The ₹1 only set up the mandate, which is your bank’s permission to auto-debit. This OTP authorises the actual investment order — the specific amount, fund and start date on screen. It is the final confirmation that turns setup into a live SIP.',
  },
];

/** The order-live screen (`FAQPage.SIP_ORDER_SUCCESS`). */
export const SIP_ORDER_SUCCESS_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'My SIP is live — what happens now?',
    answer:
      'Nothing is needed from you. Your SIP is set up and running: on your scheduled date the amount is debited from your linked bank account, and units are allotted shortly after at that day’s price. It is being processed automatically, so there is no need to write in or call us to check on it — this screen and your SIP details will show every step as it happens.',
  },
  {
    question: 'What do I need to do to keep it running?',
    answer:
      'Just keep enough balance in your linked bank account on each debit date. That is the only ongoing action needed — everything else is automatic.',
  },
  {
    question: 'What happens if a payment fails?',
    answer:
      'A single failed debit is not penalised — it is skipped and picked up on the next cycle. Three consecutive failures will pause your SIP, whether they are caused by insufficient balance, a cancelled AutoPay mandate or a failure at your bank. Keeping enough balance and leaving the mandate in place is what keeps it active.',
  },
  {
    question: 'When will I actually see units and returns in my account?',
    answer:
      'Units are allotted a couple of days after the first debit — the timeline on this screen shows the expected date. Returns then move with the market over time. This is a long-term, stay-invested product rather than an instant-return one, so the early days will not show much.',
  },
];

/** The order-failed screen (`FAQPage.SIP_ORDER_FAILED`). */
export const SIP_ORDER_FAILED_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'My order shows "failed" — did I lose money?',
    answer:
      'No. Nothing was successfully debited for this order, so there is no money to recover. If a ₹1 AutoPay authorisation was taken along the way, it is refunded automatically.',
  },
  {
    question: 'Why did it fail?',
    answer:
      'Usually the AutoPay mandate was not approved in time, or your bank did not complete the authorisation. A network drop partway through the setup can do it too.',
  },
  {
    question: 'Can I retry this order?',
    answer:
      'No — this order is closed and cannot be revived or paid for. Start a new SIP from this screen; it takes you back through the amount step with everything else already verified, so it is quick.',
  },
  {
    question: 'Will I be charged twice if I start again?',
    answer:
      'No. Nothing was collected for the failed order, and the new SIP raises its own ₹1 AutoPay authorisation, which is refunded automatically. You are only ever invested through an order you authorised with an OTP.',
  },
];

/**
 * Answers the help centre needs that no screen drawer carries, worded for a
 * reader who arrived from Profile with no screen around them.
 */
export const ACCOUNT_HELP_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'What is the minimum I need to start investing?',
    answer:
      'The minimum is set by the fund, not by us, and it is shown on the amount screen for whichever fund and frequency you pick. The smallest options are deliberately small so you can begin without any real financial planning.',
  },
  {
    question: 'Can I change or cancel my SIP?',
    answer:
      'Yes, and there is no lock-in. You can change your instalment amount or cancel the SIP at any time from its details screen, and cancelling also stops the auto-debit. Switching between daily and monthly is not an edit — cancel that SIP and start a new one on the frequency you want.',
  },
  {
    question: `Why was I asked to pay ${MANDATE_SETUP_CHARGE}?`,
    answer: `${MANDATE_SETUP_CHARGE} authorisation requests are how a bank confirms something belongs to you. You may see two during setup: one if you fetch your bank account through UPI, and one to set up the AutoPay mandate. Neither is a charge — both are refunded automatically, the AutoPay one within ${MANDATE_REFUND_WINDOW}.`,
  },
  {
    question: 'What happens if one of my SIP payments fails?',
    answer:
      'A single failed debit is not penalised — it is skipped and picked up on the next cycle. Three consecutive failures will pause your SIP, whether the cause is insufficient balance, a cancelled AutoPay mandate or a failure at your bank. Keeping enough balance on your debit date and leaving the mandate in place is all it takes to keep it running.',
  },
  {
    question: 'Is my money and my data safe?',
    answer:
      'You invest in SEBI-regulated mutual funds through an AMFI-registered, ISO 27001-certified platform, and your units are held in your own name. Your PAN is stored encrypted and used only for KYC, and your Aadhaar number is not stored in our database — Aadhaar KYC is fetched through DigiLocker’s government-secured system.',
  },
];

/**
 * Loan-against-mutual-funds answers, which live only in the help centre — the
 * borrow drawer covers what borrowing is and what it costs, not what it does to
 * a credit record or who owns the units while it runs.
 */
export const LOAN_HELP_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Will taking a loan against my funds affect my credit score?',
    answer:
      'Your eligibility is based on the mutual funds you pledge, not on a credit score — there is no minimum score to qualify and no score-based rejection, which is why no credit check stands between you and the credit line. With your consent the lending partner may still check your bureau record and report the loan, so how you use and repay it can affect your score like any other credit facility.',
  },
  {
    question: 'Will I lose ownership of my mutual funds if I take a loan?',
    answer:
      'No. Your units are pledged as collateral, not sold or transferred — you stay the owner throughout, and they keep tracking the market while the loan is active.',
  },
  {
    question: 'Do I have to pay EMIs?',
    answer:
      'No. There are no fixed EMIs. Interest is charged only on the amount you actually draw, and you can repay whenever you want with no lock-in. The exact terms come from the partner lender and are shown to you before you accept.',
  },
];

/**
 * The help centre's single list, reached from Home, Withdraw and Profile.
 *
 * Composed from the screen drawers rather than restating them, so a correction
 * to a figure lands in both places at once. Only the two arrays that read
 * whole — the fund fact sheet's and the borrow tab's — are spread; the rest is
 * written for a reader who has no screen around them.
 */
export const HELP_CENTER_FAQ_ITEMS: readonly FaqItem[] = [
  ...FUND_DETAILS_FAQ_ITEMS,
  ...ACCOUNT_HELP_FAQ_ITEMS,
  ...HOME_BORROW_FAQ_ITEMS,
  ...LOAN_HELP_FAQ_ITEMS,
];

/* -------------------------------------------------------------------------- */
/* The one mapping                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Every FAQ context in the app, in one place.
 *
 * Adding questions to a screen is editing one entry here — no screen, header or
 * drawer changes with it. A `Record` over {@link FAQPage} rather than a partial
 * map, so a new page cannot be added without deciding what its help says.
 */
export const PROFILE_NOMINEE_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Why should I add a nominee?',
    answer:
      'A nominee can claim your investments directly, without a will or a court order. Without one, your family has to go through succession paperwork to get the money released.',
  },
  {
    question: 'How many nominees can I add?',
    answer:
      'Up to three. With more than one, you decide what share each of them gets, and the shares have to add up to 100%.',
  },
  {
    question: 'Can I nominate a child?',
    answer:
      'Not from the app. A nominee under 18 has to be registered with a guardian on the record, which we cannot collect here yet — contact support and we will do it for you.',
  },
  {
    question: 'Is the PAN compulsory?',
    answer:
      'PAN is required when you add or edit a nominee. Existing nominees without a PAN can stay as they are. Mobile number, email and address are optional; an address needs a 6-digit pincode.',
  },
  {
    question: 'How do I change or remove a nominee?',
    answer:
      'Every nominee has Edit and Remove on their card. Removing one splits the remaining shares evenly. You can also remove your last nominee, leaving your investment account without a nominee.',
  },
  {
    question: 'When does this take effect?',
    answer:
      'We send the nomination to your registrar straight away. It usually shows on your folio within a few working days.',
  },
];

export const FAQ_CONTENT: Record<FAQPage, FaqPageConfig> = {
  /* Signup ---------------------------------------------------------------- */
  [FAQPage.SIGNUP_MOBILE]: {
    subtitle: SIGNUP_SUBTITLE,
    items: [],
    support: { flow: 'signup_mobile', screen: 'mobile' },
  },
  [FAQPage.SIGNUP_EMAIL]: {
    subtitle: SIGNUP_SUBTITLE,
    items: SIGNUP_EMAIL_FAQ_ITEMS,
    support: { flow: 'signup_email_otp', screen: 'email_verification' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_EMAIL_HELP_OPENED,
  },
  [FAQPage.SIGNUP_PAN]: {
    subtitle: SIGNUP_SUBTITLE,
    items: SIGNUP_PAN_FAQ_ITEMS,
    support: { flow: 'signup_pan', screen: 'pan_details' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_PAN_HELP_OPENED,
  },

  /* SIP setup ------------------------------------------------------------- */
  [FAQPage.SIP_CREATE]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_AMOUNT_FAQ_ITEMS,
    support: { flow: 'wealth_sip_create', screen: 'amount' },
    event: ANALYTICS_EVENT_NAMES.SIGNUP_INVEST_AMOUNT_HELP_OPENED,
  },
  [FAQPage.SIP_READINESS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_readiness', screen: 'readiness' },
  },
  [FAQPage.PERSONAL_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: KYC_DETAILS_FAQ_ITEMS,
    support: { flow: 'wealth_additional_details', screen: 'details_personal' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED,
    eventProps: { is_mcq: false },
  },
  [FAQPage.COMPLIANCE_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: KYC_DETAILS_FAQ_ITEMS,
    support: { flow: 'wealth_additional_details', screen: 'details_mcq' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_ADDITIONAL_DETAILS_HELP_OPENED,
    eventProps: { is_mcq: true },
  },
  [FAQPage.KYC_DIGILOCKER]: {
    subtitle: SIP_SUBTITLE,
    items: KYC_DIGILOCKER_FAQ_ITEMS,
    support: { flow: 'wealth_kyc', screen: 'kyc_authorize' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED,
  },
  [FAQPage.KYC_SIGNATURE]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_kyc', screen: 'kyc_signature' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_KYC_HELP_OPENED,
    eventProps: { is_signature: true },
  },
  [FAQPage.BANK_ACCOUNT_SELECT]: {
    subtitle: SIP_SUBTITLE,
    items: BANK_ACCOUNT_FAQ_ITEMS,
    support: { flow: 'wealth_bank_account', screen: 'select' },
  },
  [FAQPage.BANK_ACCOUNT_ADD]: {
    subtitle: SIP_SUBTITLE,
    items: BANK_ACCOUNT_FAQ_ITEMS,
    support: { flow: 'wealth_bank_account', screen: 'add' },
  },
  [FAQPage.MANDATE]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate' },
  },
  [FAQPage.MANDATE_INIT]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_init' },
  },
  [FAQPage.MANDATE_AUTHORIZE]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_authorize' },
  },
  [FAQPage.MANDATE_SUCCESS]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_success' },
  },
  [FAQPage.MANDATE_FAILED]: {
    subtitle: SIP_SUBTITLE,
    items: MANDATE_FAQ_ITEMS,
    support: { flow: 'wealth_mandate', screen: 'mandate_failed' },
  },
  [FAQPage.SIP_PAYMENT]: {
    subtitle: 'Everything about paying for this order, in plain words',
    items: PAYMENT_FAQ_ITEMS,
    support: { flow: 'wealth_sip_payment', screen: 'sip_payment' },
  },
  /**
   * Its own context because the questions are not the ones a user has before
   * paying: money has already left the account and the order has not moved, so
   * the drawer has to answer that and hand them to support fast.
   */
  [FAQPage.SIP_PAYMENT_STUCK]: {
    subtitle: 'Money debited but the order has not moved',
    items: PAYMENT_STUCK_FAQ_ITEMS,
    support: { flow: 'wealth_sip_payment', screen: 'sip_payment_stuck' },
  },
  [FAQPage.SIP_CONSENT_OTP]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_CONSENT_OTP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_otp' },
  },
  [FAQPage.SIP_ORDER_SUCCESS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_ORDER_SUCCESS_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_success' },
  },
  [FAQPage.SIP_ORDER_FAILED]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_ORDER_FAILED_FAQ_ITEMS,
    support: { flow: 'wealth_sip_consent', screen: 'sip_failed' },
  },

  /* Wealth ---------------------------------------------------------------- */
  [FAQPage.SIP_LIST]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_list', screen: 'list' },
    event: ANALYTICS_EVENT_NAMES.ACTIVITY_HELP_OPENED,
  },
  [FAQPage.SIP_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_details', screen: 'details' },
  },
  [FAQPage.ORDER_DETAILS]: {
    subtitle: ORDER_SUBTITLE,
    items: ONE_TIME_FAQ_ITEMS,
    support: { flow: 'wealth_sip_details', screen: 'details' },
  },
  [FAQPage.SIP_CANCEL]: {
    subtitle: SIP_SUBTITLE,
    items: SIP_FAQ_ITEMS,
    support: { flow: 'wealth_sip_cancel', screen: 'confirm' },
  },
  [FAQPage.FUND_DETAILS]: {
    subtitle: SIP_SUBTITLE,
    items: FUND_DETAILS_FAQ_ITEMS,
    support: { flow: 'wealth_fund_details', screen: 'fund' },
  },
  [FAQPage.TRANSACTION_DETAILS]: {
    subtitle: 'Everything about your transactions through blinkmoney',
    items: HISTORY_FAQ_ITEMS,
    support: { flow: 'wealth_transaction_details', screen: 'transaction' },
  },

  /* Withdraw -------------------------------------------------------------- */
  [FAQPage.WITHDRAW]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'withdraw' },
  },
  [FAQPage.WITHDRAW_AMOUNT]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'amount' },
  },
  [FAQPage.WITHDRAW_CONFIRM]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'confirm' },
  },
  [FAQPage.WITHDRAW_OTP]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'otp' },
  },
  [FAQPage.WITHDRAW_STATUS]: {
    subtitle: WITHDRAW_SUBTITLE,
    items: WITHDRAW_FAQ_ITEMS,
    support: { flow: 'wealth_withdraw', screen: 'status' },
  },

  /* Home ------------------------------------------------------------------ */
  [FAQPage.HOME_INVEST]: {
    subtitle: 'Everything about your money, in plain words',
    items: HOME_INVEST_FAQ_ITEMS,
    support: { flow: 'wealth_dashboard', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.WEALTH_DASHBOARD_HELP_OPENED,
  },
  [FAQPage.HOME_BORROW]: {
    subtitle: 'Everything about borrowing against your funds, in plain words',
    items: HOME_BORROW_FAQ_ITEMS,
    support: { flow: 'borrow', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.BORROW_HELP_OPENED,
  },
  [FAQPage.HOME_HISTORY]: {
    subtitle: 'Everything about your transactions through blinkmoney',
    items: HISTORY_FAQ_ITEMS,
    support: { flow: 'history', screen: 'home' },
    event: ANALYTICS_EVENT_NAMES.HISTORY_HELP_OPENED,
  },
  [FAQPage.HOME_REFER]: {
    subtitle: 'Everything about referring a friend, in plain words',
    items: REWARDS_FAQ_ITEMS,
    support: { flow: 'rewards', screen: 'rewards' },
    event: ANALYTICS_EVENT_NAMES.REWARDS_HELP_OPENED,
  },

  /* Profile --------------------------------------------------------------- */
  [FAQPage.PROFILE_ACCOUNT_DETAILS]: {
    items: [],
    support: { flow: 'profile', screen: 'account_details' },
  },
  [FAQPage.PROFILE_NOMINEE]: {
    items: PROFILE_NOMINEE_FAQ_ITEMS,
    support: { flow: 'profile', screen: 'nominee_add' },
  },

  /* App ------------------------------------------------------------------- */
  [FAQPage.APP_ERROR]: {
    items: [],
    support: { flow: 'app', screen: 'error' },
  },
};
