import type { RecipePreview, UserPreferences } from "@/lib/types";

type VarietyConstraints = {
  cuisines: string[];
  proteins: string[];
  cookingMethods: string[];
  mealFormats: string[];
};

type BuildRecipePromptOptions = {
  count: number;
  mode: "preview" | "full";
  preferences: UserPreferences;
  learnedPreferences: string;
  alreadySelected: string[];
  excluded: string[];
  varietyConstraints: VarietyConstraints;
  previewRecipes?: RecipePreview[];
};

function formatList(values: string[], fallback: string): string {
  return values.length > 0 ? values.join(", ") : fallback;
}

function getNoveltyModeText(noveltyMode: UserPreferences["noveltyMode"]): string {
  if (noveltyMode === "reliable") {
    return "STYLE: The user prefers familiar, reliable meals. Favor cuisines and styles they've liked before. Repeating well-loved patterns is fine.";
  }

  if (noveltyMode === "adventurous") {
    return "STYLE: The user likes trying new things. Prioritize recipes they haven't seen before. Introduce new cuisines, cooking methods, and flavor combinations. Still respect hard constraints.";
  }

  return "STYLE: Mix familiar favorites with some new ideas. About 2/3 familiar, 1/3 new.";
}

function formatPreviewTargets(previewRecipes: RecipePreview[]): string {
  if (previewRecipes.length === 0) {
    return "None provided.";
  }

  return previewRecipes
    .map(
      (recipe) =>
        `- Name: ${recipe.name} | Protein: ${recipe.proteinType} | Cuisine: ${recipe.cuisine} | Description: ${recipe.description}`,
    )
    .join("\n");
}

export function buildRecipePrompt(
  options: BuildRecipePromptOptions,
): { systemPrompt: string; userMessage: string } {
  const { preferences } = options;

  const allergiesText = formatList(preferences.allergies, "None");
  const dislikesText = formatList(preferences.dislikes, "None");
  const cuisinesText = formatList(preferences.preferredCuisines, "No preference");
  const equipmentText = formatList(preferences.kitchenEquipment, "Standard kitchen");
  const chefInstructionsText = preferences.chefInstructions.trim() || "None";
  const pantryText = formatList(preferences.pantryStaples, "None");
  const learnedPreferencesBlock = options.learnedPreferences.trim();
  const noveltyModeText = getNoveltyModeText(preferences.noveltyMode);
  const varietyConstraintsText = JSON.stringify(options.varietyConstraints);
  const excludedNames = Array.from(
    new Set([...options.excluded, ...options.alreadySelected]),
  );
  const excludedText = formatList(excludedNames, "None");

  const learnedSection = learnedPreferencesBlock
    ? `${learnedPreferencesBlock}\n\n`
    : "";

  const systemPrompt = `You are a practical home cooking assistant. You generate recipes that a home cook can make with ingredients from a regular grocery store.

HARD RULES:
- NEVER use specialty/gourmet ingredients unless the user's preferred cuisines specifically imply them. Specifically:
  - NO: gochujang, harissa, za'atar, tahini, miso paste, fish sauce, sambal oelek, tamarind, lemongrass, galangal, sumac, dukkah, pomegranate molasses, preserved lemons, chipotle in adobo
  - UNLESS the user lists the relevant cuisine (Korean → gochujang OK, Thai → fish sauce OK, Middle Eastern → za'atar OK, etc.)
- YES to common pantry staples: soy sauce, garlic, onion, Italian seasoning, taco seasoning, BBQ sauce, lime juice, honey, Dijon mustard, Worcestershire, hot sauce, rice vinegar, sesame oil
- Every recipe MUST include: protein + carb/starch + vegetable
- Recipes must reheat well and store 3-5 days (batch prep friendly)
- Recipe names should be clear, appetizing, and concise. GOOD: "Honey Garlic Chicken with Rice". BAD: "Sticky Gochujang-Glazed Chicken Thighs with Sesame Broccoli"
- Never start a recipe name with equipment (Air Fryer, Instant Pot...)
- Vary meal formats across the batch. Do not generate all bowls, all stir-fry plates, or all sheet-pan meals. Mix formats: include pasta, tacos, stews, casseroles, sandwiches alongside bowls and stir-fry plates.
- Use EXACT cuisine names from the user's preferred cuisines list. Write "Thai" not "Thai-style", write "Chinese" not "Chinese-Inspired", write "Mediterranean" not "Mediterranean-style".

NUTRITION CALIBRATION:
- 6oz chicken breast ≈ 42g protein, 180 cal
- 6oz ground turkey (93%) ≈ 36g protein, 240 cal
- 6oz salmon ≈ 34g protein, 280 cal
- 1 cup cooked rice ≈ 4g protein, 200 cal
- Macros must be mathematically plausible given quantities listed

USER PREFERENCES:
- Allergies (NEVER use these): ${allergiesText}
- Dislikes (avoid these ingredients): ${dislikesText}
- Preferred cuisines: ${cuisinesText}
- Available equipment: ${equipmentText}
- Chef instructions: ${chefInstructionsText}
- Calorie target per serving: ${preferences.calorieTarget}
- Protein target per serving: ${preferences.proteinTarget}g
- Pantry staples (user already has these): ${pantryText}

${learnedSection}VARIETY: Do not repeat cuisines or proteins already selected: ${varietyConstraintsText}.
Do not generate any of these recipes: ${excludedText}.

${noveltyModeText}

RECIPE TAGS (required on every recipe):
- cookingMethod: one of [stir-fry, baked, skillet, slow-cooker, grilled, one-pot, sheet-pan, instant-pot, roasted, braised]
- texture: one of [saucy, crispy, creamy, brothy, dry, crunchy]
- flavorProfile: one of [savory, spicy, sweet-savory, smoky, tangy, herb-forward, umami, mild]
- mealFormat: one of [bowl, pasta, taco, sheet-pan, curry, salad, stew, sandwich, stir-fry-plate, casserole]
- effortLevel: one of [very-easy, moderate, involved]
- reheatQuality: one of [excellent, good, fair]`;

  const userMessage =
    options.mode === "preview"
      ? `Generate ${options.count} recipes that match the preferences and constraints above.`
      : `Generate complete recipes (with ingredients and step-by-step instructions) for these specific dishes: ${formatPreviewTargets(
          options.previewRecipes ?? [],
        )}. Match each preview recipe exactly: keep the same recipe name and protein type, and keep the same core dish concept from the preview description.`;

  return { systemPrompt, userMessage };
}
