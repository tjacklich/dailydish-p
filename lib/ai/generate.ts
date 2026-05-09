import "server-only";

import { getOpenAIClient } from "@/lib/ai/openai-client";
import { buildRecipePrompt } from "@/lib/ai/prompt-builder";
import { FULL_RECIPE_SCHEMA, PREVIEW_RECIPE_SCHEMA } from "@/lib/ai/schemas";
import { validateRecipe } from "@/lib/ai/recipe-validator";
import type { Recipe, RecipePreview, UserPreferences } from "@/lib/types";

type VarietyConstraints = {
  cuisines: string[];
  proteins: string[];
  cookingMethods: string[];
  mealFormats: string[];
};

export type GenerateRecipesOptions = {
  count: number;
  mode: "preview" | "full";
  preferences: UserPreferences;
  learnedPreferences: string;
  alreadySelected: string[];
  excluded: string[];
  varietyConstraints: VarietyConstraints;
  previewRecipes?: RecipePreview[];
};

type GeneratedRecipe = Recipe | RecipePreview;

const OPENAI_REQUEST_TIMEOUT_MS = 300_000;

async function requestRecipes(
  options: GenerateRecipesOptions,
): Promise<GeneratedRecipe[]> {
  const { systemPrompt, userMessage } = buildRecipePrompt(options);
  const startedAt = Date.now();
  const client = getOpenAIClient(OPENAI_REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await client.chat.completions.create({
      model: "gpt-5-mini-2025-08-07",
      reasoning_effort: "low",
      max_completion_tokens: options.mode === "preview" ? 8000 : 20000,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      response_format: {
        type: "json_schema",
        json_schema:
          options.mode === "preview" ? PREVIEW_RECIPE_SCHEMA : FULL_RECIPE_SCHEMA,
      },
    });
  } catch (error) {
    console.error("[lib/ai/generate] OpenAI request failed", {
      mode: options.mode,
      count: options.count,
      durationMs: Date.now() - startedAt,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }

  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  const parsed = JSON.parse(content) as { recipes: GeneratedRecipe[] };
  return Array.isArray(parsed.recipes) ? parsed.recipes : [];
}

async function generateWithRetry(
  options: GenerateRecipesOptions,
  hasRetried: boolean,
): Promise<GeneratedRecipe[]> {
  const generated = await requestRecipes(options);
  const validRecipes: GeneratedRecipe[] = [];
  const failedRecipeNames: string[] = [];

  for (const recipe of generated) {
    const validation = validateRecipe(recipe, options.preferences, options.mode);

    if (validation.valid) {
      validRecipes.push(recipe);
      continue;
    }

    if (recipe.name) {
      failedRecipeNames.push(recipe.name);
    }
  }

  const cappedValidRecipes = validRecipes.slice(0, options.count);

  if (cappedValidRecipes.length >= options.count || hasRetried) {
    return cappedValidRecipes;
  }

  const missingCount = options.count - cappedValidRecipes.length;
  if (missingCount <= 0) {
    return cappedValidRecipes;
  }

  const retryExcluded = Array.from(
    new Set([...options.excluded, ...failedRecipeNames]),
  );
  const retrySelected = Array.from(
    new Set([...options.alreadySelected, ...cappedValidRecipes.map((recipe) => recipe.name)]),
  );

  const retryOptions: GenerateRecipesOptions = {
    ...options,
    count: missingCount,
    excluded: retryExcluded,
    alreadySelected: retrySelected,
  };

  if (options.mode === "full" && options.previewRecipes) {
    const validNames = new Set(cappedValidRecipes.map((recipe) => recipe.name));
    retryOptions.previewRecipes = options.previewRecipes
      .filter((preview) => !validNames.has(preview.name))
      .slice(0, missingCount);
  }

  const retryRecipes = await generateWithRetry(retryOptions, true);
  return [...cappedValidRecipes, ...retryRecipes].slice(0, options.count);
}

export async function generateRecipes(
  options: GenerateRecipesOptions,
): Promise<GeneratedRecipe[]> {
  return generateWithRetry(options, false);
}
