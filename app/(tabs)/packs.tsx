import { useRef, useState, type ComponentProps } from 'react';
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
import { AuthTextField } from '@/features/auth/AuthFormControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { createRequestId } from '@/features/brands/brand-service';
import { CIGARETTES_PER_PACK } from '@/features/brands/brand-validation';
import { useBrandList } from '@/features/brands/use-brand-queries';
import {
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
  const { isAdmin } = useAuth();
  const overview = usePackOverview();
  const brands = useBrandList();
  const buyPack = useBuyPack();
  const setActivePack = useSetActivePack();
  const purchaseRequest = useRef<{ key: string; id: string } | null>(null);
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState('');
  const [purchaseValidationError, setPurchaseValidationError] = useState<
    string | null
  >(null);
  const [isPurchaseFormOpen, setIsPurchaseFormOpen] = useState(false);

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
          setIsPurchaseFormOpen(false);
        },
      },
    );
  };

  if (overview.isPending) {
    return (
      <AppScreen
        title="Packs"
        description="Buy and manage your cigarette packs."
      >
        <LoadingState label="Loading your packs" />
      </AppScreen>
    );
  }

  if (overview.isError) {
    return (
      <AppScreen
        title="Packs"
        description="Buy and manage your cigarette packs."
      >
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
  const selectedBrand = brands.data?.find(
    (brand) => brand.id === selectedBrandId,
  );

  return (
    <AppScreen
      title="Packs"
      description="Choose a brand, record what you paid, and track the 20 cigarettes in each pack."
    >
      <PackSection
        title="Active packs"
        icon="cube-outline"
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
      <AppButton
        label={isPurchaseFormOpen ? 'Close purchase form' : 'Buy a pack'}
        icon={isPurchaseFormOpen ? 'close-circle-outline' : 'cart-outline'}
        onPress={() => setIsPurchaseFormOpen((open) => !open)}
      />
      {isPurchaseFormOpen ? (
        <Panel title="Buy a pack" icon="cart-outline">
          <StepHeading
            number="1"
            title="Choose a brand"
            description="The brand you select will be saved on this pack."
          />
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
          {isAdmin ? (
            <AppButton
              label="Add a new shared brand"
              icon="add-circle-outline"
              href="/admin/brands"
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
                <View style={styles.brandChoiceContent}>
                  <View style={styles.brandChoiceCopy}>
                    <AppText style={{ fontWeight: selected ? '700' : '400' }}>
                      {brand.name}
                    </AppText>
                    <AppText style={{ color: colors.muted }}>
                      {CIGARETTES_PER_PACK} cigarettes
                      {brand.reference_price !== null
                        ? ` - Reference ${brand.reference_price.toFixed(2)}`
                        : ''}
                    </AppText>
                  </View>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={selected ? colors.primary : colors.muted}
                  />
                </View>
              </Pressable>
            );
          })}
          {!isAdmin && brands.data?.length ? (
            <AppText style={{ color: colors.muted }}>
              If your brand is missing, ask an administrator to add it to the
              shared list.
            </AppText>
          ) : null}
          {selectedBrand ? (
            <AppText
              accessibilityRole="status"
              style={{ color: colors.primary }}
            >
              Selected for this purchase: {selectedBrand.name} ·{' '}
              {CIGARETTES_PER_PACK} cigarettes
            </AppText>
          ) : null}
          <StepHeading
            number="2"
            title="Enter the amount paid"
            description="This records your spending. There is no separate wallet."
          />
          <AuthTextField
            label="Amount paid"
            value={purchaseAmount}
            onChangeText={(value) => {
              setPurchaseAmount(value);
              setPurchaseValidationError(null);
            }}
            keyboardType="decimal-pad"
            error={purchaseValidationError}
          />
          {buyPack.isError ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {buyPack.error.message}
            </AppText>
          ) : null}
          <AppButton
            label={
              buyPack.isPending
                ? 'Buying…'
                : selectedBrand
                  ? `Buy ${selectedBrand.name} pack · ${CIGARETTES_PER_PACK}`
                  : 'Choose a brand first'
            }
            icon="cart-outline"
            onPress={handlePurchase}
            disabled={
              buyPack.isPending || brands.isPending || !brands.data?.length
            }
          />
        </Panel>
      ) : null}
      <PackSection
        title="Finished packs"
        icon="archive-outline"
        packs={finishedPacks}
      />
    </AppScreen>
  );
}

function StepHeading({
  description,
  number,
  title,
}: {
  description: string;
  number: string;
  title: string;
}) {
  const colors = useAppColors();

  return (
    <View style={styles.stepHeading}>
      <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
        <AppText style={{ color: colors.background, fontWeight: '700' }}>
          {number}
        </AppText>
      </View>
      <View style={styles.stepCopy}>
        <AppText variant="heading">{title}</AppText>
        <AppText style={{ color: colors.muted }}>{description}</AppText>
      </View>
    </View>
  );
}

function PackSection({
  icon,
  isSelecting = false,
  onSelect,
  activePackId,
  packs,
  title,
}: {
  activePackId?: string | null;
  icon: ComponentProps<typeof Ionicons>['name'];
  isSelecting?: boolean;
  onSelect?: (packId: string) => void;
  packs: PackItem[];
  title: string;
}) {
  const colors = useAppColors();

  return (
    <Panel title={title} icon={icon}>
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
              <View
                accessibilityLabel={`${name}: ${pack.cigarettes_remaining} of ${pack.cigarettes_initial} cigarettes left`}
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: pack.cigarettes_initial,
                  now: pack.cigarettes_remaining,
                }}
                style={[
                  styles.progressTrack,
                  { backgroundColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: colors.primary,
                      width: `${pack.cigarettes_initial > 0 ? (pack.cigarettes_remaining / pack.cigarettes_initial) * 100 : 0}%`,
                    },
                  ]}
                />
              </View>
              {isSelected ? (
                <AppText style={{ color: colors.primary, fontWeight: '700' }}>
                  Currently selected for logging
                </AppText>
              ) : null}
              <AppText style={{ color: colors.muted }}>
                Purchased: {pack.purchase_date ?? 'Date unavailable'}
              </AppText>
              <AppText style={{ color: colors.muted }}>
                Paid: {pack.price_paid?.toFixed(2) ?? 'Not recorded'}
              </AppText>
              {onSelect ? (
                <AppButton
                  label={isSelected ? 'Selected for logging' : 'Use this pack'}
                  icon={
                    isSelected ? 'checkmark-circle-outline' : 'cube-outline'
                  }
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
  icon,
  title,
}: {
  children: React.ReactNode;
  icon?: ComponentProps<typeof Ionicons>['name'];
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

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  panelHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  brandChoice: {
    borderRadius: 10,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  brandChoiceContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  brandChoiceCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  stepHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepNumber: {
    alignItems: 'center',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  stepCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  progressTrack: {
    borderRadius: 6,
    height: 8,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    borderRadius: 6,
    height: '100%',
  },
  packCard: {
    borderRadius: 10,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
});
