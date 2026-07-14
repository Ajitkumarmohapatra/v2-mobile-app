import CardBgBorrow from '@/assets/images/intent/card-bg-borrow.svg';
import CardBgSave from '@/assets/images/intent/card-bg-save.svg';

type IntentFlow = 'save' | 'borrow';

const backgrounds: Record<IntentFlow, typeof CardBgSave> = {
  save: CardBgSave,
  borrow: CardBgBorrow,
};

/** Figma `Subtract` — shaped card background with calculator notch. */
export function IntentCardBackground({ flow }: { flow: IntentFlow }) {
  const Background = backgrounds[flow];

  return <Background height="100%" preserveAspectRatio="none" width="100%" />;
}
