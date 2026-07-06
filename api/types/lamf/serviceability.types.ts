export type ServiceabilityReasonRecord = Record<string, unknown>;

export interface ServiceabilityLenderDto {
  isServiceable: boolean | null;
  reason: ServiceabilityReasonRecord | null;
}

export interface ServiceabilityResponseDto {
  dsp: ServiceabilityLenderDto;
  bajaj: ServiceabilityLenderDto;
  gromo: ServiceabilityLenderDto;
}

export enum SupportedLender {
  DSP = 'dsp',
  BAJAJ = 'bajaj',
  GROMO = 'gromo',
}
