import { mobileTextStyles, textStyleClassName } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { ReactElement } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type FlowChipVariant = 'save' | 'borrow';

const labels: Record<FlowChipVariant, string> = {
  save: 'Grow',
  borrow: 'Borrow',
};

const activeContainerClasses: Record<FlowChipVariant, string> = {
  save: 'bg-flow-save-teal',
  borrow: 'bg-flow-borrow-slate',
};

const labelColorClasses: Record<FlowChipVariant, string> = {
  save: 'text-neutrals-black',
  borrow: 'text-neutrals-white',
};

function GrowChipIcon() {
  return (
    <Svg fill="none" height={12} viewBox="0 0 12 12" width={12}>
      <Path
        d="M8 3.5H11V6.5"
        stroke="#FFFFFF"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={0.75}
      />
      <Path
        d="M11 3.5L6.75 7.75L4.25 5.25L1 8.5"
        stroke="#FFFFFF"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={0.75}
      />
    </Svg>
  );
}

function BorrowChipIcon() {
  return (
    <Svg fill="none" height={12} viewBox="0 0 12 12" width={12}>
      <Path
        d="M2 7.00008C1.90538 7.0004 1.81261 6.97387 1.73247 6.92357C1.65233 6.87327 1.58811 6.80126 1.54727 6.71591C1.50643 6.63056 1.49064 6.53537 1.50175 6.44141C1.51285 6.34745 1.55039 6.25856 1.61 6.18508L6.56 1.08508C6.59713 1.04222 6.64773 1.01326 6.70349 1.00295C6.75925 0.992636 6.81686 1.00159 6.86686 1.02833C6.91686 1.05508 6.95629 1.09803 6.97866 1.15014C7.00104 1.20224 7.00503 1.26041 6.99 1.31508L6.03 4.32508C6.00169 4.40084 5.99218 4.48234 6.00229 4.56258C6.0124 4.64283 6.04183 4.71942 6.08804 4.78579C6.13426 4.85217 6.19588 4.90634 6.26763 4.94366C6.33938 4.98098 6.41912 5.00034 6.5 5.00008H10C10.0946 4.99976 10.1874 5.02629 10.2675 5.07659C10.3477 5.12689 10.4119 5.1989 10.4527 5.28425C10.4936 5.3696 10.5093 5.46479 10.4982 5.55875C10.4871 5.65272 10.4496 5.7416 10.39 5.81508L5.44 10.9151C5.40287 10.9579 5.35227 10.9869 5.29651 10.9972C5.24074 11.0075 5.18313 10.9986 5.13313 10.9718C5.08313 10.9451 5.0437 10.9021 5.02133 10.85C4.99895 10.7979 4.99496 10.7398 5.01 10.6851L5.97 7.67508C5.9983 7.59932 6.00781 7.51782 5.9977 7.43758C5.98759 7.35733 5.95817 7.28074 5.91195 7.21437C5.86574 7.148 5.80411 7.09382 5.73236 7.0565C5.66061 7.01918 5.58087 6.99982 5.5 7.00008H2Z"
        fill="#FFFFFF"
      />
    </Svg>
  );
}

const chipIcons: Record<FlowChipVariant, () => ReactElement> = {
  save: GrowChipIcon,
  borrow: BorrowChipIcon,
};

export interface FlowChipProps {
  variant: FlowChipVariant;
  active?: boolean;
  className?: string;
}

/** BM Design `Flow chip` — Grow / Borrow label on intent cards. */
export function FlowChip({ variant, active = true, className }: FlowChipProps) {
  const Icon = chipIcons[variant];

  return (
    <View
      className={cn(
        'flex-row items-center gap-1 rounded-2xl px-space-8 py-0.5',
        active ? activeContainerClasses[variant] : 'bg-bg-elevated',
        className,
      )}
    >
      {active ? <Icon /> : null}
      <Text
        className={textStyleClassName(mobileTextStyles.tertiary, {
          colorClass: active
            ? labelColorClasses[variant]
            : 'text-text-tertiary',
        })}
      >
        {labels[variant]}
      </Text>
    </View>
  );
}
