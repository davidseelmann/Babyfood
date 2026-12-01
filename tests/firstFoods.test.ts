import { describe, expect, it } from 'vitest';
import { FEEDING_GUIDES } from '../src/lib/feedingGuides';
import {
  FIRST_FOODS_CATALOG,
  TOP_9_ALLERGENS,
  getTriedAllergenExposures,
} from '../src/lib/firstFoods';
import {
  FIRST_FOOD_DETAILED_GUIDES,
  getDetailedFirstFoodGuide,
} from '../src/lib/firstFoodsGuides';
import { parseStepTimers } from '../src/lib/stepTimers';

describe('100 First Foods & Top-9 Allergens Tracker', () => {
  it('contains exactly 100 unique curated first foods and all Top-9 allergens', () => {
    expect(FIRST_FOODS_CATALOG).toHaveLength(100);
    const ids = new Set(FIRST_FOODS_CATALOG.map((f) => f.id));
    expect(ids.size).toBe(100);
    expect(TOP_9_ALLERGENS).toHaveLength(9);
    expect(TOP_9_ALLERGENS).toContain('sesame');
  });

  it('provides a dedicated detailed multi-age guide for every single one of the 100 foods', () => {
    for (const food of FIRST_FOODS_CATALOG) {
      expect(FIRST_FOOD_DETAILED_GUIDES[food.id], `Missing detailed guide for ${food.id}`).toBeDefined();
      const guide = getDetailedFirstFoodGuide(food);
      expect(guide.prep9m.length).toBeGreaterThan(15);
      expect(guide.prep12m.length).toBeGreaterThan(15);
      expect(guide.nutritionTip.length).toBeGreaterThan(15);
      expect(guide.pairings.length).toBeGreaterThanOrEqual(3);
      expect(['low', 'moderate', 'high']).toContain(guide.chokingRisk);
    }
  });

  it('calculates 3-day allergen exposure counts across tried foods', () => {
    const exposures = getTriedAllergenExposures({
      egg: { exposures: 2 },
      tahini_sesame: { exposures: 3 },
      salmon: { exposures: 1 },
    });

    expect(exposures.egg).toBe(2);
    expect(exposures.sesame).toBe(3);
    expect(exposures.fish).toBe(1);
    expect(exposures.peanut).toBe(0);
  });
});

describe('Comprehensive Feeding Guides Library', () => {
  it('provides 8 thorough multi-section PT-PT guides covering safety, progression, nutrition, and family cooking', () => {
    expect(FEEDING_GUIDES.length).toBeGreaterThanOrEqual(8);
    const categories = new Set(FEEDING_GUIDES.map((g) => g.category));
    expect(categories).toEqual(new Set(['seguranca', 'progressao', 'nutricao', 'cozinha']));

    for (const guide of FEEDING_GUIDES) {
      expect(guide.keyTakeaways.length).toBeGreaterThanOrEqual(3);
      expect(guide.sections.length).toBeGreaterThanOrEqual(2);
      expect(guide.sources.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('parseStepTimers', () => {
  it('extracts single and range minute and second durations cleanly (EN & PT-PT)', () => {
    const timers = parseStepTimers(
      'Roast 15 minutes, then bake 10–12 minutes until golden.',
      2,
    );
    expect(timers).toHaveLength(2);
    expect(timers[0]).toMatchObject({ label: '15 min', seconds: 900 });
    expect(timers[1]).toMatchObject({ label: '10–12 min', seconds: 720 });

    const ptTimers = parseStepTimers(
      'Toste as especiarias 30 segundos, cozinhe 12 minutos em lume brando e deixe repousar 5 min.',
      3,
    );
    expect(ptTimers).toHaveLength(3);
    expect(ptTimers[0]).toMatchObject({ label: '30 seg', seconds: 30 });
    expect(ptTimers[1]).toMatchObject({ label: '12 min', seconds: 720 });
    expect(ptTimers[2]).toMatchObject({ label: '5 min', seconds: 300 });
  });
});
