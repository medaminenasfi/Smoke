import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database, Json } from '@/types/database.types';

type StatisticsClient = SupabaseClient<Database>;

export type StatisticsPeriod = 'today' | 'week' | 'month' | 'allTime';

export type StatisticsSummary = {
  timezone: string;
  asOfDate: string;
  walletBalance: number;
  periods: Record<
    StatisticsPeriod,
    {
      cigarettes: number;
      spending: number;
      cigaretteDaysIncluded: number;
      spendingDaysIncluded: number;
      averageCigarettesPerDay: number | null;
      averageSpendingPerDay: number | null;
      estimatedCostPerCigarette: number | null;
    }
  >;
  dailyTrend: { date: string; cigarettes: number }[];
  monthlyTrend: { month: string; cigarettes: number }[];
  busiestHours: { hour: number; cigarettes: number }[];
};

export async function getStatistics(
  client: StatisticsClient,
): Promise<StatisticsSummary> {
  const { data, error } = await client.rpc('get_statistics');
  if (error) {
    throw new Error('Could not load your statistics. Please try again.');
  }

  return parseStatistics(data);
}

export function parseStatistics(value: Json): StatisticsSummary {
  const root = asRecord(value, 'statistics');
  const periods = asRecord(root.periods, 'periods');

  const parsedPeriods = {
    today: parsePeriod(periods.today, 'today'),
    week: parsePeriod(periods.week, 'week'),
    month: parsePeriod(periods.month, 'month'),
    allTime: parsePeriod(periods.allTime, 'all-time'),
  };
  const dailyTrend = parseChart(
    root.dailyTrend,
    'daily trend',
    (item) => ({
      date: asDate(item.date, 'daily trend date'),
      cigarettes: asCount(item.cigarettes, 'daily trend count'),
    }),
    30,
  );
  const monthlyTrend = parseChart(
    root.monthlyTrend,
    'monthly trend',
    (item) => ({
      month: asMonth(item.month),
      cigarettes: asCount(item.cigarettes, 'monthly trend count'),
    }),
    12,
  );
  const busiestHours = parseChart(
    root.busiestHours,
    'busiest hours',
    (item) => ({
      hour: asHour(item.hour),
      cigarettes: asCount(item.cigarettes, 'hourly trend count'),
    }),
    24,
  );

  if (
    busiestHours.length !== 24 ||
    busiestHours.some((item, index) => item.hour !== index)
  ) {
    throw new Error('Statistics response has an invalid hourly trend.');
  }

  return {
    timezone: asString(root.timezone, 'time zone'),
    asOfDate: asDate(root.asOfDate, 'report date'),
    walletBalance: asNonnegativeNumber(root.walletBalance, 'wallet balance'),
    periods: parsedPeriods,
    dailyTrend,
    monthlyTrend,
    busiestHours,
  };
}

function parsePeriod(value: Json | undefined, label: string) {
  const period = asRecord(value, `${label} period`);
  return {
    cigarettes: asCount(period.cigarettes, `${label} cigarette count`),
    spending: asNonnegativeNumber(period.spending, `${label} spending`),
    cigaretteDaysIncluded: asCount(
      period.cigaretteDaysIncluded,
      `${label} cigarette days`,
    ),
    spendingDaysIncluded: asCount(
      period.spendingDaysIncluded,
      `${label} spending days`,
    ),
    averageCigarettesPerDay: asNullableNumber(
      period.averageCigarettesPerDay,
      `${label} cigarette average`,
      true,
    ),
    averageSpendingPerDay: asNullableNumber(
      period.averageSpendingPerDay,
      `${label} spending average`,
      true,
    ),
    estimatedCostPerCigarette: asNullableNumber(
      period.estimatedCostPerCigarette,
      `${label} estimated cost`,
      true,
    ),
  };
}

function parseChart<T>(
  value: Json | undefined,
  label: string,
  parseItem: (item: Record<string, Json | undefined>) => T,
  maximumLength: number,
): T[] {
  if (!Array.isArray(value) || value.length > maximumLength) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }

  return value.map((entry) => parseItem(asRecord(entry, label)));
}

function asRecord(
  value: Json | undefined,
  label: string,
): Record<string, Json | undefined> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return value as Record<string, Json | undefined>;
}

function asString(value: Json | undefined, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return value;
}

function asFiniteNumber(value: Json | undefined, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return value;
}

function asNonnegativeNumber(value: Json | undefined, label: string): number {
  const amount = asFiniteNumber(value, label);
  if (amount < 0) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return amount;
}

function asCount(value: Json | undefined, label: string): number {
  const count = asFiniteNumber(value, label);
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return count;
}

function asNullableNumber(
  value: Json | undefined,
  label: string,
  nonnegative = false,
): number | null {
  if (value === null) {
    return null;
  }
  return nonnegative
    ? asNonnegativeNumber(value, label)
    : asFiniteNumber(value, label);
}

function asDate(value: Json | undefined, label: string): string {
  const date = asString(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Statistics response has an invalid ${label}.`);
  }
  return date;
}

function asMonth(value: Json | undefined): string {
  const month = asString(value, 'monthly trend month');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('Statistics response has an invalid monthly trend month.');
  }
  return month;
}

function asHour(value: Json | undefined): number {
  const hour = asCount(value, 'hour');
  if (hour > 23) {
    throw new Error('Statistics response has an invalid hour.');
  }
  return hour;
}
