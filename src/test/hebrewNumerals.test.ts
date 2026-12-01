import { describe, expect, it } from 'vitest';
import { formatHebrewYear, gematriya } from '../utils/hebcal';
import { parseHebrewNumeral } from '../utils/hebrewNumerals';

describe('Hebrew numeral input', () => {
  it('formats Hebrew days and years for display', () => {
    expect(gematriya(21)).toBe('\u05db\u05f4\u05d0');
    expect(formatHebrewYear(5776)).toBe('\u05d4\u05f3\u05ea\u05e9\u05e2\u05f4\u05d5');
  });

  it('parses Hebrew and numeric day values', () => {
    expect(parseHebrewNumeral('\u05db\u05f4\u05d0')).toBe(21);
    expect(parseHebrewNumeral('21')).toBe(21);
  });

  it('parses Hebrew years with the thousands marker', () => {
    expect(parseHebrewNumeral('\u05d4\u05f3\u05ea\u05e9\u05e2\u05f4\u05d5', true)).toBe(5776);
    expect(parseHebrewNumeral('5776', true)).toBe(5776);
  });
});
