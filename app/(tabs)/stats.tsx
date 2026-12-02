import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/common';
import {
  type StatisticsPeriod,
  type StatisticsSummary,
} from '@/features/statistics/statistics-service';
import { useStatistics } from '@/features/statistics/use-statistics-query';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

const periodOptions: { key: StatisticsPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'allTime', label: 'All time' },
];

export default function StatsScreen() {
  const colors = useAppColors();
  const statistics = useStatistics();
  const [period, setPeriod] = useState<StatisticsPeriod>('today');

  return (
    <AppScreen
      title="Statistics"
      description="Your totals use your profile time zone. Spending is based on saved pack purchases; wallet top-ups are shown separately."
    >
      {statistics.isPending ? (
        <LoadingState label="Loading your statistics" />
      ) : null}
      {statistics.isError ? (
        <>
          <ErrorState
            title="Could not load statistics"
            message={statistics.error.message}
          />
          <AppButton
            label="Retry statistics"
            onPress={() => void statistics.refetch()}
          />
        </>
      ) : null}
      {statistics.data ? (
        <>
          <View
            accessibilityLabel="Statistics period"
            accessibilityRole="radiogroup"
            style={styles.periodSelector}
          >
            {periodOptions.map((option) => (
              <Pressable
                key={option.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: period === option.key }}
                onPress={() => setPeriod(option.key)}
                style={[
                  styles.periodOption,
                  {
                    backgroundColor:
                      period === option.key ? colors.primary : colors.surface,
                    borderColor:
                      period === option.key ? colors.primary : colors.border,
                  },
                ]}
              >
                <AppText
                  style={{
                    color:
                      period === option.key ? colors.background : colors.text,
                    fontWeight: '700',
                  }}
                >
                  {option.label}
                </AppText>
              </Pressable>
            ))}
          </View>
          <SummaryPanel data={statistics.data} period={period} />
          {statistics.data.periods[period].cigarettes === 0 &&
          statistics.data.periods[period].spending === 0 ? (
            <EmptyState
              title="No activity in this period"
              message="Confirmed smoke logs and completed pack purchases will appear here. Add a log or buy a pack to start building your history."
            />
          ) : null}
          <ChartPanel
            title="Cigarettes per day"
            description="Last 30 local calendar days"
            rows={statistics.data.dailyTrend.map((item) => ({
              label: item.date,
              value: item.cigarettes,
            }))}
          />
          <ChartPanel
            title="Monthly cigarette trend"
            description="Last 12 local calendar months"
            rows={statistics.data.monthlyTrend.map((item) => ({
              label: item.month,
              value: item.cigarettes,
            }))}
          />
          <ChartPanel
            title="Busiest hours"
            description="Local hours across the last 30 days"
            rows={statistics.data.busiestHours.map((item) => ({
              label: `${String(item.hour).padStart(2, '0')}:00`,
              value: item.cigarettes,
            }))}
          />
        </>
      ) : null}
    </AppScreen>
  );
}

function SummaryPanel({
  data,
  period,
}: {
  data: StatisticsSummary;
  period: StatisticsPeriod;
}) {
  const colors = useAppColors();
  const summary = data.periods[period];

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <AppText variant="heading">
        {periodOptions.find((option) => option.key === period)?.label}
      </AppText>
      <Metric label="Cigarettes" value={String(summary.cigarettes)} />
      <Metric
        label="Actual purchase spending"
        value={formatAmount(summary.spending)}
      />
      <Metric
        label="Average cigarettes per day"
        value={formatOptional(summary.averageCigarettesPerDay)}
      />
      <Metric
        label="Average spending per day"
        value={formatOptionalAmount(summary.averageSpendingPerDay)}
      />
      <Metric
        label="Estimated cost per purchased cigarette"
        value={formatOptionalAmount(summary.estimatedCostPerCigarette)}
      />
      <AppText style={{ color: colors.muted }}>
        Cost per cigarette is estimated from saved purchase prices and known
        pack sizes. Averages include every calendar day in the period through{' '}
        {data.asOfDate}; all-time averages start from the first recorded item.
      </AppText>
      <Metric
        label="Available wallet balance"
        value={formatAmount(data.walletBalance)}
      />
      <AppText style={{ color: colors.muted }}>
        Wallet balance is top-ups minus pack purchases. Top-ups are not counted
        as spending.
      </AppText>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <AppText style={{ fontWeight: '600' }}>{label}</AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

function ChartPanel({
  description,
  rows,
  title,
}: {
  description: string;
  rows: { label: string; value: number }[];
  title: string;
}) {
  const colors = useAppColors();
  const maximum = Math.max(1, ...rows.map((row) => row.value));

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <AppText variant="heading">{title}</AppText>
      <AppText style={{ color: colors.muted }}>{description}</AppText>
      <View accessibilityRole="summary" style={styles.chart}>
        {rows.map((row) => (
          <View
            key={row.label}
            accessible
            accessibilityLabel={`${row.label}: ${row.value} cigarettes`}
            style={styles.chartRow}
          >
            <AppText style={styles.chartLabel}>{row.label}</AppText>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[styles.barTrack, { backgroundColor: colors.background }]}
            >
              <View
                style={[
                  styles.bar,
                  {
                    backgroundColor: colors.primary,
                    width: `${(row.value / maximum) * 100}%`,
                  },
                ]}
              />
            </View>
            <AppText style={styles.chartValue}>{row.value}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

function formatAmount(value: number): string {
  return value.toFixed(2);
}

function formatOptional(value: number | null): string {
  return value === null ? 'Not available' : String(value);
}

function formatOptionalAmount(value: number | null): string {
  return value === null ? 'Not available' : formatAmount(value);
}

const styles = StyleSheet.create({
  periodSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  periodOption: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  metric: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'space-between',
  },
  chart: {
    gap: spacing.xs,
  },
  chartRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 32,
  },
  chartLabel: {
    fontSize: 13,
    width: 88,
  },
  barTrack: {
    borderRadius: 5,
    flex: 1,
    height: 14,
    overflow: 'hidden',
  },
  bar: {
    borderRadius: 5,
    height: '100%',
  },
  chartValue: {
    fontSize: 13,
    textAlign: 'right',
    width: 28,
  },
});
