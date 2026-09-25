import { useFaqsQuery } from '@/api/queries/faq/useFaqQueries';
import type { FaqItem } from '@/lib/faq';
const FAQ_TOP_COUNT = 5;

export interface FaqItems {
  items: readonly FaqItem[];
  topItems: readonly FaqItem[];
}

export function useFaqItems(
  setKey: string | undefined,
  fallback: readonly FaqItem[],
  enabled = true,
): FaqItems {
  const { data } = useFaqsQuery(setKey, enabled);
  const remoteFaqs = data?.faqs;

  if (!remoteFaqs?.length) {
    return { items: fallback, topItems: fallback.slice(0, FAQ_TOP_COUNT) };
  }

  const topFaqs = remoteFaqs.filter((faq) => faq.isTop);
  return { items: remoteFaqs, topItems: topFaqs.length ? topFaqs : remoteFaqs };
}
