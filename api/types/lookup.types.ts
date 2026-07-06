/**
 * GET /api/v1/lookup/ifsc?ifsc=
 * Returns bank + branch resolved from IFSC. 404 on unknown IFSC.
 */
export interface IfscLookupResponseDto {
  bankName: string;
  branchName: string;
  micrCode?: string | null;
}

/**
 * GET /api/v1/lookup/pincode?pincode=
 * Returns city/state/district resolved from pincode. 404 on unknown pincode.
 */
export interface PincodeLookupResponseDto {
  city: string;
  state: string;
  district: string;
}

/**
 * GET /api/v1/lookup/pan-from-mobile?mobile=
 * Returns raw PAN lookup data when Decentro can resolve the verified mobile.
 */
export interface PanFromMobileLookupResponseDto {
  panNumber: string;
  fullName: string;
}
