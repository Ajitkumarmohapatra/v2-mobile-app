import type { ImageProps } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { cn } from '@/lib/utils';

import { Image } from '../nativewind-image';

type BaseImageProps = Omit<ImageProps, 'className' | 'contentFit' | 'style'> & {
  imageClassName?: string;
  imageStyle?: ImageProps['style'];
};

export type IconImageSize = 'sm' | 'md' | 'lg' | 'avatar';

const iconSizeClass: Record<IconImageSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  avatar: 'h-12 w-12',
};

/** Bounded icon/avatar media that never competes with an adjacent text column. */
export function IconImage({
  imageClassName,
  imageStyle,
  size = 'md',
  ...imageProps
}: BaseImageProps & { size?: IconImageSize }) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      className={cn('shrink-0', iconSizeClass[size], imageClassName)}
      contentFit="contain"
      style={imageStyle}
      {...imageProps}
    />
  );
}

export interface IllustrationImageProps extends BaseImageProps {
  /** Intrinsic width / height. Required so layout is known before loading. */
  aspectRatio: number;
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Fluid illustration whose container controls size and preserves its ratio. */
export function IllustrationImage({
  aspectRatio,
  containerClassName,
  containerStyle,
  imageClassName,
  imageStyle,
  ...imageProps
}: IllustrationImageProps) {
  return (
    <View
      className={cn(
        'w-full max-w-illustration shrink-0 self-center overflow-hidden',
        containerClassName,
      )}
      style={[{ aspectRatio }, containerStyle]}
    >
      <Image
        accessibilityIgnoresInvertColors
        className={cn('h-full w-full', imageClassName)}
        contentFit="contain"
        style={imageStyle}
        {...imageProps}
      />
    </View>
  );
}

/** Full-bleed media. Keep readable overlays in a separate safe-area layer. */
export function HeroImage({
  contentPosition = 'center',
  imageClassName,
  imageStyle,
  ...imageProps
}: BaseImageProps) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      className={cn('absolute inset-0 h-full w-full', imageClassName)}
      contentFit="cover"
      contentPosition={contentPosition}
      style={imageStyle}
      {...imageProps}
    />
  );
}
