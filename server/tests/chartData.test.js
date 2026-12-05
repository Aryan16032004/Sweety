const { buildChartData } = require('../utils/chartData');

describe('buildChartData pure function', () => {
  it('builds 31 entries for a normal month and maps all 4 slots', () => {
    const data = buildChartData(2026, 10, [
      { reading_date: '2026-10-01', slot: 'Morning (fasting)', value: 110 },
      { reading_date: '2026-10-01', slot: 'After breakfast', value: 150 },
      { reading_date: '2026-10-01', slot: 'After dinner', value: 140 },
      { reading_date: '2026-10-31', slot: 'After lunch', value: 162 },
    ]);

    expect(data).toHaveLength(31);
    expect(data[0]).toEqual({
      day: 1,
      date: '2026-10-01',
      morning: 110,
      afterBreakfast: 150,
      afterLunch: null,
      afterDinner: 140,
    });
    expect(data[1]).toEqual({
      day: 2,
      date: '2026-10-02',
      morning: null,
      afterBreakfast: null,
      afterLunch: null,
      afterDinner: null,
    });
    expect(data[30]).toEqual({
      day: 31,
      date: '2026-10-31',
      morning: null,
      afterBreakfast: null,
      afterLunch: 162,
      afterDinner: null,
    });
  });

  it('handles leap-year February (29 days) and non-leap February (28 days)', () => {
    const leapFeb = buildChartData(2024, 2, [
      { reading_date: '2024-02-29', slot: 'Morning (fasting)', value: 98 },
    ]);

    expect(leapFeb).toHaveLength(29);
    expect(leapFeb[28]).toEqual({
      day: 29,
      date: '2024-02-29',
      morning: 98,
      afterBreakfast: null,
      afterLunch: null,
      afterDinner: null,
    });

    const normalFeb = buildChartData(2025, 2, []);
    expect(normalFeb).toHaveLength(28);
    expect(normalFeb[27].date).toBe('2025-02-28');
  });

  it('keeps unfilled slots as null (never 0) on partially filled days', () => {
    const data = buildChartData(2026, 4, [
      { reading_date: '2026-04-15', slot: 'After lunch', value: 145 },
    ]);

    expect(data).toHaveLength(30);
    expect(data[14]).toEqual({
      day: 15,
      date: '2026-04-15',
      morning: null,
      afterBreakfast: null,
      afterLunch: 145,
      afterDinner: null,
    });
  });

  it('returns all null slot values for every day in an empty month', () => {
    const data = buildChartData(2026, 12, []);

    expect(data).toHaveLength(31);
    for (let i = 0; i < data.length; i += 1) {
      expect(data[i].day).toBe(i + 1);
      expect(data[i].morning).toBeNull();
      expect(data[i].afterBreakfast).toBeNull();
      expect(data[i].afterLunch).toBeNull();
      expect(data[i].afterDinner).toBeNull();
    }
  });
});
