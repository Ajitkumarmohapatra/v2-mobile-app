import { FAQPage } from '@/lib/faq/faq-page';

export const FAQ_SET_BY_PAGE: Partial<Readonly<Record<FAQPage, string>>> = {
  [FAQPage.SIGNUP_MOBILE]: 'mobile_otp',
  [FAQPage.SIGNUP_EMAIL]: 'email',
  [FAQPage.SIGNUP_PAN]: 'pan',

  [FAQPage.SIP_CREATE]: 'amount_frequency',
  [FAQPage.SIP_READINESS]: 'resume_setup',
  [FAQPage.ADDRESS_DETAILS]: 'personal_details',
  [FAQPage.PERSONAL_DETAILS]: 'personal_details',
  [FAQPage.COMPLIANCE_DETAILS]: 'personal_details',
  [FAQPage.KYC_DIGILOCKER]: 'digilocker',
  [FAQPage.KYC_SIGNATURE]: 'signature',
  [FAQPage.BANK_ACCOUNT_SELECT]: 'bank',
  [FAQPage.BANK_ACCOUNT_ADD]: 'bank',
  [FAQPage.MANDATE]: 'autopay',
  [FAQPage.MANDATE_INIT]: 'autopay',
  [FAQPage.MANDATE_AUTHORIZE]: 'autopay',
  [FAQPage.MANDATE_SUCCESS]: 'autopay',
  [FAQPage.MANDATE_FAILED]: 'autopay',
  [FAQPage.SIP_PAYMENT]: 'one_time_payment',
  [FAQPage.SIP_PAYMENT_STUCK]: 'payment_issue',
  [FAQPage.SIP_CONSENT_OTP]: 'review_consent',
  [FAQPage.SIP_ORDER_SUCCESS]: 'awaiting_debit',
  [FAQPage.SIP_ORDER_FAILED]: 'payment_issue',

  [FAQPage.SIP_LIST]: 'sip_management',
  [FAQPage.SIP_DETAILS]: 'sip_management',
  [FAQPage.ORDER_DETAILS]: 'history',
  [FAQPage.SIP_CANCEL]: 'sip_management',
  [FAQPage.FUND_DETAILS]: 'fund_details',
  [FAQPage.TRANSACTION_DETAILS]: 'history',

  [FAQPage.WITHDRAW]: 'withdraw_review',
  [FAQPage.WITHDRAW_AMOUNT]: 'withdraw_review',
  [FAQPage.WITHDRAW_CONFIRM]: 'withdraw_review',
  [FAQPage.WITHDRAW_OTP]: 'withdraw_review',
  [FAQPage.WITHDRAW_STATUS]: 'withdraw_pending',
  [FAQPage.HOME_INVEST]: 'invest_intro',
  [FAQPage.HOME_HISTORY]: 'history',
};

export const FAQ_SET_HELP_CENTER = 'help_center';
