import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import {
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/common';
import { createRequestId, type Brand } from './brand-service';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { BrandCard } from './BrandCard';
import {
  useBrandList,
  useLogFriendCigaretteWithBrand,
} from './use-brand-queries';
import { getBrandOperationMessage } from './brand-validation';

type PendingBrandLog = {
  brand: Brand;
  requestId: string;
};

export function BrandCatalogScreen() {
  const colors = useAppColors();
  const [search, setSearch] = useState('');
  const [pendingLog, setPendingLog] = useState<PendingBrandLog | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const { data: brands, error, isPending, refetch } = useBrandList();
  const logMutation = useLogFriendCigaretteWithBrand();

  const filteredBrands = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return (brands ?? []).filter((brand) =>
      brand.name.toLocaleLowerCase().includes(normalizedSearch),
    );
  }, [brands, search]);

  const confirmLog = async () => {
    if (!pendingLog || logMutation.isPending) {
      return;
    }

    setLogError(null);
    try {
      await logMutation.mutateAsync({
        brandId: pendingLog.brand.id,
        requestId: pendingLog.requestId,
      });
      setFeedback(
        `Cigarette recorded from a friend · ${pendingLog.brand.name}.`,
      );
      setPendingLog(null);
    } catch (error) {
      setLogError(
        error instanceof Error
          ? error.message
          : getBrandOperationMessage(error, 'log cigarette'),
      );
    }
  };

  return (
    <AppScreen
      title="Shared brands"
      description="Browse active brands. If a friend gave you a cigarette, you can record the brand without changing your pack or wallet."
    >
      <TextInput
        accessibilityLabel="Search brands"
        autoCapitalize="none"
        onChangeText={setSearch}
        placeholder="Search brands"
        placeholderTextColor={colors.muted}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: 10,
          borderWidth: 1,
          color: colors.text,
          minHeight: 48,
          paddingHorizontal: spacing.md,
        }}
        value={search}
      />
      {feedback ? (
        <AppText accessibilityRole="status" style={{ color: colors.primary }}>
          {feedback}
        </AppText>
      ) : null}
      {isPending ? (
        <LoadingState label="Loading brands…" />
      ) : error ? (
        <View style={{ gap: spacing.md }}>
          <ErrorState
            title="Could not load brands"
            message={getBrandOperationMessage(error, 'load brands')}
          />
          <AppButton label="Retry" onPress={() => void refetch()} />
        </View>
      ) : filteredBrands.length === 0 ? (
        <EmptyState
          title={search.trim() ? 'No matching brands' : 'No brands available'}
          message={
            search.trim()
              ? 'Try another search.'
              : 'There are no active shared brands yet.'
          }
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {filteredBrands.map((brand) => (
            <BrandCard brand={brand} key={brand.id}>
              {pendingLog?.brand.id === brand.id ? (
                <View style={{ gap: spacing.sm }}>
                  <AppText>
                    Record one cigarette from a friend? Brand: {brand.name}.
                    Your pack and wallet will not change.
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
                    disabled={logMutation.isPending}
                    label={
                      logMutation.isPending ? 'Recording…' : 'Confirm cigarette'
                    }
                    onPress={() => void confirmLog()}
                  />
                  <AppButton
                    disabled={logMutation.isPending}
                    label="Cancel"
                    onPress={() => {
                      setPendingLog(null);
                      setLogError(null);
                    }}
                  />
                </View>
              ) : (
                <AppButton
                  label="Log friend cigarette"
                  onPress={() => {
                    setFeedback(null);
                    setLogError(null);
                    setPendingLog({
                      brand,
                      requestId: createRequestId(),
                    });
                  }}
                />
              )}
            </BrandCard>
          ))}
        </View>
      )}
      <AppText style={{ color: colors.muted }}>
        Friend logs save an optional brand and never create or decrement a
        personal pack.
      </AppText>
    </AppScreen>
  );
}
