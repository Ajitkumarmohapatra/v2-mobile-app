import { TextInput } from '@/components/ui-v2/input/text-input';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Text as SvgText } from 'react-native-svg';
import {
  SIGNATURE_FACES,
  SIGNATURE_INK,
  type SignatureStyleFace,
} from './constants';
import {
  SignatureRaster,
  type SignatureRasterHandle,
} from './signature-raster';
import { BASELINE_RATIO, SignatureSheet } from './signature-sheet';

const STYLE_ASPECT_RATIO = 16 / 8;
const RASTER_WIDTH = 1000;
const RASTER_HEIGHT = Math.round(RASTER_WIDTH / STYLE_ASPECT_RATIO);

const FONT_RATIO = 0.13;

interface StyleTabProps {
  name: string;
  onNameChange: (value: string) => void;
  face: SignatureStyleFace;
  onFaceChange: (face: SignatureStyleFace) => void;

  locked: boolean;
}

function StyleCard({
  face,
  name,
  selected,
  onPress,
}: {
  face: SignatureStyleFace;
  name: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`items-center justify-center rounded-xl bg-neutrals-white px-3 py-5 ${
        selected
          ? 'border-2 border-border-accent'
          : 'border border-border-input'
      }`}

      style={{ width: '48%' }}
      onPress={onPress}
    >
      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.4}
        numberOfLines={1}
        style={{
          fontFamily: face.family,
          fontSize: 24 * face.scale,
          lineHeight: 36,
          color: SIGNATURE_INK,
        }}
      >
        {name}
      </Text>
    </Pressable>
  );
}

export const StyleTab = forwardRef<SignatureRasterHandle, StyleTabProps>(
  function StyleTab({ name, onNameChange, face, onFaceChange, locked }, ref) {
    const rasterRef = useRef<SignatureRasterHandle>(null);
    const [sheetWidth, setSheetWidth] = useState(0);

    useImperativeHandle(ref, () => ({
      capture: () =>
        rasterRef.current?.capture() ?? Promise.reject(new Error('NO_RASTER')),
    }));

    const trimmed = name.trim();

    return (
      <View className="gap-5">
        <SignatureSheet
          aspectRatio={STYLE_ASPECT_RATIO}
          onLayout={(width) => setSheetWidth(width)}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              height: `${BASELINE_RATIO * 100}%`,
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingHorizontal: 40,
            }}
          >
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{
                fontFamily: face.family,
                fontSize: (sheetWidth || 320) * FONT_RATIO * face.scale,
                lineHeight: (sheetWidth || 320) * FONT_RATIO * 1.1,
                color: SIGNATURE_INK,

                marginBottom: -(sheetWidth || 320) * FONT_RATIO * 0.26,
              }}
            >
              {trimmed}
            </Text>
          </View>
        </SignatureSheet>

        {locked ? (
          <View className="gap-1 rounded-xl bg-bg-surface-alt px-4 py-3">
            <Text className="font-mulish text-mobile-secondary-text text-text-secondary">
              Your name
            </Text>
            <Text className="font-mulish-bold text-mobile-body-text text-text-primary">
              {trimmed}
            </Text>
            <Text className="font-mulish text-mobile-secondary-text text-text-tertiary">
              Taken from your PAN, so it matches your KYC form.
            </Text>
          </View>
        ) : (
          <TextInput
            autoCapitalize="words"
            label="Your name"
            maxLength={40}
            placeholder="Type your full name"
            value={name}
            onChangeText={onNameChange}
          />
        )}

        <View className="gap-3">
          <Text className="font-mulish text-mobile-body-text leading-[150%] text-text-secondary">
            Pick a style
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {SIGNATURE_FACES.map((option) => (
              <StyleCard
                key={option.id}
                face={option}
                name={trimmed}
                selected={option.id === face.id}
                onPress={() => onFaceChange(option)}
              />
            ))}
          </View>
        </View>

        <SignatureRaster
          ref={rasterRef}
          viewBoxHeight={RASTER_HEIGHT}
          viewBoxWidth={RASTER_WIDTH}
        >
          <SvgText
            fill={SIGNATURE_INK}
            fontFamily={face.family}
            fontSize={RASTER_WIDTH * FONT_RATIO * face.scale}
            textAnchor="middle"
            x={RASTER_WIDTH / 2}
            y={RASTER_HEIGHT * BASELINE_RATIO}
          >
            {trimmed}
          </SvgText>
        </SignatureRaster>
      </View>
    );
  },
);
