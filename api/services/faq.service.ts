import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { FaqsBySetResponseDto } from '@/api/types/faq.types';

const FAQ_BASE = '/api/v1/faqs';

const NO_ACTIVE_FAQS = 400;

export function getFaqsBySetApi(
  setKey: string,
  config?: CustomAxiosRequestConfig,
): Promise<FaqsBySetResponseDto> {
  return apiRequest<FaqsBySetResponseDto>(
    `${FAQ_BASE}?set=${encodeURIComponent(setKey)}`,
    'GET',
    undefined,
    {
      requiresAuth: false,
      expectedStatuses: [NO_ACTIVE_FAQS],
      priority: 'background',
      ...config,
    },
  ).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === NO_ACTIVE_FAQS) {
      return { faqs: [] };
    }
    throw error;
  });
}
