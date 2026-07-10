import { fontFamilies } from '@/lib/theme';
import { Text } from 'react-native';

/** App copy — BM Design SIP heading (`5126:29916`). */
export function CreateSipHeading() {
  return (
    <Text
      className="text-text-primary"
      style={{
        fontFamily: fontFamilies.denton.medium,
        fontSize: 32,
        lineHeight: 38.4,
      }}
    >
      Start your{' '}
      <Text className="text-brand-secondary" style={{ fontStyle: 'italic' }}>
        SIP
      </Text>
    </Text>
  );
}
