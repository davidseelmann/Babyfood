import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateRecipe, validateRecipes, validateWeekData } from '../src/lib/validateRecipes';
import type { Recipe, WeekData } from '../src/types/recipe';

const weekPath = resolve(process.cwd(), 'public/data/week-current.json');
const weekData = JSON.parse(readFileSync(weekPath, 'utf-8')) as WeekData;

describe('validateRecipes & seeded week-current.json', () => {
  it('validates week-current.json with zero issues across all 4 slots and thorough multi-step depth', () => {
    const result = validateWeekData(weekData);
    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
    expect(weekData.recipes.length).toBeGreaterThanOrEqual(130);
    expect(weekData.planned_ids).toHaveLength(7);
    expect(weekData.breakfast_ids?.length).toBeGreaterThanOrEqual(20);
    expect(weekData.lunch_ids?.length).toBeGreaterThanOrEqual(20);
    expect(weekData.snack_ids?.length).toBeGreaterThanOrEqual(20);

    let elaborateCount = 0;
    for (const r of weekData.recipes) {
      expect(['breakfast', 'lunch', 'snack', 'dinner']).toContain(r.meal_slot);
      expect(r.age_adaptations['6_9m'].cut_shape).toBeDefined();
      expect(r.steps.length, `${r.id} should have >= 5 thorough steps`).toBeGreaterThanOrEqual(5);
      expect(['simples', 'media', 'elaborada']).toContain(r.difficulty);
      expect(r.chef_tip?.trim().length, `${r.id} should have chef_tip`).toBeGreaterThan(20);
      expect(existsSync(resolve(process.cwd(), 'public', r.image_url)), `Missing image ${r.image_url}`).toBe(true);
      if (r.difficulty === 'elaborada') elaborateCount += 1;
    }
    expect(elaborateCount).toBeGreaterThanOrEqual(30);
  });

  it('rejects non-metric units', () => {
    const badRecipe: Recipe = {
      ...weekData.recipes[0],
      id: 'bad-unit-recipe',
      ingredients: [
        {
          canonical_id: 'sweet_potato',
          name: 'Sweet potato',
          quantity: 2,
          unit: 'cup' as unknown as 'g',
          aisle: 'Produce',
          is_pantry_staple: false,
        },
      ],
    };
    const issues = validateRecipe(badRecipe);
    expect(issues.some((i) => i.rule === 'units')).toBe(true);
  });

  it('rejects honey when min_age_months < 12', () => {
    const badRecipe: Recipe = {
      ...weekData.recipes[0],
      id: 'honey-baby-recipe',
      min_age_months: 6,
      ingredients: [
        {
          canonical_id: 'honey',
          name: 'Raw honey',
          quantity: 1,
          unit: 'tbsp',
          aisle: 'Pantry',
          is_pantry_staple: true,
        },
      ],
    };
    const issues = validateRecipe(badRecipe);
    expect(issues.some((i) => i.rule === 'safety_honey')).toBe(true);
  });

  it('requires safe prep keyword for round choking hazards in infant brackets', () => {
    const baseWithTomato =
      weekData.recipes.find((r) =>
        r.ingredients.some((i) => i.canonical_id.includes('cherry_tomato')),
      ) ?? weekData.recipes[0];
    const badRecipe: Recipe = {
      ...baseWithTomato,
      id: 'unsafe-tomato-recipe',
      ingredients: [
        {
          canonical_id: 'cherry_tomatoes',
          name: 'Tomate cherry',
          quantity: 150,
          unit: 'g',
          aisle: 'Produce',
          is_pantry_staple: false,
        },
      ],
      age_adaptations: {
        ...baseWithTomato.age_adaptations,
        '6_9m': {
          cut_and_texture: 'Servir tomates inteiros ao lado.',
          serving_note: 'Sem sal adicionado.',
        },
      },
    };
    const issues = validateRecipe(badRecipe);
    expect(issues.some((i) => i.rule === 'safety_choking')).toBe(true);
  });

  it('rejects mixing weight and volume dimensions for the same canonical_id', () => {
    const r1: Recipe = { ...weekData.recipes[0], id: 'r-one' };
    const r2: Recipe = {
      ...weekData.recipes[1],
      id: 'r-two',
      ingredients: [
        {
          canonical_id: 'salmon_fillet',
          name: 'Salmon',
          quantity: 100,
          unit: 'ml',
          aisle: 'Meat & Fish',
          is_pantry_staple: false,
        },
      ],
    };
    const res = validateRecipes([r1, r2]);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.rule === 'canonical_id')).toBe(true);
  });

  it('ensures every non-soup lunch and dinner includes balanced starch/carb and vegetable/greens sides', () => {
    const SOUP_RE = /\b(sopa|creme|caldo|canja|minestrone)\b/i;
    const STARCH_OR_LEGUME = new Set([
      'rice', 'carolino_rice', 'basmati_rice', 'brown_rice', 'arborio_rice',
      'potato', 'white_potato', 'sweet_potato', 'parsnip', 'cassava',
      'pasta_penne', 'orzo_pasta', 'lentil_pasta', 'rice_noodles', 'lasagna_sheets',
      'couscous', 'quinoa', 'bulgur', 'barley', 'millet', 'polenta', 'farro', 'cornmeal_harina',
      'sourdough_bread', 'whole_wheat_bread', 'rye_bread', 'spelt_bread', 'pita_bread', 'tortilla_wraps', 'cornbread_broa',
      'rolled_oats', 'oat_flour', 'oat_bran', 'wheat_flour', 'whole_spelt_flour', 'chickpea_flour', 'corn_flour',
      'canned_chickpeas', 'chickpeas', 'white_beans', 'black_beans', 'black_eyed_peas', 'red_kidney_beans', 'butter_beans', 'red_lentils', 'brown_lentils', 'green_lentils', 'fava_beans', 'chestnuts',
    ]);
    const VEG_OR_GREENS = new Set([
      'broccoli_florets', 'cauliflower', 'green_beans', 'baby_spinach', 'kale', 'kale_greens', 'turnip_greens', 'brussels_sprouts',
      'zucchini', 'carrot', 'butternut_squash', 'leek', 'asparagus', 'fennel', 'eggplant', 'bell_pepper', 'red_bell_pepper',
      'fresh_tomato', 'cherry_tomatoes', 'crushed_tomatoes', 'tomato_passata', 'mushrooms', 'green_peas', 'peas', 'sweet_corn',
      'beetroot', 'turnip', 'chayote', 'cucumber', 'avocado', 'edamame', 'red_cabbage',
    ]);

    for (const r of weekData.recipes) {
      if (r.meal_slot !== 'lunch' && r.meal_slot !== 'dinner') continue;
      if (SOUP_RE.test(`${r.id} ${r.title}`)) continue;
      const cids = r.ingredients.map((i) => i.canonical_id);
      expect(
        cids.some((c) => STARCH_OR_LEGUME.has(c)),
        `${r.id} (${r.meal_slot}) should include a carb/starch/legume side`,
      ).toBe(true);
      expect(
        cids.some((c) => VEG_OR_GREENS.has(c)),
        `${r.id} (${r.meal_slot}) should include a vegetable/greens side`,
      ).toBe(true);
    }
  });
});
