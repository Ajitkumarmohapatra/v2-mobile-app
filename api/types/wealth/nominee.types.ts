export interface NomineeItem {
  name: string;
  date_of_birth: string;
  relationship: string;
  pan?: string;
  allocation_percentage?: number;
  email_address?: string;
  phone_number?: string;
  address?: string;
}

export interface CreateNomineesPayload {
  nominees: NomineeItem[];
}

export interface CreateNomineesResponse {
  success?: boolean;
  message?: string;
}
