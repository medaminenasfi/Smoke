import {
  getPackOperationMessage,
  parseMoneyAmount,
} from '../src/features/packs/pack-validation';

describe('parseMoneyAmount', () => {
  it.each([
    ['1', 1],
    ['0.01', 0.01],
    ['99999999.99', 99999999.99],
    ['.5', 0.5],
  ])('accepts valid amount %s', (value, expected) => {
    expect(parseMoneyAmount(value)).toBe(expected);
  });

  it.each(['', '0', '-1', '1.001', '100000000', '1e2', '1,25', 'abc'])(
    'rejects invalid amount %s',
    (value) => {
      expect(parseMoneyAmount(value)).toBeNull();
    },
  );
});

it('shows a clear fallback when a purchase fails', () => {
  expect(getPackOperationMessage(new Error('unexpected'), 'buy pack')).toBe(
    'Could not buy pack. Please try again.',
  );
});
