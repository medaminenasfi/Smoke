import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/common';
import { useAuth } from '@/features/auth/AuthProvider';
import { createRequestId } from '@/features/brands/brand-service';
import type { Brand } from '@/features/brands/brand-service';
import { useBrandList } from '@/features/brands/use-brand-queries';
import type { PackItem } from '@/features/packs/pack-service';
import { usePackOverview } from '@/features/packs/use-pack-queries';
import { PaceTimerCard } from '@/features/smoke/PaceTimerCard';
import { formatTurboTimeRemaining } from '@/features/turbo/turbo-service';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { formatElapsedSince, type SmokeHistoryItem } from './smoke-service';
import {
  useDashboardSummary,
  useLogCigarette,
  useSmokeHistory,
} from './use-smoke-queries';

type SmokeSource =
  | { type: 'pack'; id: string; label: string }
  | { type: 'friend'; brandId: string | null; label: string };
type SmokeSourceKind = 'pack' | 'friend';

type PendingLog = SmokeSource & { requestId: string };

export function DashboardScreen() {
  const { session } = useAuth();
  return (
    <DashboardContent
      key={session?.user.id ?? 'signed-out'}
      userId={session?.user.id ?? null}
    />
  );
}

function DashboardContent({ userId }: { userId: string | null }) {
  const colors = useAppColors();
  const summary = useDashboardSummary();
  const overview = usePackOverview();
  const brands = useBrandList();
  const history = useSmokeHistory();
  const logMutation = useLogCigarette();
  const [selectedSource, setSelectedSource] = useState<SmokeSource | null>(
    null,
  );
  const [sourceKind, setSourceKind] = useState<SmokeSourceKind | null>(null);
  const [isChoosingSource, setIsChoosingSource] = useState(false);
  const [pendingLog, setPendingLog] = useState<PendingLog | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const activePacks = useMemo(
    () =>
      overview.data?.packs.filter(
        (pack) => pack.status === 'active' && pack.cigarettes_remaining > 0,
      ) ?? [],
    [overview.data?.packs],
  );
  const activePack =
    activePacks.find((pack) => pack.id === overview.data?.activePackId) ?? null;
  const currentSource =
    selectedSource?.type === 'pack' &&
    !activePacks.some((pack) => pack.id === selectedSource.id)
      ? null
      : selectedSource;
  const currentPendingLog =
    pendingLog?.type === 'pack' &&
    !activePacks.some((pack) => pack.id === pendingLog.id)
      ? null
      : pendingLog;

  const selectSource = (source: SmokeSource) => {
    setSourceKind(source.type);
    setSelectedSource(source);
    setPendingLog(null);
    setFeedback(null);
    setLogError(null);
  };

  const chooseSourceKind = (kind: SmokeSourceKind) => {
    setSourceKind(kind);
    setSelectedSource(null);
    setPendingLog(null);
    setFeedback(null);
    setLogError(null);
  };

  const prepareLog = () => {
    if (!currentSource || currentPendingLog) {
      return;
    }
    setFeedback(null);
    setLogError(null);
    setPendingLog({ ...currentSource, requestId: createRequestId() });
  };

  const confirmLog = async () => {
    if (!currentPendingLog || logMutation.isPending) {
      return;
    }

    setLogError(null);
    try {
      await logMutation.mutateAsync({
        requestId: currentPendingLog.requestId,
        source:
          currentPendingLog.type === 'pack'
            ? { type: 'pack', packId: currentPendingLog.id }
            : { type: 'friend', brandId: currentPendingLog.brandId },
      });
      setFeedback(`Cigarette recorded from ${currentPendingLog.label}.`);
      setPendingLog(null);
      setSelectedSource(null);
      setIsChoosingSource(false);
    } catch (error) {
      setLogError(
        error instanceof Error
          ? error.message
          : 'Could not record cigarette. Please retry.',
      );
    }
  };

  const clearPendingLog = () => {
    if (logMutation.isPending) {
      return;
    }
    setPendingLog(null);
    setLogError(null);
    setIsChoosingSource(true);
  };

  const isLoading = summary.isPending || overview.isPending;
  const hasDashboardError = summary.isError || overview.isError;
  const isTurboActive =
    summary.data?.activeTurbo !== null &&
    summary.data?.activeTurbo !== undefined &&
    Date.parse(summary.data.activeTurbo.cooldownEndsAt) > now.getTime();
  const loadMoreError = history.isFetchNextPageError
    ? 'Could not load additional smoke history. Please retry.'
    : null;

  return (
    <AppScreen
      title="Today"
      description="Record cigarettes honestly and see your current pattern."
    >
      {isLoading ? <LoadingState label="Loading your dashboard" /> : null}
      {summary.isError ? (
        <ErrorState
          title="Could not load today's summary"
          message={summary.error.message}
        />
      ) : null}
      {overview.isError ? (
        <ErrorState
          title="Could not load your packs"
          message={overview.error.message}
        />
      ) : null}
      {hasDashboardError ? (
        <AppButton
          label="Retry dashboard"
          onPress={() => {
            void summary.refetch();
            void overview.refetch();
          }}
        />
      ) : null}

      <Panel title="Log a cigarette">
        <AppText style={{ color: colors.muted }}>
          Tap once, choose where it came from, then confirm.
        </AppText>
        {!isChoosingSource && !currentPendingLog ? (
          <AppButton
            label="I smoked"
            icon="add-circle-outline"
            onPress={() => {
              setFeedback(null);
              setLogError(null);
              setSelectedSource(null);
              setSourceKind(null);
              setIsChoosingSource(true);
            }}
          />
        ) : null}
        {isChoosingSource && !currentPendingLog ? (
          <View style={styles.feedbackGroup}>
            <AppText variant="heading">Choose where it came from</AppText>
            <View style={styles.sourceKindList}>
              <SourceKindChoice
                icon="cube-outline"
                label="My pack"
                selected={sourceKind === 'pack'}
                onPress={() => chooseSourceKind('pack')}
              />
              <SourceKindChoice
                icon="people-outline"
                label="From a friend"
                selected={sourceKind === 'friend'}
                onPress={() => chooseSourceKind('friend')}
              />
            </View>

            {sourceKind === 'pack' ? (
              <View style={styles.sourceList}>
                <AppText style={{ color: colors.muted }}>
                  Choose one of your purchased packs. One cigarette will be
                  deducted after confirmation.
                </AppText>
                {overview.isPending ? (
                  <LoadingState label="Loading your packs" />
                ) : overview.isError ? (
                  <ErrorState
                    title="Could not load your packs"
                    message={overview.error.message}
                  />
                ) : activePacks.length === 0 ? (
                  <>
                    <EmptyState
                      title="You don’t have an active pack"
                      message="Buy a pack to track it here, or choose From a friend."
                    />
                    <AppButton
                      label="Buy a pack"
                      icon="cart-outline"
                      href="/packs"
                    />
                  </>
                ) : (
                  activePacks.map((pack) => (
                    <SourceChoice
                      key={pack.id}
                      label={`${getPackLabel(pack)} · ${pack.cigarettes_remaining} left`}
                      selected={
                        currentSource?.type === 'pack' &&
                        currentSource.id === pack.id
                      }
                      onPress={() =>
                        selectSource({
                          type: 'pack',
                          id: pack.id,
                          label: `your ${getPackLabel(pack)} pack`,
                        })
                      }
                    />
                  ))
                )}
              </View>
            ) : null}

            {sourceKind === 'friend' ? (
              <View style={styles.sourceList}>
                <AppText style={{ color: colors.muted }}>
                  Pick a brand if you know it, or choose Brand unknown.
                </AppText>
                <SourceChoice
                  label="Brand unknown"
                  selected={
                    currentSource?.type === 'friend' &&
                    currentSource.brandId === null
                  }
                  onPress={() =>
                    selectSource({
                      type: 'friend',
                      brandId: null,
                      label: 'a friend',
                    })
                  }
                />
                {brands.isPending ? (
                  <LoadingState label="Loading brands" />
                ) : null}
                {brands.isError ? (
                  <View style={styles.feedbackGroup}>
                    <ErrorState
                      title="Could not load brands"
                      message={brands.error.message}
                    />
                    <AppButton
                      label="Retry brands"
                      onPress={() => void brands.refetch()}
                    />
                  </View>
                ) : null}
                {brands.data?.map((brand) => (
                  <SourceChoice
                    key={brand.id}
                    label={brand.name}
                    selected={
                      currentSource?.type === 'friend' &&
                      currentSource.brandId === brand.id
                    }
                    onPress={() =>
                      selectSource({
                        type: 'friend',
                        brandId: brand.id,
                        label: `a friend · ${brand.name}`,
                      })
                    }
                  />
                ))}
              </View>
            ) : null}
            <AppButton
              label={
                currentSource
                  ? `Review · ${currentSource.label}`
                  : 'Choose a source and item first'
              }
              onPress={prepareLog}
              disabled={!currentSource || logMutation.isPending}
            />
            <AppButton
              label="Cancel"
              onPress={() => {
                setSelectedSource(null);
                setSourceKind(null);
                setIsChoosingSource(false);
              }}
            />
          </View>
        ) : null}
        {feedback ? (
          <AppText accessibilityRole="status" style={{ color: colors.primary }}>
            {feedback}
          </AppText>
        ) : null}
        {currentPendingLog ? (
          <View style={styles.confirmation}>
            <AppText variant="heading">Confirm cigarette</AppText>
            <AppText>
              Record one cigarette from {currentPendingLog.label}?
              {currentPendingLog.type === 'pack'
                ? ' One cigarette will be deducted from this pack.'
                : ' Your pack and wallet will not change.'}
            </AppText>
            {logError ? (
              <AppText
                accessibilityRole="alert"
                style={{ color: colors.danger }}
              >
                {logError}
              </AppText>
            ) : null}
            <AppButton
              label={
                logMutation.isPending
                  ? 'Recording…'
                  : logError
                    ? 'Retry recording'
                    : 'Confirm and log'
              }
              onPress={() => void confirmLog()}
              disabled={logMutation.isPending}
            />
            <AppButton
              label="Cancel"
              onPress={clearPendingLog}
              disabled={logMutation.isPending}
            />
          </View>
        ) : null}
      </Panel>

      {summary.data ? (
        <>
          <View style={styles.overviewGrid}>
            <View
              style={[
                styles.overviewCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.overviewHeading}>
                <Ionicons
                  name="stats-chart-outline"
                  size={20}
                  color={colors.primary}
                />
                <AppText style={{ color: colors.muted, fontWeight: '700' }}>
                  Smoked today
                </AppText>
              </View>
              <AppText variant="title">{summary.data.todayCount}</AppText>
              <AppText style={{ color: colors.muted }}>
                {summary.data.todayCount === 1 ? 'cigarette' : 'cigarettes'}
              </AppText>
              <AppText style={{ color: colors.muted }}>
                {summary.data.lastSmokedAt
                  ? `Last: ${formatElapsedSince(summary.data.lastSmokedAt, now)}`
                  : 'No logs yet today'}
              </AppText>
              {summary.data.lastSmokedAt ? (
                <AppText style={{ color: colors.muted }}>
                  {new Date(summary.data.lastSmokedAt).toLocaleTimeString(
                    undefined,
                    { timeZone: summary.data.timezone },
                  )}
                </AppText>
              ) : null}
            </View>

            <View
              style={[
                styles.overviewCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.overviewHeading}>
                <Ionicons
                  name="cube-outline"
                  size={20}
                  color={colors.primary}
                />
                <AppText style={{ color: colors.muted, fontWeight: '700' }}>
                  Current pack
                </AppText>
              </View>
              {activePack ? (
                <>
                  <AppText variant="heading" numberOfLines={1}>
                    {getPackLabel(activePack)}
                  </AppText>
                  <AppText variant="title">
                    {activePack.cigarettes_remaining}
                  </AppText>
                  <AppText style={{ color: colors.muted }}>
                    of {activePack.cigarettes_initial} left
                  </AppText>
                </>
              ) : (
                <AppText style={{ color: colors.muted }}>
                  No pack selected
                </AppText>
              )}
              <AppButton
                label={activePack ? 'Change pack' : 'Choose or buy pack'}
                icon="cube-outline"
                href="/packs"
              />
            </View>
          </View>

          <Panel title="Modes" icon="sparkles-outline">
            <View style={styles.modeStatus}>
              <Ionicons
                name="flash-outline"
                size={20}
                color={isTurboActive ? colors.danger : colors.muted}
              />
              <AppText
                style={{
                  color: isTurboActive ? colors.danger : colors.muted,
                  fontWeight: isTurboActive ? '700' : '400',
                }}
              >
                {isTurboActive && summary.data.activeTurbo
                  ? `Turbo active · ${formatTurboTimeRemaining(
                      (Date.parse(summary.data.activeTurbo.cooldownEndsAt) -
                        now.getTime()) /
                        1000,
                    )} remaining`
                  : 'Turbo: Normal'}
              </AppText>
            </View>
            <AppText style={{ color: colors.muted }}>
              Rolling window: {summary.data.turboWindowCount} of{' '}
              {summary.data.turboSettings.limit} cigarettes in the last{' '}
              {summary.data.turboSettings.windowMinutes} min
            </AppText>
            <AppButton
              label="Configure Turbo Mode"
              icon="options-outline"
              href="../turbo"
            />
            <View style={styles.modeStatus}>
              <Ionicons name="cafe-outline" size={20} color={colors.primary} />
              <AppText style={{ color: colors.muted }}>
                {getCoffeeModeLabel(summary.data.coffeeTimer, now)}
              </AppText>
            </View>
            <AppButton
              label="Open Coffee Mode"
              icon="cafe-outline"
              href="../coffee"
            />
          </Panel>
          {userId ? (
            <PaceTimerCard
              lastSmokedAt={summary.data.lastSmokedAt}
              userId={userId}
            />
          ) : null}
        </>
      ) : null}

      <Panel title="Recent smoke history" icon="time-outline">
        {history.isPending ? (
          <LoadingState label="Loading smoke history" />
        ) : history.isError ? (
          <View style={styles.feedbackGroup}>
            <ErrorState
              title="Could not load smoke history"
              message={history.error.message}
            />
            <AppButton
              label="Retry history"
              onPress={() => void history.refetch()}
            />
          </View>
        ) : (
          <HistoryList
            brands={brands.data ?? []}
            packs={overview.data?.packs ?? []}
            items={history.data.pages.flat()}
            timezone={summary.data?.timezone ?? 'UTC'}
            hasMore={history.hasNextPage}
            isLoadingMore={history.isFetchingNextPage}
            onLoadMore={() => void history.fetchNextPage()}
            loadMoreError={loadMoreError}
            onRetryMore={() => void history.fetchNextPage()}
          />
        )}
      </Panel>
    </AppScreen>
  );
}

function SourceKindChoice({
  icon,
  label,
  onPress,
  selected,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  const colors = useAppColors();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.sourceKindChoice,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={selected ? colors.primary : colors.muted}
      />
      <AppText style={{ fontWeight: selected ? '700' : '400' }}>
        {label}
      </AppText>
      {selected ? (
        <Ionicons name="checkmark-circle" size={19} color={colors.primary} />
      ) : null}
    </Pressable>
  );
}

function SourceChoice({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  const colors = useAppColors();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.sourceChoice,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <AppText style={{ fontWeight: selected ? '700' : '400' }}>
        {selected ? 'Selected · ' : ''}
        {label}
      </AppText>
    </Pressable>
  );
}

function HistoryList({
  brands,
  hasMore,
  isLoadingMore,
  items,
  loadMoreError,
  onLoadMore,
  onRetryMore,
  packs,
  timezone,
}: {
  brands: Brand[];
  hasMore: boolean;
  isLoadingMore: boolean;
  items: SmokeHistoryItem[];
  loadMoreError: string | null;
  onLoadMore: () => void;
  onRetryMore: () => void;
  packs: PackItem[];
  timezone: string;
}) {
  const colors = useAppColors();

  if (items.length === 0) {
    return (
      <EmptyState
        title="No cigarettes recorded"
        message="Your confirmed logs will appear here."
      />
    );
  }

  return (
    <View style={styles.historyList}>
      {items.map((item) => {
        const label = getHistoryLabel(item, packs, brands);
        return (
          <View
            key={item.id}
            style={[
              styles.historyItem,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <AppText style={{ fontWeight: '700' }}>{label}</AppText>
            <AppText style={{ color: colors.muted }}>
              {new Date(item.smokedAt).toLocaleString(undefined, {
                timeZone: timezone,
              })}
            </AppText>
            {item.isTurbo ? (
              <AppText style={{ color: colors.danger }}>Turbo</AppText>
            ) : null}
          </View>
        );
      })}
      {loadMoreError ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {loadMoreError}
        </AppText>
      ) : null}
      {hasMore ? (
        <AppButton
          label={
            isLoadingMore ? 'Loading…' : loadMoreError ? 'Retry' : 'Load more'
          }
          onPress={loadMoreError ? onRetryMore : onLoadMore}
          disabled={isLoadingMore}
        />
      ) : null}
    </View>
  );
}

function Panel({
  children,
  icon,
  title,
}: {
  children: React.ReactNode;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
}) {
  const colors = useAppColors();

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.panelHeading}>
        {icon ? (
          <Ionicons name={icon} size={22} color={colors.primary} />
        ) : null}
        <AppText variant="heading">{title}</AppText>
      </View>
      {children}
    </View>
  );
}

function getPackLabel(pack: PackItem): string {
  return pack.brand_name ?? pack.custom_brand_name ?? 'Personal pack';
}

function getHistoryLabel(
  item: SmokeHistoryItem,
  packs: PackItem[],
  brands: Brand[],
): string {
  if (item.sourceType === 'my_pack') {
    const pack = packs.find((candidate) => candidate.id === item.packId);
    return pack ? getPackLabel(pack) : 'Personal pack';
  }

  const brand = brands.find((candidate) => candidate.id === item.brandId);
  if (item.sourceType === 'friend') {
    return brand ? `From a friend · ${brand.name}` : 'From a friend';
  }
  return brand?.name ?? 'Archived shared brand';
}

function getCoffeeModeLabel(
  timer: {
    endsAt: string | null;
    name: string | null;
    ruleType: string;
    ruleValue: number;
    status: string;
  } | null,
  now: Date,
): string {
  if (!timer) {
    return 'Coffee Mode: Off';
  }

  const isComplete =
    timer.status === 'completed' ||
    (timer.status === 'active' &&
      timer.ruleType === 'time' &&
      timer.endsAt !== null &&
      Date.parse(timer.endsAt) <= now.getTime());
  const rule =
    timer.ruleType === 'time'
      ? `${timer.ruleValue} minute goal`
      : `${timer.ruleValue} cigarette goal`;
  if (isComplete) {
    return `Coffee Mode goal reached · ${timer.name ?? rule}`;
  }
  return `Coffee Mode ${timer.status} · ${timer.name ?? rule}`;
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  sourceList: {
    gap: spacing.sm,
  },
  sourceKindList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sourceKindChoice: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  sourceChoice: {
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  confirmation: {
    gap: spacing.sm,
  },
  historyList: {
    gap: spacing.sm,
  },
  panelHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeStatus: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  overviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: '45%',
    flexGrow: 1,
    gap: spacing.xs,
    minWidth: 150,
    padding: spacing.md,
  },
  overviewHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  historyItem: {
    borderRadius: 10,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  feedbackGroup: {
    gap: spacing.sm,
  },
});
