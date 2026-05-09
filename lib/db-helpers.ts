import { sql } from "@/lib/db";
import { normalizeWeekStartToSundayIso } from "@/lib/week-utils";
import type {
  FeedbackSignal,
  Ingredient,
  MealPlanSlot,
  PreferenceScores,
  Recipe,
  UserPreferences,
  WeeklyMealPlan,
} from "@/lib/types";

type DbRow = Record<string, unknown>;

type RecipeFilters = {
  search?: string;
  cuisine?: string;
  favoritesOnly?: boolean;
};

type MealPlanSlotInput = {
  recipeId: string;
  startDay: number;
  endDay: number;
  slotOrder: number;
};

const DEFAULT_PREFERENCES: UserPreferences = {
  allergies: [],
  dislikes: [],
  preferredCuisines: [],
  kitchenEquipment: [],
  pantryStaples: [],
  chefInstructions: "",
  calorieTarget: 600,
  proteinTarget: 40,
  carbsTarget: 75,
  fatTarget: 20,
  batchSize: 3,
  servings: 2,
  noveltyMode: "balanced",
  onboardingComplete: false,
};

const PREFERENCE_FIELDS: Array<keyof UserPreferences> = [
  "allergies",
  "dislikes",
  "preferredCuisines",
  "kitchenEquipment",
  "pantryStaples",
  "chefInstructions",
  "calorieTarget",
  "proteinTarget",
  "carbsTarget",
  "fatTarget",
  "batchSize",
  "servings",
  "noveltyMode",
  "onboardingComplete",
];

function snakeToCamelKey(value: string): string {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function camelToSnakeKey(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function mapObjectKeys(
  value: DbRow,
  mapper: (key: string) => string,
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(value)) {
    mapped[mapper(key)] = item;
  }

  return mapped;
}

function toCamelObject(value: DbRow): Record<string, unknown> {
  return mapObjectKeys(value, snakeToCamelKey);
}

function toSnakeObject(value: DbRow): Record<string, unknown> {
  return mapObjectKeys(value, camelToSnakeKey);
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return fallback;
}

function asNullableString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return null;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }

  return [];
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  return fallback;
}

function asObject(value: unknown): DbRow {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as DbRow;
  }

  return {};
}

function asIngredients(value: unknown): Ingredient[] {
  if (Array.isArray(value)) {
    return value as Ingredient[];
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as Ingredient[]) : [];
    } catch {
      return [];
    }
  }

  return [];
}

function toFeedback(value: unknown): Recipe["feedback"] {
  if (value === "thumbs_up" || value === "thumbs_down") {
    return value;
  }

  return null;
}

function toRecipeSource(value: unknown): Recipe["source"] {
  if (
    value === "ai_generated" ||
    value === "user_uploaded" ||
    value === "user_modified"
  ) {
    return value;
  }

  return "ai_generated";
}

function toNoveltyMode(value: unknown): UserPreferences["noveltyMode"] {
  if (value === "reliable" || value === "balanced" || value === "adventurous") {
    return value;
  }

  return "balanced";
}

function toBatchSize(value: unknown): UserPreferences["batchSize"] {
  return asNumber(value) === 2 ? 2 : 3;
}

function normalizeWeekStartToSunday(weekStart: string): string {
  const normalized = normalizeWeekStartToSundayIso(weekStart);
  if (!normalized) {
    throw new Error("Invalid weekStart date");
  }

  return normalized;
}

function mapPreferencesRow(row: DbRow): UserPreferences {
  const camel = toCamelObject(row);

  return {
    allergies: asStringArray(camel.allergies),
    dislikes: asStringArray(camel.dislikes),
    preferredCuisines: asStringArray(camel.preferredCuisines),
    kitchenEquipment: asStringArray(camel.kitchenEquipment),
    pantryStaples: asStringArray(camel.pantryStaples),
    chefInstructions: asString(camel.chefInstructions),
    calorieTarget: asNumber(camel.calorieTarget, 600),
    proteinTarget: asNumber(camel.proteinTarget, 40),
    carbsTarget: asNumber(camel.carbsTarget, 75),
    fatTarget: asNumber(camel.fatTarget, 20),
    batchSize: toBatchSize(camel.batchSize),
    servings: asNumber(camel.servings, 2),
    noveltyMode: toNoveltyMode(camel.noveltyMode),
    onboardingComplete: asBoolean(camel.onboardingComplete),
  };
}

function mapRecipeRow(row: DbRow): Recipe {
  const camel = toCamelObject(row);

  return {
    id: asString(camel.id),
    name: asString(camel.name),
    description: asString(camel.description),
    cuisine: asString(camel.cuisine),
    proteinType: asString(camel.proteinType),
    prepTime: asNumber(camel.prepTime),
    cookTime: asNumber(camel.cookTime),
    servings: asNumber(camel.servings, 4),
    calories: asNumber(camel.calories),
    protein: asNumber(camel.protein),
    carbs: asNumber(camel.carbs),
    fat: asNumber(camel.fat),
    ingredients: asIngredients(camel.ingredients),
    instructions: asStringArray(camel.instructions),
    cookingMethod: asString(camel.cookingMethod),
    texture: asString(camel.texture),
    flavorProfile: asString(camel.flavorProfile),
    mealFormat: asString(camel.mealFormat),
    effortLevel: asString(camel.effortLevel),
    reheatQuality: asString(camel.reheatQuality),
    isFavorite: asBoolean(camel.isFavorite),
    feedback: toFeedback(camel.feedback),
    isHidden: asBoolean(camel.isHidden),
    dislikeReasons: asStringArray(camel.dislikeReasons),
    isUserUploaded: asBoolean(camel.isUserUploaded),
    source: toRecipeSource(camel.source),
    createdAt: asString(camel.createdAt),
  };
}

function mapFeedbackRow(row: DbRow): FeedbackSignal {
  const camel = toCamelObject(row);

  return {
    id: asString(camel.id),
    recipeId: asNullableString(camel.recipeId),
    recipeName: asString(camel.recipeName),
    cuisine: asString(camel.cuisine),
    proteinType: asString(camel.proteinType),
    signal: asString(camel.signal) as FeedbackSignal["signal"],
    createdAt: asString(camel.createdAt),
  };
}

async function ensurePreferencesRow(): Promise<void> {
  await sql`
    INSERT INTO user_preferences (id, allergies, batch_size, servings, calorie_target, protein_target, onboarding_complete)
    VALUES (1, '{}', 3, 2, 600, 40, FALSE)
    ON CONFLICT (id) DO NOTHING
  `;
}

export async function getPreferences(): Promise<UserPreferences> {
  await ensurePreferencesRow();

  const rows = (await sql`SELECT * FROM user_preferences WHERE id = 1 LIMIT 1`) as DbRow[];
  const row = rows[0];

  return row ? mapPreferencesRow(row) : DEFAULT_PREFERENCES;
}

export async function updatePreferences(data: Partial<UserPreferences>): Promise<void> {
  await ensurePreferencesRow();

  const picked: DbRow = {};
  for (const key of PREFERENCE_FIELDS) {
    const value = data[key];
    if (value !== undefined) {
      picked[key] = value;
    }
  }

  const snakeData = toSnakeObject(picked);
  const entries = Object.entries(snakeData).filter(([, value]) => value !== undefined);

  if (entries.length === 0) {
    return;
  }

  const setClauses = entries.map(([key], index) => `${key} = $${index + 1}`);
  const values = entries.map(([, value]) => value);

  await sql.query(
    `UPDATE user_preferences SET ${setClauses.join(", ")}, updated_at = NOW() WHERE id = 1`,
    values,
  );
}

export async function getRecipes(filters?: RecipeFilters): Promise<Recipe[]> {
  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (filters?.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    whereClauses.push(`(name ILIKE $${idx} OR COALESCE(description, '') ILIKE $${idx})`);
  }

  if (filters?.cuisine) {
    params.push(filters.cuisine);
    whereClauses.push(`cuisine = $${params.length}`);
  }

  if (filters?.favoritesOnly) {
    whereClauses.push("is_favorite = TRUE");
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
  const rows = (await sql.query(
    `SELECT * FROM recipes ${whereSql} ORDER BY created_at DESC`,
    params,
  )) as DbRow[];

  return rows.map(mapRecipeRow);
}

export async function getRecipeCuisines(): Promise<string[]> {
  const rows = (await sql`
    SELECT DISTINCT cuisine
    FROM recipes
    WHERE COALESCE(TRIM(cuisine), '') <> ''
      AND is_hidden = FALSE
    ORDER BY cuisine ASC
  `) as DbRow[];

  return rows
    .map((row) => asString(row.cuisine).trim())
    .filter((cuisine) => cuisine.length > 0);
}

export async function getRecipeById(id: string): Promise<Recipe | null> {
  const rows = (await sql`SELECT * FROM recipes WHERE id = ${id} LIMIT 1`) as DbRow[];
  const row = rows[0];

  return row ? mapRecipeRow(row) : null;
}

export async function upsertRecipe(recipe: Partial<Recipe>): Promise<Recipe> {
  const existing = recipe.id ? await getRecipeById(recipe.id) : null;

  const merged: Recipe = {
    id: recipe.id ?? existing?.id ?? "",
    name: recipe.name ?? existing?.name ?? "Untitled Recipe",
    description: recipe.description ?? existing?.description ?? "",
    cuisine: recipe.cuisine ?? existing?.cuisine ?? "",
    proteinType: recipe.proteinType ?? existing?.proteinType ?? "",
    prepTime: recipe.prepTime ?? existing?.prepTime ?? 0,
    cookTime: recipe.cookTime ?? existing?.cookTime ?? 0,
    servings: recipe.servings ?? existing?.servings ?? 4,
    calories: recipe.calories ?? existing?.calories ?? 0,
    protein: recipe.protein ?? existing?.protein ?? 0,
    carbs: recipe.carbs ?? existing?.carbs ?? 0,
    fat: recipe.fat ?? existing?.fat ?? 0,
    ingredients: recipe.ingredients ?? existing?.ingredients ?? [],
    instructions: recipe.instructions ?? existing?.instructions ?? [],
    cookingMethod: recipe.cookingMethod ?? existing?.cookingMethod ?? "",
    texture: recipe.texture ?? existing?.texture ?? "",
    flavorProfile: recipe.flavorProfile ?? existing?.flavorProfile ?? "",
    mealFormat: recipe.mealFormat ?? existing?.mealFormat ?? "",
    effortLevel: recipe.effortLevel ?? existing?.effortLevel ?? "",
    reheatQuality: recipe.reheatQuality ?? existing?.reheatQuality ?? "",
    isFavorite: recipe.isFavorite ?? existing?.isFavorite ?? false,
    feedback: recipe.feedback ?? existing?.feedback ?? null,
    isHidden: recipe.isHidden ?? existing?.isHidden ?? false,
    dislikeReasons: recipe.dislikeReasons ?? existing?.dislikeReasons ?? [],
    isUserUploaded: recipe.isUserUploaded ?? existing?.isUserUploaded ?? false,
    source: recipe.source ?? existing?.source ?? "ai_generated",
    createdAt: recipe.createdAt ?? existing?.createdAt ?? new Date().toISOString(),
  };

  const rows = merged.id
    ? ((await sql`
        INSERT INTO recipes (
          id, name, description, cuisine, protein_type, prep_time, cook_time, servings,
          calories, protein, carbs, fat, ingredients, instructions, cooking_method,
          texture, flavor_profile, meal_format, effort_level, reheat_quality,
          is_favorite, feedback, is_hidden, dislike_reasons, is_user_uploaded, source,
          created_at
        )
        VALUES (
          ${merged.id}, ${merged.name}, ${merged.description}, ${merged.cuisine},
          ${merged.proteinType}, ${merged.prepTime}, ${merged.cookTime}, ${merged.servings},
          ${merged.calories}, ${merged.protein}, ${merged.carbs}, ${merged.fat},
          ${JSON.stringify(merged.ingredients)}::jsonb, ${merged.instructions}::text[],
          ${merged.cookingMethod}, ${merged.texture}, ${merged.flavorProfile},
          ${merged.mealFormat}, ${merged.effortLevel}, ${merged.reheatQuality},
          ${merged.isFavorite}, ${merged.feedback}, ${merged.isHidden},
          ${merged.dislikeReasons}::text[], ${merged.isUserUploaded}, ${merged.source},
          ${merged.createdAt}::timestamptz
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          cuisine = EXCLUDED.cuisine,
          protein_type = EXCLUDED.protein_type,
          prep_time = EXCLUDED.prep_time,
          cook_time = EXCLUDED.cook_time,
          servings = EXCLUDED.servings,
          calories = EXCLUDED.calories,
          protein = EXCLUDED.protein,
          carbs = EXCLUDED.carbs,
          fat = EXCLUDED.fat,
          ingredients = EXCLUDED.ingredients,
          instructions = EXCLUDED.instructions,
          cooking_method = EXCLUDED.cooking_method,
          texture = EXCLUDED.texture,
          flavor_profile = EXCLUDED.flavor_profile,
          meal_format = EXCLUDED.meal_format,
          effort_level = EXCLUDED.effort_level,
          reheat_quality = EXCLUDED.reheat_quality,
          is_favorite = EXCLUDED.is_favorite,
          feedback = EXCLUDED.feedback,
          is_hidden = EXCLUDED.is_hidden,
          dislike_reasons = EXCLUDED.dislike_reasons,
          is_user_uploaded = EXCLUDED.is_user_uploaded,
          source = EXCLUDED.source
        RETURNING *
      `) as DbRow[])
    : ((await sql`
        INSERT INTO recipes (
          name, description, cuisine, protein_type, prep_time, cook_time, servings,
          calories, protein, carbs, fat, ingredients, instructions, cooking_method,
          texture, flavor_profile, meal_format, effort_level, reheat_quality,
          is_favorite, feedback, is_hidden, dislike_reasons, is_user_uploaded, source,
          created_at
        )
        VALUES (
          ${merged.name}, ${merged.description}, ${merged.cuisine}, ${merged.proteinType},
          ${merged.prepTime}, ${merged.cookTime}, ${merged.servings}, ${merged.calories},
          ${merged.protein}, ${merged.carbs}, ${merged.fat},
          ${JSON.stringify(merged.ingredients)}::jsonb, ${merged.instructions}::text[],
          ${merged.cookingMethod}, ${merged.texture}, ${merged.flavorProfile},
          ${merged.mealFormat}, ${merged.effortLevel}, ${merged.reheatQuality},
          ${merged.isFavorite}, ${merged.feedback}, ${merged.isHidden},
          ${merged.dislikeReasons}::text[], ${merged.isUserUploaded}, ${merged.source},
          ${merged.createdAt}::timestamptz
        )
        RETURNING *
      `) as DbRow[]);

  return mapRecipeRow(rows[0]);
}

export async function getMealPlan(weekStart: string): Promise<WeeklyMealPlan | null> {
  const normalizedWeekStart = normalizeWeekStartToSunday(weekStart);

  const rows = (await sql.query(
    `
      SELECT
        mp.id,
        mp.week_start,
        mps.id AS slot_id,
        mps.meal_plan_id,
        mps.recipe_id,
        mps.start_day,
        mps.end_day,
        mps.slot_order,
        to_jsonb(r) AS recipe_row
      FROM meal_plans mp
      LEFT JOIN meal_plan_slots mps ON mps.meal_plan_id = mp.id
      LEFT JOIN recipes r ON r.id = mps.recipe_id
      WHERE mp.week_start = $1::date
      ORDER BY mps.slot_order ASC
    `,
    [normalizedWeekStart],
  )) as DbRow[];

  if (rows.length === 0) {
    return null;
  }

  const first = rows[0];
  const slots: MealPlanSlot[] = rows
    .filter((row) => row.slot_id && row.recipe_row)
    .map((row) => ({
      id: asString(row.slot_id),
      mealPlanId: asString(row.meal_plan_id),
      recipeId: asString(row.recipe_id),
      recipe: mapRecipeRow(asObject(row.recipe_row)),
      startDay: asNumber(row.start_day),
      endDay: asNumber(row.end_day),
      slotOrder: asNumber(row.slot_order),
    }));

  return {
    id: asString(first.id),
    weekStart: normalizedWeekStart,
    slots,
  };
}

export async function createMealPlan(
  weekStart: string,
  slots: MealPlanSlotInput[],
): Promise<WeeklyMealPlan> {
  const normalizedWeekStart = normalizeWeekStartToSunday(weekStart);

  const planRows = (await sql`
    INSERT INTO meal_plans (week_start)
    VALUES (${normalizedWeekStart}::date)
    ON CONFLICT (week_start) DO UPDATE SET week_start = EXCLUDED.week_start
    RETURNING id
  `) as DbRow[];

  const planId = asString(planRows[0]?.id);

  await sql`DELETE FROM meal_plan_slots WHERE meal_plan_id = ${planId}`;

  for (const slot of slots) {
    await sql`
      INSERT INTO meal_plan_slots (meal_plan_id, recipe_id, start_day, end_day, slot_order)
      VALUES (
        ${planId},
        ${slot.recipeId},
        ${slot.startDay},
        ${slot.endDay},
        ${slot.slotOrder}
      )
    `;
  }

  const mealPlan = await getMealPlan(normalizedWeekStart);
  if (!mealPlan) {
    throw new Error("Failed to create meal plan");
  }

  return mealPlan;
}

export async function addFeedbackSignal(
  signal: Omit<FeedbackSignal, "id" | "createdAt" | "recipeId"> & {
    recipeId?: string | null;
  },
): Promise<void> {
  await sql`
    INSERT INTO feedback_signals (recipe_id, recipe_name, cuisine, protein_type, signal)
    VALUES (
      ${signal.recipeId},
      ${signal.recipeName},
      ${signal.cuisine},
      ${signal.proteinType},
      ${signal.signal}
    )
  `;
}

export async function getFeedbackSignals(limit = 100): Promise<FeedbackSignal[]> {
  const rows = (await sql.query(
    `
      SELECT id, recipe_id, recipe_name, cuisine, protein_type, signal, created_at
      FROM feedback_signals
      ORDER BY created_at DESC
      LIMIT $1
    `,
    [limit],
  )) as DbRow[];

  return rows.map(mapFeedbackRow);
}

export async function getFeedbackSignalsWithRecipes(
  limit = 100,
): Promise<Array<FeedbackSignal & { recipe: Recipe | null }>> {
  const rows = (await sql.query(
    `
      SELECT
        fs.id,
        fs.recipe_id,
        fs.recipe_name,
        fs.cuisine,
        fs.protein_type,
        fs.signal,
        fs.created_at,
        to_jsonb(r) AS recipe_row
      FROM feedback_signals fs
      LEFT JOIN recipes r ON r.id = fs.recipe_id
      ORDER BY fs.created_at DESC
      LIMIT $1
    `,
    [limit],
  )) as DbRow[];

  return rows.map((row) => ({
    ...mapFeedbackRow(row),
    recipe: row.recipe_row ? mapRecipeRow(asObject(row.recipe_row)) : null,
  }));
}

export async function getPreferenceProfile(): Promise<{
  summary: string;
  signalCount: number;
  builtAt: string;
} | null> {
  const rows = (await sql`
    SELECT summary, signal_count, built_at
    FROM preference_profile
    ORDER BY built_at DESC
    LIMIT 1
  `) as DbRow[];

  const row = rows[0];
  if (!row) {
    return null;
  }

  return {
    summary: asString(row.summary),
    signalCount: asNumber(row.signal_count),
    builtAt: asString(row.built_at),
  };
}

export async function savePreferenceProfile(
  summary: string,
  signalCount: number,
): Promise<void> {
  await sql`
    INSERT INTO preference_profile (summary, signal_count)
    VALUES (${summary}, ${signalCount})
  `;
}

export async function getNewSignalCountSince(date: string): Promise<number> {
  const rows = (await sql`
    SELECT COUNT(*)::int AS count
    FROM feedback_signals
    WHERE created_at > ${date}::timestamptz
  `) as DbRow[];

  return asNumber(rows[0]?.count);
}

export async function getShoppingChecks(
  planId: string,
): Promise<Array<{ ingredientKey: string; isChecked: boolean }>> {
  const rows = (await sql`
    SELECT ingredient_key, is_checked
    FROM shopping_checks
    WHERE meal_plan_id = ${planId}
    ORDER BY ingredient_key ASC
  `) as DbRow[];

  return rows.map((row) => ({
    ingredientKey: asString(row.ingredient_key),
    isChecked: asBoolean(row.is_checked),
  }));
}

export async function toggleShoppingCheck(
  planId: string,
  ingredientKey: string,
): Promise<void> {
  await sql`
    INSERT INTO shopping_checks (meal_plan_id, ingredient_key, is_checked)
    VALUES (${planId}, ${ingredientKey}, TRUE)
    ON CONFLICT (meal_plan_id, ingredient_key)
    DO UPDATE SET is_checked = NOT shopping_checks.is_checked
  `;
}

export async function clearShoppingChecks(planId: string): Promise<void> {
  await sql`
    DELETE FROM shopping_checks
    WHERE meal_plan_id = ${planId}
  `;
}

export async function getHiddenRecipes(): Promise<Recipe[]> {
  const rows = (await sql`
    SELECT *
    FROM recipes
    WHERE is_hidden = TRUE
    ORDER BY created_at DESC
  `) as DbRow[];

  return rows.map(mapRecipeRow);
}

export async function getVisibleRecipeCount(): Promise<number> {
  const rows = (await sql`
    SELECT COUNT(*)::int AS count
    FROM recipes
    WHERE is_hidden = FALSE
  `) as DbRow[];

  return asNumber(rows[0]?.count);
}

export async function unhideRecipe(recipeId: string): Promise<void> {
  await sql`
    UPDATE recipes
    SET is_hidden = FALSE
    WHERE id = ${recipeId}
  `;
}

export async function updateMealPlanSlotRecipe(
  slotId: string,
  newRecipeId: string,
): Promise<void> {
  await sql`
    UPDATE meal_plan_slots
    SET recipe_id = ${newRecipeId}
    WHERE id = ${slotId}
  `;
}

export async function getMealPlanSlotIdsForRecipe(
  recipeId: string,
): Promise<string[]> {
  const rows = (await sql`
    SELECT id
    FROM meal_plan_slots
    WHERE recipe_id = ${recipeId}
  `) as DbRow[];

  return rows.map((row) => asString(row.id)).filter(Boolean);
}

export async function replaceRecipeInMealPlanSlots(
  oldRecipeId: string,
  newRecipeId: string,
): Promise<number> {
  const slotIds = await getMealPlanSlotIdsForRecipe(oldRecipeId);

  for (const slotId of slotIds) {
    await updateMealPlanSlotRecipe(slotId, newRecipeId);
  }

  return slotIds.length;
}

type AlreadyPickedRecipeTraits = {
  cuisine: string;
  proteinType: string;
  cookingMethod: string;
};

const NOVELTY_MODE_LIBRARY_RULES: Record<
  UserPreferences["noveltyMode"],
  { threshold: number; maxPerSlot: number }
> = {
  reliable: { threshold: 1, maxPerSlot: 3 },
  balanced: { threshold: 2, maxPerSlot: 2 },
  adventurous: { threshold: 4, maxPerSlot: 1 },
};

function topNames(
  values: Array<{ name: string; score: number }>,
  count: number,
): Set<string> {
  return new Set(
    values
      .slice(0, count)
      .map((entry) => entry.name.trim().toLowerCase())
      .filter(Boolean),
  );
}

function normalizeValue(value: string): string {
  return value.trim().toLowerCase();
}

export async function scoreLibraryRecipes(
  alreadyPicked: AlreadyPickedRecipeTraits[],
  preferenceScores: PreferenceScores,
  noveltyMode: "reliable" | "balanced" | "adventurous",
): Promise<Array<Recipe & { libraryScore: number }>> {
  const rows = (await sql.query(`
    SELECT
      r.*,
      EXISTS (
        SELECT 1
        FROM meal_plan_slots mps
        INNER JOIN meal_plans mp ON mp.id = mps.meal_plan_id
        WHERE mps.recipe_id = r.id
          AND mp.week_start >= CURRENT_DATE - INTERVAL '14 days'
      ) AS used_recently
    FROM recipes r
    WHERE r.is_hidden = FALSE
  `)) as DbRow[];

  const topCuisine = topNames(preferenceScores.cuisine, 3);
  const topProtein = topNames(preferenceScores.proteinType, 3);
  const topCookingMethod = topNames(preferenceScores.cookingMethod, 3);
  const topTexture = topNames(preferenceScores.texture, 2);
  const topFlavorProfile = topNames(preferenceScores.flavorProfile, 2);

  const pickedCuisines = new Set(
    alreadyPicked.map((picked) => normalizeValue(picked.cuisine)).filter(Boolean),
  );
  const pickedProteins = new Set(
    alreadyPicked
      .map((picked) => normalizeValue(picked.proteinType))
      .filter(Boolean),
  );
  const pickedCookingMethods = new Set(
    alreadyPicked
      .map((picked) => normalizeValue(picked.cookingMethod))
      .filter(Boolean),
  );

  const now = Date.now();

  const scored = rows
    .map((row) => {
      const recipe = mapRecipeRow(row);
      let score = 0;

      if (recipe.isFavorite) {
        score += 3;
      }

      if (recipe.feedback === "thumbs_up") {
        score += 2;
      } else if (recipe.feedback === "thumbs_down") {
        score -= 10;
      }

      if (topCuisine.has(normalizeValue(recipe.cuisine))) {
        score += 1;
      }

      if (topProtein.has(normalizeValue(recipe.proteinType))) {
        score += 1;
      }

      if (topCookingMethod.has(normalizeValue(recipe.cookingMethod))) {
        score += 1;
      }

      if (topTexture.has(normalizeValue(recipe.texture))) {
        score += 1;
      }

      if (topFlavorProfile.has(normalizeValue(recipe.flavorProfile))) {
        score += 1;
      }

      if (pickedCuisines.has(normalizeValue(recipe.cuisine))) {
        score -= 3;
      }

      if (pickedProteins.has(normalizeValue(recipe.proteinType))) {
        score -= 3;
      }

      if (pickedCookingMethods.has(normalizeValue(recipe.cookingMethod))) {
        score -= 2;
      }

      if (asBoolean(row.used_recently)) {
        score -= 5;
      }

      const createdAtMs = new Date(recipe.createdAt).getTime();
      const thirtyDaysMs = 1000 * 60 * 60 * 24 * 30;
      if (!Number.isNaN(createdAtMs) && now - createdAtMs > thirtyDaysMs) {
        score += 1;
      }

      return { ...recipe, libraryScore: score };
    })
    .filter((recipe) => recipe.libraryScore >= 0)
    .sort((a, b) => b.libraryScore - a.libraryScore);

  const rule = NOVELTY_MODE_LIBRARY_RULES[noveltyMode];

  return scored
    .filter((recipe) => recipe.libraryScore >= rule.threshold)
    .slice(0, rule.maxPerSlot);
}

export async function resetAllData(): Promise<void> {
  await sql.query(`
    TRUNCATE TABLE
      shopping_checks,
      meal_plan_slots,
      meal_plans,
      feedback_signals,
      preference_profile,
      recipes,
      user_preferences
    RESTART IDENTITY CASCADE
  `);
}
