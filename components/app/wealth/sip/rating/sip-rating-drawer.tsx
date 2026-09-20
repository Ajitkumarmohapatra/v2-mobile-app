import { Button } from '@/components/ui-v2/button';
import { Drawer } from '@/components/ui-v2/drawer';
import { TextInput } from '@/components/ui-v2/input/text-input';
import { NativeWindLucideIcon } from '@/components/ui-v2/nativewind-lucide-icon';
import { haptics } from '@/lib/feedback';
import { useThemeColors } from '@/lib/theme';
import { Star, X } from 'lucide-react-native';
import { useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';

const RATING_COMMENT_MAX_LENGTH = 500;

const STARS = [1, 2, 3, 4, 5] as const;
const STAR_LABELS: Record<number, string> = {
  1: 'Terrible',
  2: 'Bad',
  3: 'Okay',
  4: 'Good',
  5: 'Excellent',
};

const COMMENT_REVEAL_ANIMATION = LayoutAnimation.create(
  200,
  LayoutAnimation.Types.easeInEaseOut,
  LayoutAnimation.Properties.opacity,
);

export interface SipRatingDrawerProps {
  open: boolean;
  submitting: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}

export function SipRatingDrawer({
  open,
  submitting,
  error,
  onClose,
  onSubmit,
}: SipRatingDrawerProps) {
  const colors = useThemeColors();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  const pick = (next: number) => {
    haptics.selection();
    if (rating === 0) LayoutAnimation.configureNext(COMMENT_REVEAL_ANIMATION);
    setRating(next);
  };

  return (
    <Drawer
      animationDuration="slow"
      backdropClassName="bg-black/40"
      blurIntensity={18}
      bottomClearance={0}
      className="rounded-t-3xl bg-bg-page"
      contentClassName="gap-5 px-4 pb-0 pt-3"
      footer={
        <View className="w-full gap-3 px-4 pb-4 pt-4">
          {error ? (
            <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-semantic-error">
              {error}
            </Text>
          ) : null}
          <Button
            size="lg"
            status={submitting ? 'loading' : rating ? 'default' : 'disabled'}
            widthStyle="fill"
            onPress={() => onSubmit(rating, comment.trim())}
          >
            Submit
          </Button>
        </View>
      }
      maxHeight="fit"
      dismissable={!submitting}
      open={open}
      padding="custom"
      radius="custom"
      variant="custom"
      onClose={onClose}
    >
      <Pressable
        accessibilityLabel="Close"
        accessibilityRole="button"
        className="absolute right-4 top-0 z-10 rounded-full bg-bg-icon-bg p-1"
        disabled={submitting}
        hitSlop={8}
        onPress={onClose}
      >
        <NativeWindLucideIcon
          className="text-text-secondary"
          icon={X}
          size={22}
        />
      </Pressable>

      <View className="w-full gap-0.5 pr-10">
        <Text className="font-mulish-bold text-mobile-heading-2 leading-[120%] text-text-primary">
          How was your investing experience?
        </Text>
        <Text className="font-mulish text-mobile-secondary-text leading-[150%] text-text-secondary">
          Your feedback helps us make BlinkMoney better.
        </Text>
      </View>

      <View className="items-center gap-2">
        <View className="flex-row gap-3">
          {STARS.map((n) => {
            const filled = n <= rating;
            return (
              <Pressable
                key={n}
                accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
                accessibilityRole="button"
                accessibilityState={{ selected: filled }}
                disabled={submitting}
                hitSlop={8}
                onPress={() => pick(n)}
              >
                <NativeWindLucideIcon
                  icon={Star}
                  size={40}
                  strokeWidth={1.5}
                  className={
                    filled ? 'text-semantic-warning' : 'text-border-strong'
                  }
                  fill={filled ? colors.semantic.warning : 'transparent'}
                />
              </Pressable>
            );
          })}
        </View>
        <Text className="min-h-[20px] font-mulish-bold text-mobile-secondary-text leading-[150%] text-text-secondary">
          {STAR_LABELS[rating] ?? ''}
        </Text>
      </View>

      {rating > 0 ? (
        <TextInput
          disabled={submitting}
          maxLength={RATING_COMMENT_MAX_LENGTH}
          multiline
          placeholder="Tell us more (optional)"
          validation="external"
          value={comment}
          onChangeText={setComment}
        />
      ) : null}
    </Drawer>
  );
}
