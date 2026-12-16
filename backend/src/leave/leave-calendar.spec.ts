import { annualEntitlement, completedYearsOfService, countLeaveDays, LeaveDateError, parseDate } from './leave-calendar.js';

const none = new Set<string>();
const count = (startDate: string, endDate: string, startPortion = 'FULL_DAY', endPortion = 'FULL_DAY', holidays = none) =>
  countLeaveDays({ startDate, endDate, startPortion: startPortion as never, endPortion: endPortion as never, holidays });

describe('countLeaveDays', () => {
  it('counts a single full day, morning and afternoon', () => {
    expect(count('2026-12-07', '2026-12-07').totalDays).toBe(1); // Monday
    expect(count('2026-12-07', '2026-12-07', 'MORNING').totalDays).toBe(0.5);
    expect(count('2026-12-07', '2026-12-07', 'AFTERNOON').totalDays).toBe(0.5);
  });

  it('counts an hourly request as 0 days and allows it on a single day only', () => {
    expect(count('2026-12-07', '2026-12-07', 'HOURS', 'HOURS').totalDays).toBe(0);
    expect(() => count('2026-12-07', '2026-12-08', 'HOURS', 'FULL_DAY')).toThrow(LeaveDateError);
    expect(() => count('2026-12-07', '2026-12-08', 'FULL_DAY', 'HOURS')).toThrow(LeaveDateError);
  });

  it('skips weekends inside a range', () => {
    // Fri 4 Dec to Tue 8 Dec 2026 = Fri, Mon, Tue
    expect(count('2026-12-04', '2026-12-08').totalDays).toBe(3);
  });

  it('skips public holidays', () => {
    const holidays = new Set(['2026-12-07']);
    expect(count('2026-12-04', '2026-12-08', 'FULL_DAY', 'FULL_DAY', holidays).totalDays).toBe(2);
  });

  it('supports starting in the afternoon and ending in the morning', () => {
    expect(count('2026-12-07', '2026-12-09', 'AFTERNOON', 'MORNING').totalDays).toBe(2);
    expect(count('2026-12-07', '2026-12-08', 'AFTERNOON', 'FULL_DAY').totalDays).toBe(1.5);
  });

  it('splits a request across 1 January by leave year', () => {
    // Wed 30 Dec 2026 to Mon 4 Jan 2027: 30, 31 Dec + 1 Jan (Fri), 4 Jan (Mon)
    const r = count('2026-12-30', '2027-01-04');
    expect(r.byYear).toEqual({ 2026: 2, 2027: 2 });
    expect(r.totalDays).toBe(4);
  });

  it('rejects invalid combinations', () => {
    expect(() => count('2026-12-08', '2026-12-07')).toThrow(LeaveDateError);
    expect(() => count('2026-12-05', '2026-12-05')).toThrow('weekend'); // Saturday
    expect(() => count('2026-12-07', '2026-12-08', 'MORNING')).toThrow(LeaveDateError);
    expect(() => count('2026-12-07', '2026-12-08', 'FULL_DAY', 'AFTERNOON')).toThrow(LeaveDateError);
    expect(() => count('2026-01-05', '2027-03-01')).toThrow('one year');
  });
});

describe('annualEntitlement', () => {
  it('prorates the joining year from the joining month (proposal example: July = 3 days)', () => {
    expect(annualEntitlement(parseDate('2026-07-15'), 2026)).toBe(3);
    expect(annualEntitlement(parseDate('2026-01-31'), 2026)).toBe(6);
    expect(annualEntitlement(parseDate('2026-12-01'), 2026)).toBe(0); // 6 x 1 / 12 = 0.5 -> 0
    expect(annualEntitlement(parseDate('2026-11-01'), 2026)).toBe(1);
  });

  it('gives 6 days under 3 years and 8 days from 3 full years on 1 January', () => {
    expect(annualEntitlement(parseDate('2024-02-10'), 2026)).toBe(6);
    expect(annualEntitlement(parseDate('2023-01-01'), 2026)).toBe(8); // exactly 3 years on 1 Jan 2026
    expect(annualEntitlement(parseDate('2023-01-02'), 2026)).toBe(6); // completes 3 years mid-2026: no mid-year change
    expect(annualEntitlement(parseDate('2023-01-02'), 2027)).toBe(8);
  });

  it('gives nothing before the employee starts', () => {
    expect(annualEntitlement(parseDate('2027-03-01'), 2026)).toBe(0);
  });

  it('counts completed years of service', () => {
    expect(completedYearsOfService(parseDate('2021-06-01'), parseDate('2026-01-01'))).toBe(4);
    expect(completedYearsOfService(parseDate('2026-06-01'), parseDate('2026-01-01'))).toBe(0);
  });
});
