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
import { spacing } from '@/styles/tokens';
import { useAppColors } from '@/styles/useAppColors';

import { BrandCard } from './BrandCard';
import type { Brand } from './brand-service';
import {
  getBrandOperationMessage,
  validateBrandForm,
  type BrandFieldErrors,
  type BrandFormFields,
} from './brand-validation';
import {
  useArchiveBrand,
  useBrandList,
  useSaveBrand,
} from './use-brand-queries';

type FormMode = { kind: 'create' } | { kind: 'edit'; brand: Brand } | null;

const emptyFields: BrandFormFields = {
  name: '',
  cigarettesPerPack: '20',
  referencePrice: '',
};

export function AdminBrandScreen() {
  const colors = useAppColors();
  const [search, setSearch] = useState('');
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [fields, setFields] = useState<BrandFormFields>(emptyFields);
  const [fieldErrors, setFieldErrors] = useState<BrandFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Brand | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const { data: brands, error, isPending, refetch } = useBrandList(true);
  const saveMutation = useSaveBrand();
  const archiveMutation = useArchiveBrand();

  const filteredBrands = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return (brands ?? []).filter((brand) =>
      brand.name.toLocaleLowerCase().includes(normalizedSearch),
    );
  }, [brands, search]);

  const openCreateForm = () => {
    setFields(emptyFields);
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
    setFormMode({ kind: 'create' });
  };

  const openEditForm = (brand: Brand) => {
    setFields({
      name: brand.name,
      cigarettesPerPack: String(brand.cigarettes_per_pack),
      referencePrice:
        brand.reference_price === null ? '' : String(brand.reference_price),
    });
    setFieldErrors({});
    setFormError(null);
    setFeedback(null);
    setFormMode({ kind: 'edit', brand });
  };

  const closeForm = () => {
    setFormMode(null);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSave = () => {
    if (!formMode || saveMutation.isPending) {
      return;
    }

    const validation = validateBrandForm(fields);
    setFieldErrors(validation.ok ? {} : validation.errors);
    setFormError(null);
    if (!validation.ok) {
      return;
    }

    saveMutation.mutate(
      {
        draft: validation.value,
        brandId: formMode.kind === 'edit' ? formMode.brand.id : undefined,
      },
      {
        onSuccess: (brand) => {
          setFormMode(null);
          setFeedback(`${brand.name} saved.`);
        },
        onError: (saveError: unknown) => {
          setFormError(
            saveError instanceof Error
              ? saveError.message
              : getBrandOperationMessage(saveError, 'save brand'),
          );
        },
      },
    );
  };

  const confirmArchive = () => {
    if (!archiveTarget || archiveMutation.isPending) {
      return;
    }

    setArchiveError(null);
    archiveMutation.mutate(archiveTarget.id, {
      onSuccess: () => {
        setFeedback(`${archiveTarget.name} archived.`);
        setArchiveTarget(null);
      },
      onError: (error: unknown) => {
        setArchiveError(
          error instanceof Error
            ? error.message
            : getBrandOperationMessage(error, 'archive brand'),
        );
      },
    });
  };

  return (
    <AppScreen
      title="Admin · Brands"
      description="Create and update the shared catalog. Archiving keeps historical records intact and removes a brand from new selections."
    >
      {feedback ? (
        <AppText accessibilityRole="status" style={{ color: colors.primary }}>
          {feedback}
        </AppText>
      ) : null}
      <AppButton label="Add brand" onPress={openCreateForm} />
      {formMode ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: 16,
            borderWidth: 1,
            gap: spacing.md,
            padding: spacing.md,
          }}
        >
          <AppText variant="heading">
            {formMode.kind === 'create' ? 'Create brand' : 'Edit brand'}
          </AppText>
          <BrandField
            error={fieldErrors.name}
            label="Brand name"
            onChange={(name) => {
              setFields((previous) => ({ ...previous, name }));
              setFieldErrors((previous) => ({ ...previous, name: undefined }));
            }}
            value={fields.name}
          />
          <BrandField
            error={fieldErrors.cigarettesPerPack}
            keyboardType="number-pad"
            label="Cigarettes per pack"
            onChange={(cigarettesPerPack) => {
              setFields((previous) => ({
                ...previous,
                cigarettesPerPack,
              }));
              setFieldErrors((previous) => ({
                ...previous,
                cigarettesPerPack: undefined,
              }));
            }}
            value={fields.cigarettesPerPack}
          />
          <BrandField
            error={fieldErrors.referencePrice}
            keyboardType="decimal-pad"
            label="Reference price (optional)"
            onChange={(referencePrice) => {
              setFields((previous) => ({ ...previous, referencePrice }));
              setFieldErrors((previous) => ({
                ...previous,
                referencePrice: undefined,
              }));
            }}
            value={fields.referencePrice}
          />
          {formError ? (
            <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
              {formError}
            </AppText>
          ) : null}
          <AppButton
            disabled={saveMutation.isPending}
            label={saveMutation.isPending ? 'Saving…' : 'Save brand'}
            onPress={handleSave}
          />
          <AppButton
            disabled={saveMutation.isPending}
            label="Cancel"
            onPress={closeForm}
          />
        </View>
      ) : null}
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
      {archiveTarget ? (
        <View
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.danger,
            borderRadius: 12,
            borderWidth: 1,
            gap: spacing.md,
            padding: spacing.md,
          }}
        >
          <AppText variant="heading">Archive {archiveTarget.name}?</AppText>
          <AppText>
            It will no longer be available for new selections. Existing logs,
            packs, and purchases will remain unchanged.
          </AppText>
          {archiveError ? (
            <AppText style={{ color: colors.danger }}>{archiveError}</AppText>
          ) : null}
          <AppButton
            disabled={archiveMutation.isPending}
            label={archiveMutation.isPending ? 'Archiving…' : 'Confirm archive'}
            onPress={confirmArchive}
          />
          <AppButton
            disabled={archiveMutation.isPending}
            label="Cancel"
            onPress={() => {
              setArchiveTarget(null);
              setArchiveError(null);
            }}
          />
        </View>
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
          title={search.trim() ? 'No matching brands' : 'No brands yet'}
          message={
            search.trim()
              ? 'Try another search.'
              : 'Create the first shared brand to make it available to users.'
          }
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {filteredBrands.map((brand) => (
            <BrandCard brand={brand} key={brand.id}>
              <View style={{ gap: spacing.sm }}>
                <AppButton label="Edit" onPress={() => openEditForm(brand)} />
                {brand.is_active ? (
                  <AppButton
                    label="Archive"
                    onPress={() => {
                      setArchiveError(null);
                      setArchiveTarget(brand);
                    }}
                  />
                ) : null}
              </View>
            </BrandCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}

function BrandField({
  error,
  keyboardType = 'default',
  label,
  onChange,
  value,
}: {
  error?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad';
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const colors = useAppColors();

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={keyboardType === 'default' ? 'sentences' : 'none'}
        keyboardType={keyboardType}
        onChangeText={onChange}
        style={{
          backgroundColor: colors.background,
          borderColor: error ? colors.danger : colors.border,
          borderRadius: 10,
          borderWidth: 1,
          color: colors.text,
          minHeight: 48,
          paddingHorizontal: spacing.md,
        }}
        value={value}
      />
      {error ? (
        <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
