export function countChar(str: string, char: string) {
  let result = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === char) {
      result++;
    }
  }
  return result;
}
export function parseNumber(value: string) {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return null;
  }
  let cleanedValue = value.replace(/[^,\.\d-]/g, '');
  if (countChar(cleanedValue, ',') > 1) {
    cleanedValue = cleanedValue.replace(/,/g, '');
  }
  if (countChar(cleanedValue, '.') > 1) {
    cleanedValue = cleanedValue.replace(/\./g, '');
  }
  // One comma before exactly three digits separates thousands, unless the number starts with 0 as in 0,125
  if (/^-?[1-9]\d{0,2},\d{3}$/.test(cleanedValue)) {
    return Number(cleanedValue.replace(',', ''));
  }
  const parts = cleanedValue.split(/[,\.]/);
  if (parts.length === 1) {
    return Number(cleanedValue);
  }
  return Number(`${parts.slice(0, -1).join('')}.${parts.slice(-1)[0]}`);
}

export function formatNumber(n: number | null) {
  if (n === null) {
    return '';
  }
  return toPlainNumber(n);
}

/** All digits of a number: `toString` writes very small and very large ones like 4.9e-7, which can't be parsed back */
export function toPlainNumber(n: number) {
  const text = n.toString();
  return text.includes('e') ? n.toLocaleString('en-US', { useGrouping: false, maximumSignificantDigits: 17 }) : text;
}
