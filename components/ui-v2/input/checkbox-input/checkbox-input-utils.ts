export function getNextCheckboxValue(checked: boolean) {
  return !checked;
}

export function getNextSelectedValues(activeValues: string[], value: string) {
  return activeValues.includes(value)
    ? activeValues.filter((activeValue) => activeValue !== value)
    : [...activeValues, value];
}

export function isCheckboxValueSelected(activeValues: string[], value: string) {
  return activeValues.includes(value);
}
