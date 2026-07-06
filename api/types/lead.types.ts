export interface UTMParams {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmId?: string;
  utmTerm?: string;
  utmContent?: string;
  customParam?: string;
  gclid?: string;
}

export interface CreateLeadRequest {
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  mobile: string;
  status?: string | null;
  source?: string | null;
  productInterest?: string | null;
  referralCode?: string | null;
  context?: Record<string, unknown>;
  utm?: UTMParams;
}

export type CreateLeadApiRequest = Omit<
  CreateLeadRequest,
  'productInterest' | 'utm'
> & {
  product_interest?: string | null;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_id?: string;
  utm_content?: string;
};

export interface LeadResponse extends CreateLeadRequest {
  id: string;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
