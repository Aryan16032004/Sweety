const {
  isLeapYear,
  getDaysInMonth,
  getDailyRange,
  getMonthToDateRange,
  getMonthlyRange,
} = require('../utils/dateRanges');

describe('dateRanges pure functions', () => {
  describe('isLeapYear', () => {
    it('identifies leap years including century rules', () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2025)).toBe(false);
      expect(isLeapYear(2000)).toBe(true);
      expect(isLeapYear(1900)).toBe(false);
      expect(isLeapYear(2100)).toBe(false);
    });
  });

  describe('getDaysInMonth', () => {
    it('handles 28, 29, 30, and 31 day months', () => {
      expect(getDaysInMonth(2026, 1)).toBe(31);
      expect(getDaysInMonth(2025, 2)).toBe(28);
      expect(getDaysInMonth(2024, 2)).toBe(29);
      expect(getDaysInMonth(2026, 4)).toBe(30);
      expect(getDaysInMonth(2026, 12)).toBe(31);
    });
  });

  describe('getDailyRange', () => {
    it('returns D to D', () => {
      expect(getDailyRange('2026-12-03')).toEqual({
        from: '2026-12-03',
        to: '2026-12-03',
      });
    });
  });

  describe('getMonthToDateRange', () => {
    it('returns 1st of month to D', () => {
      expect(getMonthToDateRange('2026-12-03')).toEqual({
        from: '2026-12-01',
        to: '2026-12-03',
      });
    });

    it('handles the 1st day of the month', () => {
      expect(getMonthToDateRange('2026-01-01')).toEqual({
        from: '2026-01-01',
        to: '2026-01-01',
      });
    });
  });

  describe('getMonthlyRange (previous whole month)', () => {
    it('rolls back from January to December of the previous year', () => {
      expect(getMonthlyRange('2026-01-15')).toEqual({
        from: '2025-12-01',
        to: '2025-12-31',
      });
    });

    it('handles February in a leap year (29 days)', () => {
      expect(getMonthlyRange('2024-03-10')).toEqual({
        from: '2024-02-01',
        to: '2024-02-29',
      });
    });

    it('handles February in a non-leap year (28 days)', () => {
      expect(getMonthlyRange('2025-03-10')).toEqual({
        from: '2025-02-01',
        to: '2025-02-28',
      });
    });

    it('handles century non-leap year (2100) and leap year (2000)', () => {
      expect(getMonthlyRange('2100-03-01')).toEqual({
        from: '2100-02-01',
        to: '2100-02-28',
      });
      expect(getMonthlyRange('2000-03-01')).toEqual({
        from: '2000-02-01',
        to: '2000-02-29',
      });
    });

    it('handles 30-day and 31-day previous months', () => {
      expect(getMonthlyRange('2026-05-20')).toEqual({
        from: '2026-04-01',
        to: '2026-04-30',
      });
      expect(getMonthlyRange('2026-08-05')).toEqual({
        from: '2026-07-01',
        to: '2026-07-31',
      });
    });

    it('throws on invalid calendar dates', () => {
      expect(() => getMonthlyRange('2025-02-29')).toThrow();
      expect(() => getMonthlyRange('not-a-date')).toThrow();
    });
  });
});
