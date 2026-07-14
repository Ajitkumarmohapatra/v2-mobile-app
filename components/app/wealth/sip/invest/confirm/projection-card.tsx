import {
  mobileTextStyles,
  textStyleClassName,
  textStyleProps,
} from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Pressable, Text, View } from 'react-native';

import ProjectionCalculator from '@/assets/images/wealth/projection-calculator.svg';

const PROJECTION_NOTES = [
  {
    accentClass: 'text-text-link',
    text: "  That's ~₹80K more than what an FD would give you",
  },
  {
    accentClass: 'text-brand-accent',
    text: '  Your 80L invested is now worth 3.2 Cr',
  },
  {
    accentClass: 'text-brand-accent',
    text: '  There are no penalties for missed SIPs',
  },
] as const;

const titleClass = cn(
  'min-w-0 flex-1 font-mulish-bold',
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-primary',
  }),
);

const noteTextClass = textStyleClassName(mobileTextStyles.secondary, {
  colorClass: 'text-text-secondary',
});

const footerClass = cn(
  'w-full text-center',
  textStyleClassName(mobileTextStyles.body, {
    colorClass: 'text-text-secondary',
  }),
);

/** Future projection card (`5723:20467` / `5723:20468`). */
export function ProjectionCard() {
  return (
    <View className="w-full gap-space-16 rounded-small-card border border-border-accent bg-bg-card p-space-16">
      <View className="w-full flex-row items-center gap-space-8">
        <Text className={titleClass}>₹151/day could grow to</Text>
        <Pressable
          accessibilityRole="button"
          className="shrink-0 flex-row items-center gap-1 rounded-[8px] border border-text-tertiary bg-buttons-secondary px-space-8 py-1"
          onPress={() => {}}
        >
          <ProjectionCalculator height={24} width={24} />
          <Text
            className={textStyleClassName(mobileTextStyles.body, {
              colorClass: 'text-text-primary',
            })}
            style={{ fontSize: 16, lineHeight: 24 }}
          >
            Calculator
          </Text>
        </Pressable>
      </View>

      <View className="w-full flex-row items-end gap-space-8">
        <Text
          className={textStyleClassName(mobileTextStyles.h1Numbers, {
            colorClass: 'text-text-highlighted-text',
          })}
        >
          ₹3.2Cr
        </Text>
        <Text
          className="font-mulish-extrabold"
          style={{
            ...textStyleProps(mobileTextStyles.tertiary),
            color: '#808080',
            lineHeight: 26,
          }}
        >
          in 30 years
        </Text>
      </View>

      <View className="w-full gap-space-8">
        {PROJECTION_NOTES.map((note) => (
          <Text key={note.text} className={noteTextClass}>
            <Text className={note.accentClass}>✦</Text>
            {note.text}
          </Text>
        ))}
      </View>

      <View className="h-px w-full bg-border-subtle" />

      <Text className={footerClass}>~15% p.a.* historical returns</Text>
    </View>
  );
}
