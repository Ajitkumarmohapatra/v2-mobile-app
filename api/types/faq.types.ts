export interface FaqItemDto {
  key: string;
  question: string;
  answer: string;
  isTop: boolean;
}

export interface FaqsBySetResponseDto {
  faqs: FaqItemDto[];
}
