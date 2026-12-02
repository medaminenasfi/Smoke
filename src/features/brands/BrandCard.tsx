import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common';
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import type { Brand } from './brand-service';

export function BrandCard({
  brand,
  children,
}: PropsWithChildren<{ brand: Brand }>) {
  const colors = useAppColors();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.details}>
        <AppText variant="heading">{brand.name}</AppText>
        <AppText style={{ color: colors.muted }}>
          {brand.cigarettes_per_pack} cigarettes per pack
        </AppText>
        {brand.reference_price !== null ? (
          <AppText style={{ color: colors.muted }}>
            Reference price: {brand.reference_price.toFixed(2)}
          </AppText>
        ) : null}
        {!brand.is_active ? (
          <AppText style={{ color: colors.danger }}>Archived</AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  details: {
    gap: spacing.xs,
  },
});
