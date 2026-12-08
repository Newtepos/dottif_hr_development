import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dateIn, startOfDayIn } from './today.js';

describe('date helpers', () => {
  it('adds months and clamps to the end of the month', () => {
    expect(addMonths('2026-12-08', 1)).toBe('2027-01-08');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });
  it('adds days across years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('finds midnight in a time zone', () => {
    expect(startOfDayIn('2027-01-09', 'Asia/Bangkok').toISOString()).toBe('2027-01-08T17:00:00.000Z');
    expect(startOfDayIn('2027-07-01', 'Europe/London').toISOString()).toBe('2027-06-30T23:00:00.000Z');
    expect(dateIn(new Date('2027-01-08T16:59:59Z'), 'Asia/Bangkok')).toBe('2027-01-08');
  });
});
