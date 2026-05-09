import type { Recipe, RecipePreview, UserPreferences } from "@/lib/types";

const ALLERGEN_KEYWORDS: Record<string, string[]> = {
  Dairy: [
    "milk",
    "cheese",
    "cream",
    "butter",
    "yogurt",
    "sour cream",
    "whey",
    "casein",
  ],
  Gluten: [
    "flour",
    "bread",
    "pasta",
    "breadcrumbs",
    "soy sauce",
    "tortilla",
    "noodles",
  ],
  Nuts: [
    "almond",
    "walnut",
    "pecan",
    "cashew",
    "pine nut",
    "pistachio",
    "macadamia",
  ],
  Peanuts: ["peanut", "peanut butter"],
  Shellfish: [
    "shrimp",
    "crab",
    "lobster",
    "scallop",
    "mussel",
    "clam",
    "oyster",
  ],
  Fish: [
    "salmon",
    "tuna",
    "cod",
    "tilapia",
    "halibut",
    "anchovy",
    "sardine",
  ],
  Eggs: ["egg", "eggs", "mayonnaise"],
  Soy: ["soy sauce", "tofu", "edamame", "soy milk", "tempeh"],
};

const EQUIPMENT_KEYWORDS = [
  "air fryer",
  "slow cooker",
  "instant pot",
  "rice cooker",
  "grill",
];

const PROTEIN_SOURCE_KEYWORDS = [
  "chicken",
  "beef",
  "turkey",
  "salmon",
  "tofu",
  "pork",
  "shrimp",
  "tuna",
  "lentil",
  "bean",
  "egg",
  "cod",
  "tilapia",
  "chickpea",
];

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function getAllergyKeywords(allergy: string): string[] {
  const normalized = normalize(allergy);

  for (const [name, keywords] of Object.entries(ALLERGEN_KEYWORDS)) {
    const normalizedName = name.toLowerCase();
    if (normalized === normalizedName || normalized.includes(normalizedName)) {
      return keywords;
    }
  }

  return [];
}

function isFullRecipe(recipe: Recipe | RecipePreview): recipe is Recipe {
  return "ingredients" in recipe && "instructions" in recipe;
}

export function validateRecipe(
  recipe: Recipe | RecipePreview,
  preferences: UserPreferences,
  mode: "preview" | "full",
): { valid: boolean; reason?: string } {
  const proteinType = recipe.proteinType?.trim() ?? "";

  if (mode === "full" && isFullRecipe(recipe)) {
    const ingredientNames = recipe.ingredients.map((ingredient) =>
      ingredient.name.toLowerCase(),
    );

    for (const allergy of preferences.allergies) {
      const keywords = getAllergyKeywords(allergy);

      if (keywords.some((keyword) => ingredientNames.some((name) => name.includes(keyword)))) {
        return {
          valid: false,
          reason: `Contains allergen conflict for ${allergy}.`,
        };
      }
    }

    for (const dislike of preferences.dislikes) {
      const normalizedDislike = normalize(dislike);
      if (!normalizedDislike) {
        continue;
      }

      if (ingredientNames.some((name) => name.includes(normalizedDislike))) {
        return {
          valid: false,
          reason: `Contains disliked ingredient: ${dislike}.`,
        };
      }
    }

    const equipmentSet = new Set(
      preferences.kitchenEquipment.map((equipment) => equipment.toLowerCase()),
    );
    const instructionsText = recipe.instructions.join(" ").toLowerCase();

    for (const equipmentKeyword of EQUIPMENT_KEYWORDS) {
      if (instructionsText.includes(equipmentKeyword)) {
        const hasEquipment = Array.from(equipmentSet).some(
          (equipment) =>
            equipment.includes(equipmentKeyword) ||
            equipmentKeyword.includes(equipment),
        );

        if (!hasEquipment) {
          return {
            valid: false,
            reason: `Requires unavailable equipment: ${equipmentKeyword}.`,
          };
        }
      }
    }

    const hasProteinSource =
      PROTEIN_SOURCE_KEYWORDS.some((keyword) =>
        proteinType.toLowerCase().includes(keyword),
      ) ||
      ingredientNames.some((ingredientName) =>
        PROTEIN_SOURCE_KEYWORDS.some((keyword) => ingredientName.includes(keyword)),
      );

    if (hasProteinSource && (recipe.protein < 20 || recipe.protein > 70)) {
      return {
        valid: false,
        reason: "Protein macro is implausible for a protein-based meal.",
      };
    }
  }

  if (!proteinType) {
    return {
      valid: false,
      reason: "Missing proteinType.",
    };
  }

  if (mode === "full") {
    if (!isFullRecipe(recipe) || recipe.ingredients.length === 0) {
      return {
        valid: false,
        reason: "Missing ingredients.",
      };
    }

    if (recipe.instructions.length === 0) {
      return {
        valid: false,
        reason: "Missing instructions.",
      };
    }
  }

  return { valid: true };
}
