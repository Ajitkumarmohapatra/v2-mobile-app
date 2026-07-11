export function sanitizeOtpInputValue(value: string, length: number) {
  const safeLength = Math.max(1, Math.floor(length));
  return value.replace(/\D/g, '').slice(0, safeLength);
}

export function isOtpBoxActive(
  index: number,
  valueLength: number,
  isFocused: boolean,
  totalLength: number,
) {
  return (
    isFocused &&
    (index === valueLength ||
      (index === totalLength - 1 && valueLength >= totalLength))
  );
}

export function getOtpCompletionValue(value: string, length: number) {
  const sanitized = sanitizeOtpInputValue(value, length);
  return sanitized.length === Math.max(1, Math.floor(length))
    ? sanitized
    : null;
}
