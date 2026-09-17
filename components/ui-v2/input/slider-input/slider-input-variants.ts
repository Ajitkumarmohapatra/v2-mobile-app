import { cn } from '@/lib/utils';

export type SliderInputSize = 'sm' | 'md' | 'lg';
/**
 * `default` — rail with a circular handle riding on top. The workhorse.
 * `inset`   — thick rail with the handle sunk inside it, like a volume bar.
 * `minimal` — hairline rail and a small handle, for dense rows and cards.
 */
export type SliderInputVariant = 'default' | 'inset' | 'minimal';
export type SliderInputTone = 'accent' | 'secondary' | 'critical';
export type SliderInputWidthStyle = 'fit' | 'fill' | 'fixed';
export type SliderInputFixedWidth = 'space-64' | 'space-96';

/**
 * Pixel geometry, not classes.
 *
 * The handle, the fill edge, the marks and the bubble tail are all positioned
 * off the same numbers on the UI thread, so they have to be readable as numbers
 * — a utility class the gesture cannot measure would put them back out of sync.
 */
export interface SliderMetrics {
  /** Height of the row the rail is centred in — also the touch target. */
  rowHeight: number;
  trackHeight: number;
  thumbWidth: number;
  thumbHeight: number;
  thumbRadius: number;
  /** Gap between the rail's edge and the handle's outermost position. */
  railInset: number;
  tickSize: number;
  /** How far the press halo extends past the handle on every side. */
  haloPadding: number;
  bubbleRowHeight: number;
  /** Overlap pulling the bubble row down onto the track. */
  bubbleGap: number;
  stepperSize: number;
  stepperIconSize: number;
}

const metrics: Record<
  SliderInputVariant,
  Record<SliderInputSize, SliderMetrics>
> = {
  default: {
    sm: {
      rowHeight: 24,
      trackHeight: 4,
      thumbWidth: 16,
      thumbHeight: 16,
      thumbRadius: 8,
      railInset: 0,
      tickSize: 3,
      haloPadding: 7,
      bubbleRowHeight: 24,
      bubbleGap: 4,
      stepperSize: 28,
      stepperIconSize: 14,
    },
    md: {
      rowHeight: 32,
      trackHeight: 8,
      thumbWidth: 24,
      thumbHeight: 24,
      thumbRadius: 12,
      railInset: 0,
      tickSize: 4,
      haloPadding: 8,
      bubbleRowHeight: 28,
      bubbleGap: 4,
      stepperSize: 32,
      stepperIconSize: 16,
    },
    lg: {
      rowHeight: 40,
      trackHeight: 12,
      thumbWidth: 28,
      thumbHeight: 28,
      thumbRadius: 14,
      railInset: 0,
      tickSize: 5,
      haloPadding: 9,
      bubbleRowHeight: 32,
      bubbleGap: 4,
      stepperSize: 40,
      stepperIconSize: 18,
    },
  },
  inset: {
    sm: {
      rowHeight: 28,
      trackHeight: 24,
      thumbWidth: 5,
      thumbHeight: 14,
      thumbRadius: 3,
      railInset: 5,
      tickSize: 2,
      haloPadding: 6,
      bubbleRowHeight: 24,
      bubbleGap: 2,
      stepperSize: 28,
      stepperIconSize: 14,
    },
    md: {
      rowHeight: 36,
      trackHeight: 32,
      thumbWidth: 6,
      thumbHeight: 18,
      thumbRadius: 3,
      railInset: 6,
      tickSize: 3,
      haloPadding: 6,
      bubbleRowHeight: 28,
      bubbleGap: 2,
      stepperSize: 32,
      stepperIconSize: 16,
    },
    lg: {
      rowHeight: 44,
      trackHeight: 40,
      thumbWidth: 8,
      thumbHeight: 22,
      thumbRadius: 4,
      railInset: 7,
      tickSize: 3,
      haloPadding: 6,
      bubbleRowHeight: 32,
      bubbleGap: 2,
      stepperSize: 40,
      stepperIconSize: 18,
    },
  },
  minimal: {
    sm: {
      rowHeight: 20,
      trackHeight: 2,
      thumbWidth: 12,
      thumbHeight: 12,
      thumbRadius: 6,
      railInset: 0,
      tickSize: 2,
      haloPadding: 6,
      bubbleRowHeight: 22,
      bubbleGap: 4,
      stepperSize: 24,
      stepperIconSize: 12,
    },
    md: {
      rowHeight: 24,
      trackHeight: 4,
      thumbWidth: 16,
      thumbHeight: 16,
      thumbRadius: 8,
      railInset: 0,
      tickSize: 3,
      haloPadding: 7,
      bubbleRowHeight: 24,
      bubbleGap: 4,
      stepperSize: 28,
      stepperIconSize: 14,
    },
    lg: {
      rowHeight: 28,
      trackHeight: 6,
      thumbWidth: 20,
      thumbHeight: 20,
      thumbRadius: 10,
      railInset: 0,
      tickSize: 4,
      haloPadding: 8,
      bubbleRowHeight: 28,
      bubbleGap: 4,
      stepperSize: 32,
      stepperIconSize: 16,
    },
  },
};

export function sliderMetrics(
  variant: SliderInputVariant,
  size: SliderInputSize,
): SliderMetrics {
  return metrics[variant][size];
}

interface SliderToneClasses {
  /**
   * The rail itself — what is left to choose. It belongs to the tone rather
   * than the variant: the rail and the fill are read as one pair, and a rail
   * picked per variant drifts out of step the moment a tone changes.
   */
  track: string;
  fill: string;
  thumb: string;
  halo: string;
  tickActive: string;
}

const toneClasses: Record<SliderInputTone, SliderToneClasses> = {
  // Chosen travel in the deep brand green, the rest in the light one, and a
  // white handle over both — the pair reads the same way in either theme,
  // which the grey rail did not.
  accent: {
    track: 'bg-brand-accent',
    fill: 'bg-brand-secondary',
    thumb: 'bg-neutrals-white',
    halo: 'bg-brand-secondary',
    tickActive: 'bg-neutrals-white',
  },
  secondary: {
    track: 'bg-bg-elevated',
    fill: 'bg-brand-secondary',
    thumb: 'bg-brand-secondary',
    halo: 'bg-brand-secondary',
    tickActive: 'bg-bg-card',
  },
  critical: {
    track: 'bg-bg-elevated',
    fill: 'bg-semantic-error',
    thumb: 'bg-semantic-error',
    halo: 'bg-semantic-error',
    tickActive: 'bg-bg-card',
  },
};

/**
 * The handle sits *on* the fill in `inset`, so it cannot wear the fill's
 * colour there — it goes light regardless of tone, the way a volume bar reads.
 */
export function sliderTone(
  tone: SliderInputTone,
  variant: SliderInputVariant,
): SliderToneClasses {
  const base = toneClasses[tone];
  if (variant !== 'inset') return base;
  return { ...base, thumb: 'bg-bg-input-field' };
}

export const sliderThumbShadowClass: Record<SliderInputVariant, string> = {
  default: 'shadow-card',
  inset: '',
  minimal: '',
};

export const fixedWidthClass: Record<SliderInputFixedWidth, string> = {
  'space-64': 'w-16',
  'space-96': 'w-space-96',
};

export const widthClass: Record<SliderInputWidthStyle, string> = {
  fit: 'w-fit',
  fill: 'w-full',
  fixed: '',
};

export const trackWidthClass: Record<SliderInputWidthStyle, string> = {
  fit: 'w-space-96',
  fill: 'min-w-0 flex-1',
  fixed: 'min-w-0 flex-1',
};

export const labelTextClass =
  'font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary';

export const helperTextClass = cn(
  'font-mulish text-mobile-tertiary-text leading-[150%]',
  'text-text-secondary',
);

export const bubbleTextClass =
  'font-mulish text-mobile-tertiary-text leading-[150%] text-text-secondary';
