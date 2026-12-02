import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/common';
import { AuthTextField } from '@/features/auth/AuthFormControls';
import { createRequestId } from '@/features/brands/brand-service';
import { useBrandList } from '@/features/brands/use-brand-queries';
import {
  useAddWalletTopup,
  useBuyPack,
  usePackOverview,
  useSetActivePack,
} from '@/features/packs/use-pack-queries';
import type { PackItem } from '@/features/packs/pack-service';
import { parseMoneyAmount } from '@/features/packs/pack-validation';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

export default function PacksScreen() {
  const colors = useAppColors();
  const overview = usePackOverview();
  const brands = useBrandList();
  const addTopup = useAddWalletTopup();
  const buyPack = useBuyPack();
  const setActivePack = useSetActivePack();
  const topupRequest = useRef<{ key: string; id: string } | null>(null);
  const purchaseRequest = useRef<{ key: string; id: string } | null>(null);
  const [topupAmount, setTopupAmount] = useState('');
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [topupValidationError, setTopupValidationError] = useState<
    string | null
  >(null);
  const [purchaseValidationError, setPurchaseValidationError] = useState<
    string | null
  >(null);

  const handleTopup = () => {
    const amount = parseMoneyAmount(topupAmount);
    if (amount === null) {
      setTopupValidationError(
        'Enter a positive amount with no more than two decimal places.',
      );
      return;
    }

    setTopupValidationError(null);
    const key = String(amount);
    const requestId =
      topupRequest.current?.key === key
        ? topupRequest.current.id
        : createRequestId();
    topupRequest.current = { key, id: requestId };
    addTopup.mutate(
      { amount, requestId },
      {
        onSuccess: () => {
          topupRequest.current = null;
          setTopupAmount('');
        },
      },
    );
  };

  const handlePurchase = () => {
    const amount = parseMoneyAmount(purchaseAmount);
    if (!selectedBrandId || amount === null) {
      setPurchaseValidationError(
        !selectedBrandId
          ? 'Choose a brand before buying a pack.'
          : 'Enter a positive price with no more than two decimal places.',
      );
      return;
    }

    setPurchaseValidationError(null);
    const key = `${selectedBrandId}:${amount}`;
    const requestId =
      purchaseRequest.current?.key === key
        ? purchaseRequest.current.id
        : createRequestId();
    purchaseRequest.current = { key, id: requestId };
    buyPack.mutate(
      { amount, brandId: selectedBrandId, requestId },
      {
        onSuccess: () => {
          purchaseRequest.current = null;
          setPurchaseAmount('');
        },
      },
    );
  };

  if (overview.isPending) {
    return (
      <AppScreen title="Packs" description="Manage packs and your wallet.">
        <LoadingState label="Loading your packs and wallet" />
      </AppScreen>
    );
  }

  if (overview.isError) {
    return (
      <AppScreen title="Packs" description="Manage packs and your wallet.">
        <ErrorState
          title="Could not load packs"
          message={overview.error.message}
        />
      </AppScreen>
    );
  }

  const activePacks = overview.data.packs.filter(
    (pack) => pack.status === 'active' && pack.cigarettes_remaining > 0,
  );
  const finishedPacks = overview.data.packs.filter(
    (pack) => pack.status !== 'active' || pack.cigarettes_remaining <= 0,
  );
  const parsedPurchaseAmount = parseMoneyAmount(purchaseAmount);
  const selectedBrand = brands.data?.find(
    (brand) => brand.id === selectedBrandId,
  );
  const purchaseShortfall =
    parsedPurchaseAmount !== null &&
    parsedPurchaseAmount > overview.data.balance
      ? parsedPurchaseAmount - overview.data.balance
      : null;

  return (
    <AppScreen
      title="Packs and wallet"
      description="Track your packs, purchases, and available balance."
    >
      <Panel title="Wallet">
        <AppText variant="heading">
          Balance: {overview.data.balance.toFixed(2)}
        </AppText>
        <AppText style={{ color: colors.muted }}>
          Record money you have added outside the app. No payment is processed.
        </AppText>
        <AuthTextField
          label="Top-up amount"
          value={topupAmount}
          onChangeText={setTopupAmount}
          keyboardType="decimal-pad"
          error={topupValidationError}
        />
        {addTopup.isError ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {addTopup.error.message}
          </AppText>
        ) : null}
        <AppButton
          label={addTopup.isPending ? 'Recording…' : 'Record top-up'}
          onPress={handleTopup}
          disabled={addTopup.isPending}
        />
        <AppText variant="heading">Wallet history</AppText>
        {overview.data.walletEntries.length === 0 ? (
          <AppText style={{ color: colors.muted }}>
            No wallet activity yet.
          </AppText>
        ) : (
          overview.data.walletEntries.map((entry) => (
            <AppText key={entry.id}>
              {entry.entry_type === 'top_up' ? 'Top-up' : 'Pack purchase'}{' '}
              {entry.entry_type === 'top_up' ? '+' : '−'}
              {entry.amount.toFixed(2)} ·{' '}
              {new Date(entry.created_at).toLocaleDateString()}
            </AppText>
          ))
        )}
      </Panel>

      <Panel title="Buy a pack">
        {brands.isPending ? <LoadingState label="Loading brands" /> : null}
        {brands.isError ? (
          <ErrorState
            title="Could not load brands"
            message={brands.error.message}
          />
        ) : null}
        {brands.data?.length === 0 ? (
          <EmptyState
            title="No active brands"
            message="An administrator must add a shared brand before you can buy a pack."
          />
        ) : null}
        {brands.data?.map((brand) => {
          const selected = brand.id === selectedBrandId;
          return (
            <Pressable
              key={brand.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setSelectedBrandId(brand.id)}
              style={[
                styles.brandChoice,
                {
                  backgroundColor: colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
            >
              <AppText style={{ fontWeight: selected ? '700' : '400' }}>
                {brand.name} · {brand.cigarettes_per_pack} cigarettes
              </AppText>
              {brand.reference_price !== null ? (
                <AppText style={{ color: colors.muted }}>
                  Reference price: {brand.reference_price.toFixed(2)}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
        {selectedBrand ? (
          <AppText style={{ color: colors.muted }}>
            New pack size: {selectedBrand.cigarettes_per_pack} cigarettes.
          </AppText>
        ) : null}
        <AuthTextField
          label="Actual price paid"
          value={purchaseAmount}
          onChangeText={setPurchaseAmount}
          keyboardType="decimal-pad"
          error={purchaseValidationError}
        />
        {parsedPurchaseAmount !== null ? (
          <AppText style={{ color: colors.muted }}>
            Balance after purchase:{' '}
            {Math.max(0, overview.data.balance - parsedPurchaseAmount).toFixed(
              2,
            )}
          </AppText>
        ) : null}
        {purchaseShortfall !== null ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            Insufficient balance. Record a top-up of at least{' '}
            {purchaseShortfall.toFixed(2)} before buying this pack.
          </AppText>
        ) : null}
        {buyPack.isError ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {buyPack.error.message}
          </AppText>
        ) : null}
        <AppButton
          label={buyPack.isPending ? 'Buying…' : 'Buy pack'}
          onPress={handlePurchase}
          disabled={
            buyPack.isPending ||
            brands.isPending ||
            !brands.data?.length ||
            purchaseShortfall !== null
          }
        />
      </Panel>

      <PackSection
        title="Active packs"
        packs={activePacks}
        activePackId={overview.data.activePackId}
        onSelect={(packId) => setActivePack.mutate(packId)}
        isSelecting={setActivePack.isPending}
      />
      {setActivePack.isError ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {setActivePack.error.message}
        </AppText>
      ) : null}
      <PackSection title="Finished packs" packs={finishedPacks} />
    </AppScreen>
  );
}

function PackSection({
  isSelecting = false,
  onSelect,
  activePackId,
  packs,
  title,
}: {
  activePackId?: string | null;
  isSelecting?: boolean;
  onSelect?: (packId: string) => void;
  packs: PackItem[];
  title: string;
}) {
  const colors = useAppColors();

  return (
    <Panel title={title}>
      {packs.length === 0 ? (
        <AppText style={{ color: colors.muted }}>
          {title === 'Active packs'
            ? 'No active packs yet. Buy a pack to get started.'
            : 'No finished packs.'}
        </AppText>
      ) : (
        packs.map((pack) => {
          const name = pack.brand_name ?? pack.custom_brand_name ?? 'Pack';
          const isSelected = pack.id === activePackId;
          return (
            <View
              key={pack.id}
              style={[
                styles.packCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <AppText variant="heading">{name}</AppText>
              <AppText>
                {pack.cigarettes_remaining} / {pack.cigarettes_initial}{' '}
                cigarettes remaining
              </AppText>
              <AppText style={{ color: colors.muted }}>
                Purchased: {pack.purchase_date ?? 'Date unavailable'}
              </AppText>
              <AppText style={{ color: colors.muted }}>
                Paid: {pack.price_paid?.toFixed(2) ?? 'Not recorded'}
              </AppText>
              {onSelect ? (
                <AppButton
                  label={isSelected ? 'Selected for logging' : 'Use this pack'}
                  onPress={() => onSelect(pack.id)}
                  disabled={isSelecting || isSelected}
                />
              ) : null}
            </View>
          );
        })
      )}
    </Panel>
  );
}

function Panel({
  children,
  title,
}: {
  children: React.ReactNode;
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
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  brandChoice: {
    borderRadius: 10,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  packCard: {
    borderRadius: 10,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
});
