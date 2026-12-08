import type { Recipe } from '../types/recipe';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export const SEASON_META: Record<
  Season,
  { label: string; shortLabel: string; summary: string }
> = {
  winter: {
    label: 'Inverno',
    shortLabel: 'Inverno',
    summary: 'Pratos quentes, sopas, papas e muffins',
  },
  spring: {
    label: 'Primavera',
    shortLabel: 'Primavera',
    summary: 'Legumes verdes, morangos e pratos equilibrados',
  },
  summer: {
    label: 'Verão',
    shortLabel: 'Verão',
    summary: 'Iogurtes, gelados naturais e fruta fresca',
  },
  autumn: {
    label: 'Outono',
    shortLabel: 'Outono',
    summary: 'Abóbora, batata-doce, pera e assados',
  },
};

const ISO_WEEK_RE = /^(\d{4})-W(\d{2})$/;

function monthToSeason(month1Based: number): Season {
  if (month1Based === 12 || month1Based <= 2) return 'winter';
  if (month1Based >= 3 && month1Based <= 5) return 'spring';
  if (month1Based >= 6 && month1Based <= 8) return 'summer';
  return 'autumn';
}

export function getSeasonForDate(date: Date = new Date()): Season {
  return monthToSeason(date.getMonth() + 1);
}

/**
 * Resolves the Northern Hemisphere (Portugal) meteorological season for an ISO week ID
 * using the ISO week's Thursday (which determines the calendar month/year of the week).
 */
export function getSeasonForWeek(weekId: string): Season {
  const match = weekId.match(ISO_WEEK_RE);
  if (!match) return getSeasonForDate();
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) {
    return getSeasonForDate();
  }
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(Date.UTC(year, 0, 4 - (jan4Day - 1)));
  const thursday = new Date(
    week1Monday.getTime() + ((week - 1) * 7 + 3) * 86_400_000,
  );
  return monthToSeason(thursday.getUTCMonth() + 1);
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const FRESH_COOL_PATTERNS: RegExp[] = [
  /\bgelado\b/,
  /\bnice\s+cream\b/,
  /\bsmoothie\b/,
  /\bbatido\b/,
  /\badormecida\b/,
  /\bpudim\s+de\s+chia\b/,
  /\bcheesecake\b/,
  /\bmousse\b/,
  /\bpratinho\b/,
  /\btaca\b/,
  /\bsalada\b/,
  /\bgaspacho\b/,
  /\bgazpacho\b/,
  /\btzatziki\b/,
  /\bguacamole\b/,
  /\bbaba\s+ganoush\b/,
  /\bhumus\b/,
  /\bfria\b/,
  /\bwrap\b/,
  /\benroladinhos\b/,
  /\btacos\b/,
  /\bquesadilla\b/,
  /\bonigiri\b/,
  /\btortitas\b/,
  /\bpapa\s+de\s+iogurte\b/,
  /\biogurte\s+grego\s+com\b/,
];

const WARM_RICH_PATTERNS: RegExp[] = [
  /\bmuffins?\b/,
  /\bqueques?\b/,
  /\bminiqueques?\b/,
  /\bbolos?\b/,
  /\bpao\s+de\s+banana\b/,
  /\bbanana\s+bread\b/,
  /\bscones?\b/,
  /\bbroinhas?\b/,
  /\bcroissants?\b/,
  /\bbolachas?\b/,
  /\bbolachinhas?\b/,
  /\bcookies?\b/,
  /\bbarrinhas?\b/,
  /\blinguas\s+de\s+veado\b/,
  /\bwaffles?\b/,
  /\bpanquecas?\b/,
  /\bminipanquecas?\b/,
  /\brabanada\b/,
  /\btorradas\s+francesas\b/,
  /\bpudim\s+de\s+pao\b/,
  /\bchocolate\s+quente\b/,
  /\bpolenta\b/,
  /\bporridge\b/,
  /\bsopa\b/,
  /\bcaldo\b/,
  /\bcanja\b/,
  /\bminestrone\b/,
  /\bestufad[ao]s?\b/,
  /\bensopado\b/,
  /\bfeijoada\b/,
  /\brancho\b/,
  /\bjardineira\b/,
  /\bcaldeirada\b/,
  /\bcataplana\b/,
  /\bacorda\b/,
  /\brisotto\b/,
  /\bcaril\b/,
  /\bdal\b/,
  /\btikka\b/,
  /\btagine\b/,
  /\bstrogonoff\b/,
  /\bchili\b/,
  /\bmaafe\b/,
  /\bbolonhesa\b/,
  /\blasanha\b/,
  /\bempadao\b/,
  /\bmoussaka\b/,
  /\bcanelones\b/,
  /\bgratinado\b/,
  /\bquiche\b/,
  /\brolo\s+de\s+carne\b/,
  /\bassad[ao]s?\b/,
  /\bno\s+forno\b/,
  /\barroz\s+de\s+pato\b/,
  /\balentejana\b/,
  /\bmoqueca\b/,
  /\borzotto\b/,
  /\bcevadinha\b/,
  /\bpateis\b/,
  /\bcroquetes\b/,
  /\balmondegas\b/,
  /\bnuggets\b/,
  /\bempadinhas\b/,
  /\bbolinhos\b/,
  /\btarteletes\b/,
];

const WARM_SPICE_IDS = new Set([
  'ground_cinnamon',
  'cinnamon',
  'cinnamon_stick',
  'nutmeg',
  'clove',
  'cardamom',
  'fresh_ginger',
  'ground_ginger',
  'ground_cumin',
  'ground_turmeric',
]);

const COOL_DAIRY_IDS = new Set([
  'greek_yogurt',
  'kefir',
  'cottage_cheese',
  'fresh_cheese_pt',
]);

const WINTER_PRODUCE_IDS = new Set([
  'butternut_squash',
  'chestnuts',
  'persimmon',
  'quince_apple',
  'parsnip',
  'turnip',
  'turnip_greens',
  'brussels_sprouts',
  'kale',
  'kale_greens',
  'leek',
  'orange',
  'sweet_potato',
  'cauliflower',
  'beetroot',
  'pear',
  'apple',
  'kiwi',
  'broccoli_florets',
  'oat_flour',
  'rolled_oats',
]);

const HEAVY_WINTER_PRODUCE_IDS = new Set([
  'chestnuts',
  'persimmon',
  'quince_apple',
  'parsnip',
  'turnip',
  'turnip_greens',
  'brussels_sprouts',
  'kale',
  'kale_greens',
  'butternut_squash',
]);

const PEAK_SUMMER_PRODUCE_IDS = new Set([
  'watermelon',
  'melon',
  'peach',
  'nectarine',
  'apricot',
  'fig',
  'cherries',
  'plum',
  'cucumber',
  'fresh_mint',
]);

const SECONDARY_SUMMER_VEG_IDS = new Set([
  'zucchini',
  'eggplant',
  'cherry_tomatoes',
  'fresh_tomato',
  'fresh_basil',
]);

const SUMMER_PRODUCE_IDS = new Set([
  ...PEAK_SUMMER_PRODUCE_IDS,
  ...SECONDARY_SUMMER_VEG_IDS,
  'bell_pepper',
  'red_bell_pepper',
  'green_beans',
  'blackberry',
  'raspberries',
  'blueberries',
  'strawberry',
  'grapes',
  'mango',
  'papaya',
  'pineapple',
  'avocado',
]);

const SPRING_PRODUCE_IDS = new Set([
  'asparagus',
  'fava_beans',
  'green_peas',
  'peas',
  'strawberry',
  'apricot',
  'cherries',
  'fennel',
  'baby_spinach',
  'fresh_mint',
  'artichoke',
]);

const AUTUMN_PRODUCE_IDS = new Set([
  'butternut_squash',
  'sweet_potato',
  'chestnuts',
  'persimmon',
  'quince_apple',
  'pear',
  'apple',
  'mushrooms',
  'beetroot',
  'parsnip',
  'leek',
  'grapes',
  'fig',
  'kale',
  'oat_flour',
  'rolled_oats',
]);

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((re) => re.test(text));
}

function computeThermalScore(recipe: Recipe, uniqueIds: Set<string>): number {
  const norm = normalizeText(`${recipe.id.replace(/-/g, ' ')} ${recipe.title}`);
  const isFreshCoolTitle =
    matchesAny(norm, FRESH_COOL_PATTERNS) ||
    ((recipe.meal_slot === 'snack' || recipe.meal_slot === 'breakfast') &&
      /\bfresc[ao]s?\b/.test(norm));

  const isColdOatsOrYogurt = /\b(adormecida|overnight|iogurte)\b/.test(norm);
  const isWarmPorridge = !isColdOatsOrYogurt && /\bpapas?\b/.test(norm);
  const isWarmCreamSoup =
    (recipe.meal_slot === 'lunch' ||
      recipe.meal_slot === 'dinner' ||
      recipe.meal_slot === undefined) &&
    !/\bgelado\b/.test(norm) &&
    /\bcreme\b/.test(norm);

  const isWarmRichTitle =
    !isFreshCoolTitle &&
    (isWarmPorridge || isWarmCreamSoup || matchesAny(norm, WARM_RICH_PATTERNS));

  const hasWarmSpice = [...uniqueIds].some((id) => WARM_SPICE_IDS.has(id));
  const hasCoolDairy = [...uniqueIds].some((id) => COOL_DAIRY_IDS.has(id));

  let thermal = 0;

  if (isFreshCoolTitle) {
    thermal = -4;
    if (recipe.cook_minutes === 0) thermal -= 2;
  } else if (isWarmRichTitle) {
    thermal = 3.5;
    if (recipe.cook_minutes >= 25) thermal += 1;
    if (hasWarmSpice) thermal += 1;
  } else {
    if (recipe.cook_minutes === 0) thermal -= 2.5;
    else if (recipe.cook_minutes >= 25) thermal += 1.5;
    if (hasWarmSpice) thermal += 1;
  }

  if (hasCoolDairy && recipe.cook_minutes === 0) {
    thermal -= 1.5;
  }

  return thermal;
}

/**
 * Scores how well a recipe fits the target season in [-7.5, +7.5].
 * Positive = great seasonal match; negative = out-of-season dish.
 */
export function scoreSeasonality(recipe: Recipe, season: Season): number {
  const uniqueIds = new Set(recipe.ingredients.map((i) => i.canonical_id));
  const thermal = computeThermalScore(recipe, uniqueIds);

  let score = 0;

  if (season === 'winter') {
    let winterProd = 0;
    let peakSummer = 0;
    let secondarySummer = 0;
    for (const id of uniqueIds) {
      if (WINTER_PRODUCE_IDS.has(id)) winterProd += 1;
      if (PEAK_SUMMER_PRODUCE_IDS.has(id)) peakSummer += 1;
      else if (SECONDARY_SUMMER_VEG_IDS.has(id)) secondarySummer += 1;
    }
    score =
      thermal * 0.9 +
      Math.min(3, winterProd * 1.0) -
      Math.min(4.5, peakSummer * 1.8) -
      Math.min(1.5, secondarySummer * 0.5);
  } else if (season === 'summer') {
    let summerProd = 0;
    let heavyWinter = 0;
    for (const id of uniqueIds) {
      if (SUMMER_PRODUCE_IDS.has(id)) summerProd += 1;
      if (HEAVY_WINTER_PRODUCE_IDS.has(id)) heavyWinter += 1;
    }
    score =
      -thermal * 0.95 +
      Math.min(3.5, summerProd * 1.3) -
      Math.min(3.5, heavyWinter * 1.4);
  } else if (season === 'spring') {
    let springProd = 0;
    let heavyWinter = 0;
    for (const id of uniqueIds) {
      if (SPRING_PRODUCE_IDS.has(id)) springProd += 1;
      if (
        id === 'chestnuts' ||
        id === 'persimmon' ||
        id === 'quince_apple' ||
        id === 'brussels_sprouts'
      ) {
        heavyWinter += 1;
      }
    }
    score =
      -thermal * 0.25 +
      Math.min(3, springProd * 1.2) -
      Math.min(2, heavyWinter * 0.6);
  } else {
    // autumn
    let autumnProd = 0;
    let peakSummer = 0;
    for (const id of uniqueIds) {
      if (AUTUMN_PRODUCE_IDS.has(id)) autumnProd += 1;
      if (id === 'watermelon' || id === 'melon' || id === 'cucumber') {
        peakSummer += 1;
      }
    }
    score =
      thermal * 0.45 +
      Math.min(3, autumnProd * 1.1) -
      Math.min(2.5, peakSummer * 1.0);
  }

  const clamped = Math.max(-7.5, Math.min(7.5, score));
  return Number(clamped.toFixed(2));
}
