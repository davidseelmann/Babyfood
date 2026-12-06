import { describe, expect, it } from 'vitest';
import { formatKitchenQuantity } from '../src/lib/kitchenMeasures';

describe('formatKitchenQuantity', () => {
  it('converts potatoes, carrots, and zucchini grams into intuitive produce counts with metric hint', () => {
    expect(formatKitchenQuantity('white_potato', 200, 'g')).toEqual({
      primary: '1 batata média',
      metricHint: '200 g',
    });
    expect(formatKitchenQuantity('white_potato', 420, 'g')).toEqual({
      primary: '2 batatas médias',
      metricHint: '420 g',
    });
    expect(formatKitchenQuantity('carrot', 180, 'g')).toEqual({
      primary: '2 cenouras médias',
      metricHint: '180 g',
    });
    expect(formatKitchenQuantity('zucchini', 210, 'g')).toEqual({
      primary: '1 curgete média',
      metricHint: '210 g',
    });
  });

  it('converts oats into tablespoons for small amounts and cups for larger batches', () => {
    expect(formatKitchenQuantity('rolled_oats', 50, 'g')).toEqual({
      primary: '5 c. sopa',
      metricHint: '50 g',
    });
    expect(formatKitchenQuantity('rolled_oats', 180, 'g')).toEqual({
      primary: '2 chávenas',
      metricHint: '180 g',
    });
  });

  it('converts liquids (ml) into tablespoons or cups', () => {
    expect(formatKitchenQuantity('milk', 45, 'ml')).toEqual({
      primary: '3 c. sopa',
      metricHint: '45 ml',
    });
    expect(formatKitchenQuantity('milk', 240, 'ml')).toEqual({
      primary: '1 chávena',
      metricHint: '240 ml',
    });
    expect(formatKitchenQuantity('vegetable_broth', 360, 'ml')).toEqual({
      primary: '1½ chávenas',
      metricHint: '360 ml',
    });
  });

  it('keeps pcs, tbsp, tsp, and unmapped meats cleanly formatted without redundant hints', () => {
    expect(formatKitchenQuantity('onion', 2, 'pcs')).toEqual({
      primary: '2 un',
    });
    expect(formatKitchenQuantity('olive_oil', 2, 'tbsp')).toEqual({
      primary: '2 c. sopa',
    });
    expect(formatKitchenQuantity('ground_beef', 350, 'g')).toEqual({
      primary: '350 g',
    });
  });
});
