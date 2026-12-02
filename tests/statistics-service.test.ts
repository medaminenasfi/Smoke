import {
  parseStatistics,
  type StatisticsSummary,
} from '../src/features/statistics/statistics-service';

function createStatistics(): StatisticsSummary {
  return {
    timezone: 'Africa/Tunis',
    asOfDate: '2026-12-01',
    walletBalance: 15,
    periods: {
      today: {
        cigarettes: 2,
        spending: 0,
        cigaretteDaysIncluded: 1,
        spendingDaysIncluded: 1,
        averageCigarettesPerDay: 2,
        averageSpendingPerDay: 0,
        estimatedCostPerCigarette: null,
      },
      week: {
        cigarettes: 2,
        spending: 10,
        cigaretteDaysIncluded: 2,
        spendingDaysIncluded: 2,
        averageCigarettesPerDay: 1,
        averageSpendingPerDay: 5,
        estimatedCostPerCigarette: 0.5,
      },
      month: {
        cigarettes: 2,
        spending: 10,
        cigaretteDaysIncluded: 2,
        spendingDaysIncluded: 2,
        averageCigarettesPerDay: 1,
        averageSpendingPerDay: 5,
        estimatedCostPerCigarette: 0.5,
      },
      allTime: {
        cigarettes: 2,
        spending: 10,
        cigaretteDaysIncluded: 2,
        spendingDaysIncluded: 2,
        averageCigarettesPerDay: 1,
        averageSpendingPerDay: 5,
        estimatedCostPerCigarette: 0.5,
      },
    },
    dailyTrend: [{ date: '2026-12-01', cigarettes: 2 }],
    monthlyTrend: [{ month: '2026-12', cigarettes: 2 }],
    busiestHours: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      cigarettes: hour === 8 ? 2 : 0,
    })),
  };
}

describe('statistics response validation', () => {
  it('accepts a valid response with null estimates and bounded charts', () => {
    expect(parseStatistics(createStatistics())).toEqual(createStatistics());
  });

  it('rejects invalid counts and chart sizes instead of rendering malformed data', () => {
    const invalidCount = createStatistics();
    invalidCount.periods.today.cigarettes = -1;
    expect(() => parseStatistics(invalidCount)).toThrow(
      'invalid today cigarette count',
    );

    const oversizedChart = createStatistics();
    oversizedChart.dailyTrend = Array.from({ length: 31 }, (_, index) => ({
      date: `2026-11-${String(index + 1).padStart(2, '0')}`,
      cigarettes: 0,
    }));
    expect(() => parseStatistics(oversizedChart)).toThrow(
      'invalid daily trend',
    );
  });

  it('rejects missing hourly buckets and out-of-range hours', () => {
    const missingHour = createStatistics();
    missingHour.busiestHours.pop();
    expect(() => parseStatistics(missingHour)).toThrow('invalid hourly trend');

    const invalidHour = createStatistics();
    invalidHour.busiestHours[0].hour = 24;
    expect(() => parseStatistics(invalidHour)).toThrow('invalid hour');
  });
});
