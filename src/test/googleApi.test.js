import { describe, expect, it } from 'vitest';
import { buildSpecialDateMetadata, updateOriginalYearMetadata } from '../utils/googleApi';

describe('buildSpecialDateMetadata', () => {
  it('describes the fallback policy for 30 Cheshvan', () => {
    const result = buildSpecialDateMetadata({
      monthName: 'Cheshvan',
      day: 30,
      fallback: '29th',
    });

    expect(result).toContain('\u05ea\u05d0\u05e8\u05d9\u05da \u05de\u05d9\u05d5\u05d7\u05d3: \u05dc\u05f3 \u05d1\u05d7\u05e9\u05d5\u05d5\u05df');
    expect(result).toContain('\u05de\u05d5\u05e7\u05d3\u05dd \u05dc\u05db\u05f4\u05d8 \u05d1\u05d0\u05d5\u05ea\u05d5 \u05d7\u05d5\u05d3\u05e9');
  });

  it('describes the skip policy for 30 Adar I', () => {
    const result = buildSpecialDateMetadata({
      monthName: 'Adar I',
      day: 30,
      fallback: 'skip',
    });

    expect(result).toContain('\u05ea\u05d0\u05e8\u05d9\u05da \u05de\u05d9\u05d5\u05d7\u05d3: \u05dc\u05f3 \u05d1\u05d0\u05d3\u05e8 \u05d0\u05f3');
    expect(result).toContain('\u05d0\u05d5\u05ea\u05d4 \u05e9\u05e0\u05d4 \u05de\u05d3\u05d5\u05dc\u05d2\u05ea');
  });

  it('returns empty text for non-special dates', () => {
    expect(buildSpecialDateMetadata({
      monthName: 'Nisan',
      day: 30,
      fallback: '29th',
    })).toBe('');
  });
});

describe('updateOriginalYearMetadata', () => {
  it('updates the source year while preserving user notes and other metadata', () => {
    const description = [
      'Family notes',
      '',
      '---',
      '\u05e9\u05e0\u05ea \u05de\u05e7\u05d5\u05e8: \u05d4\u05f3\u05ea\u05e9\u05e2\u05f4\u05d5 - 5776',
      '\u05e0\u05d5\u05e6\u05e8 \u05e2"\u05d9 "\u05e2\u05d1\u05e8\u05d9 \u05dc\u05d9\u05d5\u05de\u05df - HebSync',
    ].join('\n');

    const updated = updateOriginalYearMetadata(description, 5787);

    expect(updated).toContain('Family notes');
    expect(updated).toContain('\u05d4\u05f3\u05ea\u05e9\u05e4\u05f4\u05d6 - 5787');
    expect(updated).not.toContain('5776');
    expect(updated).toContain('HebSync');
  });
});
