export enum KycTypeEnum {
  REGULAR = 'regular',
  PHOTO_VERIFICATION = 'photo_verification',
  VCIP = 'vcip',
  CKYC = 'ckyc',
}

export enum KycStatusEnum {
  NOT_INITIATED = 'not_initiated',
  INITIATED = 'initiated',
  PENDING = 'pending',
  SUCCESS = 'success',
  FAILED = 'failed',
  EXPIRED = 'expired',
}

export interface InitResponseKycDto {
  status: KycStatusEnum;
  type: KycTypeEnum;
  redirectionUrl: string;
}

export interface KycStatusItemDto {
  type: KycTypeEnum;
  status: KycStatusEnum;
}

export interface KycStatusResponseDto {
  kyc: KycStatusItemDto[];
}

export interface PhotoVerificationDto {
  image: string;
}

export interface PhotoVerificationResponseDto {
  status: KycStatusEnum;
  type: KycTypeEnum;
}
