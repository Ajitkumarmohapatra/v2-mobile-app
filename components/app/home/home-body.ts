import type { PageScrollProps } from '@/components/ui-v2/page';

export const HOME_BODY: Pick<
  PageScrollProps,
  'bottomClearance' | 'keyboardAware'
> = {
  bottomClearance: 'navigation',
  keyboardAware: false,
};
