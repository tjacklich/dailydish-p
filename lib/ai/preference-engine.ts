import "server-only";

import {
  getFeedbackSignals,
  getFeedbackSignalsWithRecipes,
  getNewSignalCountSince,
  getPreferenceProfile,
  savePreferenceProfile,
} from "@/lib/db-helpers";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import type { FeedbackSignal, PreferenceScores, Recipe } from "@/lib/types";

type SignalWithRecipe = FeedbackSignal & { recipe: Recipe | null };

type DimensionKey = keyof PreferenceScores;

const SIGNAL_WEIGHTS: Record<FeedbackSignal["signal"], number> = {
  favorited: 3,
  thumbs_up: 2,
  selected: 1,
  swapped_away: -2,
  thumbs_down: -3,
  unfavorited: -1,
};

const DIMENSION_ACCESSORS: Record<DimensionKey, (recipe: Recipe) => string> = {
  cuisine: (recipe) => recipe.cuisine,
  proteinType: (recipe) => recipe.proteinType,
  cookingMethod: (recipe) => recipe.cookingMethod,
  texture: (recipe) => recipe.texture,
  flavorProfile: (recipe) => recipe.flavorProfile,
  mealFormat: (recipe) => recipe.mealFormat,
  effortLevel: (recipe) => recipe.effortLevel,
};

const RECIPE_ONLY_DIMENSIONS: DimensionKey[] = [
  "cookingMethod",
  "texture",
  "flavorProfile",
  "mealFormat",
  "effortLevel",
];

function getRecencyMultiplier(createdAt: string): number {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) {
    return 0.2;
  }

  const now = Date.now();
  const dayMs = 1000 * 60 * 60 * 24;
  const ageDays = (now - created) / dayMs;

  if (ageDays <= 7) {
    return 1.0;
  }

  if (ageDays <= 30) {
    return 0.7;
  }

  if (ageDays <= 90) {
    return 0.4;
  }

  return 0.2;
}

function emptyScores(): PreferenceScores {
  return {
    cuisine: [],
    proteinType: [],
    cookingMethod: [],
    texture: [],
    flavorProfile: [],
    mealFormat: [],
    effortLevel: [],
  };
}

function sortedDimensionScores(scoreMap: Map<string, number>): Array<{ name: string; score: number }> {
  return Array.from(scoreMap.entries())
    .map(([name, score]) => ({ name, score }))
    .sort((a, b) => b.score - a.score);
}

function addDimensionScore(
  scoreMap: Map<string, number>,
  rawValue: string,
  weight: number,
): void {
  const value = rawValue.trim();
  if (!value) {
    return;
  }

  const current = scoreMap.get(value) ?? 0;
  scoreMap.set(value, current + weight);
}

export async function computePreferenceScores(): Promise<PreferenceScores> {
  const signals = await getFeedbackSignalsWithRecipes(200);

  if (signals.length === 0) {
    return emptyScores();
  }

  const dimensionMaps: Record<DimensionKey, Map<string, number>> = {
    cuisine: new Map<string, number>(),
    proteinType: new Map<string, number>(),
    cookingMethod: new Map<string, number>(),
    texture: new Map<string, number>(),
    flavorProfile: new Map<string, number>(),
    mealFormat: new Map<string, number>(),
    effortLevel: new Map<string, number>(),
  };

  for (const signal of signals) {
    const baseWeight = SIGNAL_WEIGHTS[signal.signal];
    const weight = baseWeight * getRecencyMultiplier(signal.createdAt);
    const recipe = signal.recipe;

    const cuisineValue = recipe?.cuisine ?? signal.cuisine;
    addDimensionScore(dimensionMaps.cuisine, cuisineValue, weight);

    const proteinTypeValue = recipe?.proteinType ?? signal.proteinType;
    addDimensionScore(dimensionMaps.proteinType, proteinTypeValue, weight);

    if (!recipe) {
      continue;
    }

    for (const dimension of RECIPE_ONLY_DIMENSIONS) {
      addDimensionScore(dimensionMaps[dimension], DIMENSION_ACCESSORS[dimension](recipe), weight);
    }
  }

  return {
    cuisine: sortedDimensionScores(dimensionMaps.cuisine),
    proteinType: sortedDimensionScores(dimensionMaps.proteinType),
    cookingMethod: sortedDimensionScores(dimensionMaps.cookingMethod),
    texture: sortedDimensionScores(dimensionMaps.texture),
    flavorProfile: sortedDimensionScores(dimensionMaps.flavorProfile),
    mealFormat: sortedDimensionScores(dimensionMaps.mealFormat),
    effortLevel: sortedDimensionScores(dimensionMaps.effortLevel),
  };
}

function topNames(
  items: Array<{ name: string; score: number }>,
  count: number,
  fallback = "not enough data yet",
): string {
  const top = items.slice(0, count).map((item) => item.name);
  return top.length > 0 ? top.join(", ") : fallback;
}

function lovedRecipeNames(signals: FeedbackSignal[]): string {
  const loved = signals
    .filter((signal) => signal.signal === "favorited" || signal.signal === "thumbs_up")
    .map((signal) => signal.recipeName.trim())
    .filter(Boolean);

  const uniqueLoved = Array.from(new Set(loved));
  return uniqueLoved.length > 0 ? uniqueLoved.join(", ") : "not enough data yet";
}

function isProfileFresh(builtAt: string): boolean {
  const built = new Date(builtAt).getTime();
  if (Number.isNaN(built)) {
    return false;
  }

  const ageMs = Date.now() - built;
  const sevenDaysMs = 1000 * 60 * 60 * 24 * 7;
  return ageMs < sevenDaysMs;
}

export async function getOrBuildPreferenceProfile(): Promise<string> {
  const signals = await getFeedbackSignals(1000);
  const signalCount = signals.length;

  if (signalCount < 5) {
    return "";
  }

  if (signalCount <= 15) {
    const scores = await computePreferenceScores();
    const cuisines = topNames(scores.cuisine, 2);
    const proteins = topNames(scores.proteinType, 2);
    const loved = lovedRecipeNames(signals);

    return `Early preferences (limited data): Seems to like ${cuisines}. Preferred proteins: ${proteins}. Loved: ${loved}.`;
  }

  const cachedProfile = await getPreferenceProfile();

  if (cachedProfile) {
    const newSignals = await getNewSignalCountSince(cachedProfile.builtAt);

    if (newSignals < 10 && isProfileFresh(cachedProfile.builtAt)) {
      return cachedProfile.summary;
    }
  }

  return rebuildPreferenceProfile();
}

function formatSignal(signal: SignalWithRecipe): string {
  const ingredientNames =
    signal.recipe?.ingredients
      .slice(0, 5)
      .map((ingredient) => ingredient.name)
      .filter(Boolean)
      .join(", ") ?? "";

  return [
    `- Signal: ${signal.signal}`,
    `  Recipe: ${signal.recipeName}`,
    `  Cuisine: ${signal.recipe?.cuisine || signal.cuisine || "unknown"}`,
    `  Protein: ${signal.recipe?.proteinType || signal.proteinType || "unknown"}`,
    `  Cooking method: ${signal.recipe?.cookingMethod || "unknown"}`,
    `  Texture: ${signal.recipe?.texture || "unknown"}`,
    `  Flavor profile: ${signal.recipe?.flavorProfile || "unknown"}`,
    `  Meal format: ${signal.recipe?.mealFormat || "unknown"}`,
    `  Key ingredients: ${ingredientNames || "none listed"}`,
  ].join("\n");
}

export async function rebuildPreferenceProfile(): Promise<string> {
  const signals = await getFeedbackSignalsWithRecipes(100);
  const signalCount = signals.length;

  if (signalCount === 0) {
    return "";
  }

  const formattedSignals = signals.map(formatSignal).join("\n\n");

  const userMessage = `You are analyzing a user's meal preference history. Below are their recent feedback signals on recipes.

Signal meanings: 'selected' and 'favorited' and 'thumbs_up' = liked. 'swapped_away' and 'thumbs_down' = didn't like.

Analyze PATTERNS across liked vs disliked recipes. Go beyond cuisine and protein. Look for:
- Flavor profiles (saucy vs dry, spicy vs mild, sweet vs savory)
- Cooking styles (one-pot, stir-fry, oven-baked, grilled)
- Ingredient patterns (likes beans? avoids cream-based? prefers rice over pasta?)
- Complexity patterns (gravitates toward quick meals? likes involved recipes?)

Return a preference profile in this format:
LEARNED PREFERENCES (from analyzing ${signalCount} meals):
- Cuisine ranking: ...
- Protein ranking: ...
- Flavor preferences: ...
- Cooking style preferences: ...
- Ingredient affinities: ...
- Ingredient aversions: ...
- Loved dishes: ...
- Disliked dishes: ...
- Other patterns: ...

If not enough data for a category, write 'not enough data yet'.

SIGNALS:
${formattedSignals}`;

  const response = await getOpenAIClient().chat.completions.create({
    model: "gpt-5-mini-2025-08-07",
    reasoning_effort: "low",
    max_completion_tokens: 2048,
    messages: [
      {
        role: "system",
        content:
          "You are a food preference analyst. Analyze the user's meal feedback history and identify patterns.",
      },
      { role: "user", content: userMessage },
    ],
  });

  const result = response.choices[0]?.message?.content?.trim();

  if (!result) {
    throw new Error("Preference profile generation returned empty content.");
  }

  await savePreferenceProfile(result, signalCount);
  return result;
}
