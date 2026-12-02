import {
  getBrandOperationMessage,
  validateBrandForm,
} from '@/features/brands/brand-validation';

describe('shared brand validation', () => {
  it('trims names and accepts valid pack and optional price values', () => {
    expect(
      validateBrandForm({
        name: '  Example brand  ',
        cigarettesPerPack: '20',
        referencePrice: '12.50',
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Example brand',
        cigarettes_per_pack: 20,
        reference_price: 12.5,
      },
    });

    expect(
      validateBrandForm({
        name: 'Example brand',
        cigarettesPerPack: '20',
        referencePrice: '',
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Example brand',
        cigarettes_per_pack: 20,
        reference_price: null,
      },
    });
  });

  it('rejects empty or oversized names and invalid pack sizes', () => {
    const result = validateBrandForm({
      name: ' '.repeat(2),
      cigarettesPerPack: '20.5',
      referencePrice: '',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({
        name: 'Enter a brand name between 1 and 80 characters.',
        cigarettesPerPack: 'Enter a positive whole-number pack size.',
      });
    }

    expect(
      validateBrandForm({
        name: 'a'.repeat(81),
        cigarettesPerPack: '0',
        referencePrice: '',
      }).ok,
    ).toBe(false);
  });

  it('rejects negative, over-precision, and out-of-range reference prices', () => {
    for (const referencePrice of ['-1', '1.999', '100000000']) {
      const result = validateBrandForm({
        name: 'Example brand',
        cigarettesPerPack: '20',
        referencePrice,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.referencePrice).toContain('non-negative price');
      }
    }

    expect(
      validateBrandForm({
        name: 'Example brand',
        cigarettesPerPack: '20',
        referencePrice: '0.00',
      }).ok,
    ).toBe(true);
  });

  it('maps database duplicates and authorization errors to safe messages', () => {
    expect(getBrandOperationMessage({ code: '23505' }, 'save brand')).toBe(
      'A brand with this name already exists.',
    );
    expect(getBrandOperationMessage({ code: '42501' }, 'archive brand')).toBe(
      'You do not have permission to perform this action.',
    );
    expect(
      getBrandOperationMessage(
        { code: 'P0001', message: 'Brand not found' },
        'log cigarette',
      ),
    ).toContain('no longer available');
  });
});
