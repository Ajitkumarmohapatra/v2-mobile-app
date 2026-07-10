import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Figma `5298:23438` frame — 844px tall including `pt-[55px]`. */
const DESIGN_FRAME_HEIGHT = 844;
/** Figma `5298:23441` — Body Container height. */
const BODY_BAND_HEIGHT = 446;

export interface EnterMobilePageProps extends ViewProps {
  logo: ReactNode;
  footer: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * BM Design Enter Mobile shell (`5298:23438`):
 * logo → 446px body band (content top-aligned) → footer, with `justify-between`.
 */
export function EnterMobilePage({
  logo,
  footer,
  children,
  className,
  ...viewProps
}: EnterMobilePageProps) {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, 55);
  const bottomPad = Math.max(insets.bottom, 32);

  const shellStyle: ViewStyle =
    Platform.OS === 'web'
      ? { height: DESIGN_FRAME_HEIGHT, maxHeight: '100%' }
      : { flex: 1 };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className={cn('flex-1 items-center bg-bg-page', className)}
      {...viewProps}
    >
      <View
        className="w-full max-w-[390px] flex-col justify-between bg-bg-page"
        style={{ ...shellStyle, paddingTop: topPad }}
      >
        <View className="w-full shrink-0 items-center">{logo}</View>

        <View
          className="w-full shrink-0 justify-start px-space-16"
          style={{ minHeight: BODY_BAND_HEIGHT }}
        >
          <View className="w-full gap-space-24">{children}</View>
        </View>

        <View
          className="w-full shrink-0 gap-space-16 px-space-16 pt-space-16"
          style={{ paddingBottom: bottomPad }}
        >
          {footer}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
