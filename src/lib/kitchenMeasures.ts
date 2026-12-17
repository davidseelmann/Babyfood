import { formatCulinaryNumber } from './formatters';
import { formatQuantity } from './groceryAggregator';
import type { MetricUnit } from '../types/recipe';

export interface KitchenMeasure {
  primary: string;
  metricHint?: string;
}

interface MeasureRule {
  unit: 'g' | 'ml';
  /** Weight/volume per 1 kitchen unit */
  perUnit: number;
  singular: string;
  plural: string;
  /** Rounding precision: 0.5 for whole produce/cans, 0.25 for cups, 1 for spoons */
  step: 0.25 | 0.5 | 1;
  /** Optional smaller-amount rule (e.g. tbsp below threshold, cups above) */
  smallThreshold?: number;
  smallPerUnit?: number;
  smallSingular?: string;
  smallPlural?: string;
}

const KITCHEN_RULES: Record<string, MeasureRule> = {
  // Potatoes & root veg
  white_potato: { unit: 'g', perUnit: 200, singular: 'batata média', plural: 'batatas médias', step: 0.5 },
  potato: { unit: 'g', perUnit: 200, singular: 'batata média', plural: 'batatas médias', step: 0.5 },
  sweet_potato: { unit: 'g', perUnit: 250, singular: 'batata-doce média', plural: 'batatas-doces médias', step: 0.5 },
  carrot: { unit: 'g', perUnit: 90, singular: 'cenoura média', plural: 'cenouras médias', step: 0.5 },
  parsnip: { unit: 'g', perUnit: 150, singular: 'pastinaga média', plural: 'pastinagas médias', step: 0.5 },
  beetroot: { unit: 'g', perUnit: 150, singular: 'beterraba média', plural: 'beterrabas médias', step: 0.5 },

  // Vegetables & greens
  zucchini: { unit: 'g', perUnit: 210, singular: 'curgete média', plural: 'curgetes médias', step: 0.5 },
  butternut_squash: { unit: 'g', perUnit: 150, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  leek: { unit: 'g', perUnit: 150, singular: 'alho-francês', plural: 'alhos-franceses', step: 0.5 },
  fresh_tomato: { unit: 'g', perUnit: 150, singular: 'tomate médio', plural: 'tomates médios', step: 0.5 },
  cherry_tomatoes: { unit: 'g', perUnit: 100, singular: 'mão cheia', plural: 'mãos cheias', step: 0.5 },
  red_bell_pepper: { unit: 'g', perUnit: 160, singular: 'pimento médio', plural: 'pimentos médios', step: 0.5 },
  bell_pepper: { unit: 'g', perUnit: 160, singular: 'pimento médio', plural: 'pimentos médios', step: 0.5 },
  eggplant: { unit: 'g', perUnit: 250, singular: 'beringela média', plural: 'beringelas médias', step: 0.5 },
  broccoli_florets: { unit: 'g', perUnit: 90, singular: 'chávena', plural: 'chávenas', step: 0.5 },
  cauliflower: { unit: 'g', perUnit: 100, singular: 'chávena', plural: 'chávenas', step: 0.5 },
  baby_spinach: { unit: 'g', perUnit: 35, singular: 'mão cheia', plural: 'mãos cheias', step: 0.5 },
  kale_greens: { unit: 'g', perUnit: 50, singular: 'mão cheia', plural: 'mãos cheias', step: 0.5 },
  green_beans: { unit: 'g', perUnit: 80, singular: 'mão cheia', plural: 'mãos cheias', step: 0.5 },
  mushrooms: { unit: 'g', perUnit: 80, singular: 'chávena', plural: 'chávenas', step: 0.5 },
  green_peas: {
    unit: 'g',
    perUnit: 140,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 55,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  peas: {
    unit: 'g',
    perUnit: 140,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 55,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  sweet_corn: {
    unit: 'g',
    perUnit: 140,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 55,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  asparagus: { unit: 'g', perUnit: 200, singular: 'molho', plural: 'molhos', step: 0.5 },

  // Herbs & aromatics
  fresh_coriander: {
    unit: 'g',
    perUnit: 25,
    singular: 'ramo pequeno',
    plural: 'ramos pequenos',
    step: 0.5,
    smallThreshold: 12,
    smallPerUnit: 5,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  parsley: {
    unit: 'g',
    perUnit: 25,
    singular: 'ramo pequeno',
    plural: 'ramos pequenos',
    step: 0.5,
    smallThreshold: 12,
    smallPerUnit: 5,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  fresh_mint: {
    unit: 'g',
    perUnit: 20,
    singular: 'ramo pequeno',
    plural: 'ramos pequenos',
    step: 0.5,
    smallThreshold: 10,
    smallPerUnit: 4,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  fresh_ginger: { unit: 'g', perUnit: 5, singular: 'c. chá', plural: 'c. chá', step: 0.5 },

  // Oats, flours, grains & pasta
  rolled_oats: {
    unit: 'g',
    perUnit: 90,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 85,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  oat_flour: {
    unit: 'g',
    perUnit: 110,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  oat_bran: {
    unit: 'g',
    perUnit: 100,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  wheat_flour: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  farro: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  chickpea_flour: {
    unit: 'g',
    perUnit: 110,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  cornstarch: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  tapioca_starch: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  carolino_rice: { unit: 'g', perUnit: 180, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  rice: { unit: 'g', perUnit: 180, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  basmati_rice: { unit: 'g', perUnit: 180, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  brown_rice: { unit: 'g', perUnit: 180, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  quinoa: { unit: 'g', perUnit: 170, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  couscous: { unit: 'g', perUnit: 170, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  polenta: { unit: 'g', perUnit: 160, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  millet: { unit: 'g', perUnit: 170, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  red_lentils: {
    unit: 'g',
    perUnit: 180,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 65,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  pasta_penne: { unit: 'g', perUnit: 90, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  lasagna_sheets: { unit: 'g', perUnit: 20, singular: 'folha', plural: 'folhas', step: 1 },
  sourdough_bread: { unit: 'g', perUnit: 45, singular: 'fatia', plural: 'fatias', step: 0.5 },

  // Legumes & canned goods
  canned_chickpeas: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  chickpeas: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  white_beans: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  black_eyed_peas: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  red_kidney_beans: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  brown_lentils: { unit: 'g', perUnit: 250, singular: 'lata', plural: 'latas', step: 0.5 },
  crushed_tomatoes: { unit: 'g', perUnit: 400, singular: 'lata', plural: 'latas', step: 0.5 },
  canned_tuna: { unit: 'g', perUnit: 80, singular: 'lata', plural: 'latas', step: 0.5 },
  canned_tuna_water: { unit: 'g', perUnit: 80, singular: 'lata', plural: 'latas', step: 0.5 },

  // Dairy & fats
  greek_yogurt: {
    unit: 'g',
    perUnit: 125,
    singular: 'copo',
    plural: 'copos',
    step: 0.5,
    smallThreshold: 95,
    smallPerUnit: 20,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  cottage_cheese: {
    unit: 'g',
    perUnit: 150,
    singular: 'embalagem',
    plural: 'embalagens',
    step: 0.5,
    smallThreshold: 90,
    smallPerUnit: 20,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  ricotta_cheese: {
    unit: 'g',
    perUnit: 150,
    singular: 'requeijão',
    plural: 'requeijões',
    step: 0.5,
    smallThreshold: 75,
    smallPerUnit: 20,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  ricotta_requeijao: {
    unit: 'g',
    perUnit: 150,
    singular: 'requeijão',
    plural: 'requeijões',
    step: 0.5,
    smallThreshold: 75,
    smallPerUnit: 20,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  fresh_cheese_pt: { unit: 'g', perUnit: 150, singular: 'queijo fresco', plural: 'queijos frescos', step: 0.5 },
  mozzarella: {
    unit: 'g',
    perUnit: 100,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 65,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  cheddar_cheese: {
    unit: 'g',
    perUnit: 100,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 65,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  unsalted_butter: { unit: 'g', perUnit: 15, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },

  // Fruits, nuts & seeds
  blueberries: { unit: 'g', perUnit: 140, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  raspberries: { unit: 'g', perUnit: 125, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  strawberry: { unit: 'g', perUnit: 150, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  dates: { unit: 'g', perUnit: 20, singular: 'tâmara', plural: 'tâmaras', step: 1 },
  dried_apricots: { unit: 'g', perUnit: 10, singular: 'alperce', plural: 'alperces', step: 1 },
  almond_butter: { unit: 'g', perUnit: 15, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  shredded_coconut: { unit: 'g', perUnit: 8, singular: 'c. sopa', plural: 'c. sopa', step: 1 },
  walnut_meal: { unit: 'g', perUnit: 8, singular: 'c. sopa', plural: 'c. sopa', step: 1 },

  // Fish & poultry cuts
  salmon_fillet: { unit: 'g', perUnit: 125, singular: 'lombo', plural: 'lombos', step: 0.5 },
  hake_white_fish: { unit: 'g', perUnit: 125, singular: 'lombo', plural: 'lombos', step: 0.5 },
  hake_fillet: { unit: 'g', perUnit: 125, singular: 'medalhão', plural: 'medalhões', step: 0.5 },
  cod_fillet_desalted: { unit: 'g', perUnit: 150, singular: 'lombo', plural: 'lombos', step: 0.5 },
  chicken_thigh: { unit: 'g', perUnit: 140, singular: 'coxa', plural: 'coxas', step: 0.5 },
  chicken_breast: { unit: 'g', perUnit: 180, singular: 'peito', plural: 'peitos', step: 0.5 },

  // Liquids (ml)
  milk: {
    unit: 'ml',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  coconut_milk: {
    unit: 'ml',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  kefir: {
    unit: 'ml',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  tomato_passata: {
    unit: 'ml',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  whole_spelt_flour: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  corn_flour: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  brown_sugar: {
    unit: 'g',
    perUnit: 160,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 60,
    smallPerUnit: 12,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  flaxseed_meal: { unit: 'g', perUnit: 7, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  cocoa_powder: { unit: 'g', perUnit: 8, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  corn_flakes: { unit: 'g', perUnit: 60, singular: 'chávena', plural: 'chávenas', step: 0.25 },
  sesame_seeds: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  vanilla_extract: { unit: 'ml', perUnit: 5, singular: 'c. chá', plural: 'c. chá', step: 0.5 },
  almond_flour: {
    unit: 'g',
    perUnit: 100,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 60,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  pecans: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  breadcrumbs: { unit: 'g', perUnit: 7, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  brussels_sprouts: { unit: 'g', perUnit: 100, singular: 'chávena', plural: 'chávenas', step: 0.5 },
  carob_powder: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  chestnut_flour: {
    unit: 'g',
    perUnit: 120,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 60,
    smallPerUnit: 10,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  plant_milk: {
    unit: 'ml',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  raw_cashews: {
    unit: 'g',
    perUnit: 150,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 60,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  hazelnuts: {
    unit: 'g',
    perUnit: 130,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 50,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  apple_puree: {
    unit: 'g',
    perUnit: 240,
    singular: 'chávena',
    plural: 'chávenas',
    step: 0.25,
    smallThreshold: 75,
    smallPerUnit: 15,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  vegetable_spread: { unit: 'g', perUnit: 15, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  parmesan_cheese: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  tomato_paste: { unit: 'g', perUnit: 15, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  mascarpone: {
    unit: 'g',
    perUnit: 250,
    singular: 'embalagem',
    plural: 'embalagens',
    step: 0.5,
    smallThreshold: 120,
    smallPerUnit: 20,
    smallSingular: 'c. sopa',
    smallPlural: 'c. sopa',
  },
  sunflower_seeds: { unit: 'g', perUnit: 10, singular: 'c. sopa', plural: 'c. sopa', step: 0.5 },
  red_cabbage: { unit: 'g', perUnit: 100, singular: 'chávena', plural: 'chávenas', step: 0.5 },
};

function roundToStep(value: number, step: 0.25 | 0.5 | 1): number {
  const effectiveStep = step === 0.5 && value >= 5 ? 1 : step;
  const rounded = Math.round(value / effectiveStep) * effectiveStep;
  return Math.max(effectiveStep, rounded);
}

/**
 * Formats an ingredient quantity into intuitive Portuguese home-cooking measures
 * (e.g. "1 batata média", "5 c. sopa", "1½ chávenas") for CookView / HandsFreeCookModal.
 * Shopping lists continue using exact metric quantities via formatQuantity().
 */
export function formatKitchenQuantity(
  canonicalId: string,
  quantity: number,
  unit: MetricUnit,
): KitchenMeasure {
  const exactMetric = formatQuantity(quantity, unit);
  if (unit !== 'g' && unit !== 'ml') {
    return { primary: exactMetric };
  }

  const rule = KITCHEN_RULES[canonicalId];
  if (!rule || rule.unit !== unit) {
    // Generic fallback for other liquids (ml) not explicitly listed
    if (unit === 'ml') {
      if (quantity <= 75) {
        const tbsp = roundToStep(quantity / 15, quantity >= 30 ? 1 : 0.5);
        return {
          primary: `${formatCulinaryNumber(tbsp)} c. sopa`,
          metricHint: exactMetric,
        };
      }
      const cups = roundToStep(quantity / 240, 0.25);
      const label = cups > 1 ? 'chávenas' : 'chávena';
      return {
        primary: `${formatCulinaryNumber(cups)} ${label}`,
        metricHint: exactMetric,
      };
    }
    return { primary: exactMetric };
  }

  if (
    rule.smallThreshold !== undefined &&
    rule.smallPerUnit !== undefined &&
    rule.smallSingular &&
    rule.smallPlural &&
    quantity <= rule.smallThreshold
  ) {
    const rawSmall = quantity / rule.smallPerUnit;
    const roundedSmall = roundToStep(rawSmall, rawSmall >= 2 ? 1 : 0.5);
    const label = roundedSmall > 1 ? rule.smallPlural : rule.smallSingular;
    return {
      primary: `${formatCulinaryNumber(roundedSmall)} ${label}`,
      metricHint: exactMetric,
    };
  }

  const raw = quantity / rule.perUnit;
  const rounded = roundToStep(raw, rule.step);
  const label = rounded > 1 ? rule.plural : rule.singular;

  return {
    primary: `${formatCulinaryNumber(rounded)} ${label}`,
    metricHint: exactMetric,
  };
}
