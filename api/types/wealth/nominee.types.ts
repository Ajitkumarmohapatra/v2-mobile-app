export interface NomineeItem {
  id?: string;
  name: string;
  date_of_birth: string | null;
  relationship: string | null;
  allocation_percentage: number;
  pan?: string | null;
  email_address?: string | null;
  phone_number?: string | null;
  address?: string | null;
  pincode?: string | null;
}

export interface NomineeRecord extends NomineeItem {
  id: string;
  pan: string | null;
  email_address: string | null;
  phone_number: string | null;
  address: string | null;
  pincode: string | null;
}
