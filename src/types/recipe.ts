export type BracketKey = '6_9m' | '9_12m' | '12_24m' | '2_4y' | '4y_plus';

export type MetricUnit = 'g' | 'ml' | 'pcs' | 'tbsp' | 'tsp';

export type Aisle =
  | 'Produce'
  | 'Meat & Fish'
  | 'Dairy & Eggs'
  | 'Bakery'
  | 'Frozen'
  | 'Pantry';

export type Allergen =
  | 'dairy'
  | 'egg'
  | 'peanut'
  | 'tree_nut'
  | 'fish'
  | 'shellfish'
  | 'soy'
  | 'wheat'
  | 'sesame';

export type CutShape =
  | 'finger-strip'
  | 'pincer-dice'
  | 'quartered-lengthwise'
  | 'smashed-flat'
  | 'flaked-fine'
  | 'fork-mash';

export type MealSlotType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type ApplianceId = 'ninja-foodi-power' | 'ninja-crispi-pro-xl';

export type EnabledSlots = Record<MealSlotType, boolean>;

export interface Ingredient {
  canonical_id: string;
  name: string;
  quantity: number;
  unit: MetricUnit;
  aisle: Aisle;
  is_pantry_staple: boolean;
}

export interface RecipeStep {
  order: number;
  text: string;
  is_seasoning_split_point: boolean;
}

export interface AgeAdaptation {
  cut_and_texture: string;
  serving_note: string;
  cut_shape?: CutShape;
}

export type RecipeDifficulty = 'simples' | 'media' | 'elaborada';

export interface Recipe {
  id: string;
  title: string;
  image_url: string;
  meal_slot?: MealSlotType;
  appliances?: ApplianceId[];
  difficulty?: RecipeDifficulty;
  chef_tip?: string;
  prep_minutes: number;
  cook_minutes: number;
  base_servings: number;
  min_age_months: number;
  allergens: Allergen[];
  ingredients: Ingredient[];
  steps: RecipeStep[];
  age_adaptations: Record<BracketKey, AgeAdaptation>;
}

export type DayPlan = Record<MealSlotType, string>;

export type WeekSlotKey = 'current' | 'next';

export interface WeekData {
  week_id: string;
  generated_at: string;
  planned_ids: string[];
  breakfast_ids?: string[];
  lunch_ids?: string[];
  snack_ids?: string[];
  recipes: Recipe[];
}

export interface HouseholdConfig {
  adults: number;
  activeBrackets: BracketKey[];
  excludedAllergens: Allergen[];
}

export interface WeekPlanState {
  weekId: string;
  household: HouseholdConfig;
  enabledSlots: EnabledSlots;
  plannedIds: string[];
  weekGrid: DayPlan[];
  lockedIndices: number[];
  checkedGroceries: Record<string, boolean>;
  hidePantryStaples: boolean;
  customItems: CustomGroceryItem[];
  prepChecked: Record<string, Record<string, boolean>>;
  stepsChecked: Record<string, Record<number, boolean>>;
  selectedCookRecipeId: string | null;
  batchDoses: Record<string, number>;
}

export interface GroceryItem {
  key: string;
  canonical_id: string;
  name: string;
  quantity: number;
  unit: MetricUnit;
  aisle: Aisle;
  is_pantry_staple: boolean;
  meals: string[];
}

export interface CustomGroceryItem {
  id: string;
  name: string;
  aisle: Aisle;
  checked: boolean;
}

export type FirstFoodCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Proteins & Iron'
  | 'Grains'
  | 'Dairy & Fats'
  | 'Allergens';

export type ChokingRiskLevel = 'low' | 'moderate' | 'high';

export interface FirstFoodDetailedGuide {
  prep9m: string;
  prep12m: string;
  nutritionTip: string;
  chokingRisk: ChokingRiskLevel;
  chokingNote?: string;
  pairings: string[];
}

export interface FirstFoodItem {
  id: string;
  name: string;
  ptName: string;
  category: FirstFoodCategory;
  allergen?: Allergen;
  prep6m: string;
  canonicalIds: string[];
}

export type GuideCategory =
  | 'seguranca'
  | 'progressao'
  | 'nutricao'
  | 'cozinha';

export interface FeedingGuideSection {
  heading: string;
  body: string;
  bullets?: string[];
  callout?: {
    tone: 'tip' | 'warning' | 'info';
    title: string;
    text: string;
  };
}

export interface FeedingGuideComparisonRow {
  topic: string;
  left: string;
  right: string;
}

export interface FeedingGuide {
  id: string;
  title: string;
  subtitle: string;
  category: GuideCategory;
  ageRange: string;
  readMinutes: number;
  summary: string;
  keyTakeaways: string[];
  sections: FeedingGuideSection[];
  comparisonTable?: {
    leftHeader: string;
    rightHeader: string;
    rows: FeedingGuideComparisonRow[];
  };
  cutShapes?: Array<{
    shape: CutShape;
    ageLabel: string;
    examples: string;
  }>;
  sources: string[];
}

export type TriedFoodReaction = 'loved' | 'neutral' | 'watch';

export interface TriedFoodEntry {
  triedAt: string;
  reaction?: TriedFoodReaction;
  exposures?: number;
}

export interface CustomFirstFood {
  id: string;
  name: string;
  category: FirstFoodCategory;
}
