const LETTER_VALUES: Record<string, number> = {
  '\u05d0': 1,
  '\u05d1': 2,
  '\u05d2': 3,
  '\u05d3': 4,
  '\u05d4': 5,
  '\u05d5': 6,
  '\u05d6': 7,
  '\u05d7': 8,
  '\u05d8': 9,
  '\u05d9': 10,
  '\u05db': 20,
  '\u05dc': 30,
  '\u05de': 40,
  '\u05e0': 50,
  '\u05e1': 60,
  '\u05e2': 70,
  '\u05e4': 80,
  '\u05e6': 90,
  '\u05e7': 100,
  '\u05e8': 200,
  '\u05e9': 300,
  '\u05ea': 400,
};

function sumHebrewLetters(value: string): number | null {
  let total = 0;
  for (const letter of value) {
    const letterValue = LETTER_VALUES[letter];
    if (!letterValue) return null;
    total += letterValue;
  }
  return total > 0 ? total : null;
}

export function parseHebrewNumeral(value: string, isYear = false): number | null {
  const normalized = value.trim().replace(/[\u05f3\u05f4'"`\s]/g, '');
  if (!normalized) return null;

  if (/^\d+$/.test(normalized)) {
    const numericValue = Number(normalized);
    return Number.isSafeInteger(numericValue) ? numericValue : null;
  }

  if (isYear) {
    const separatorIndex = value.search(/[\u05f3']/);
    if (separatorIndex > 0) {
      const thousands = sumHebrewLetters(value.slice(0, separatorIndex).replace(/[^\u05d0-\u05ea]/g, ''));
      const remainder = sumHebrewLetters(value.slice(separatorIndex + 1).replace(/[^\u05d0-\u05ea]/g, ''));
      if (thousands !== null && remainder !== null) return thousands * 1000 + remainder;
    }
  }

  return sumHebrewLetters(normalized);
}
