import { Fragment } from 'react';
import { Text } from 'react-native';

const NUMERIC_SOURCE = String.raw`(?:[₹$€£]\s?)?[+\-−]?\d+(?:[.,:]\d+)*\s?%?`;

const NUMERIC_SPLIT = new RegExp(`(${NUMERIC_SOURCE})`, 'g');
const NUMERIC_EXACT = new RegExp(`^${NUMERIC_SOURCE}$`);

/** Split a label into its numeric runs and the prose between them. */
export function splitNumerals(
  value: string,
): { text: string; numeric: boolean }[] {
  return value
    .split(NUMERIC_SPLIT)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, numeric: NUMERIC_EXACT.test(part) }));
}

export interface NumeralsProps {
  children: string;
  /** Mono face for the digits — pass a weight that matches the surrounding text. */
  className?: string;
}

export function Numerals({
  children,
  className = 'font-mulish',
}: NumeralsProps) {
  return (
    <>
      {splitNumerals(children).map((part, index) =>
        part.numeric ? (
          <Text key={index} className={className}>
            {part.text}
          </Text>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}
