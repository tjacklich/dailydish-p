export interface Recipe {
  id: string;
  name: string;
  description: string;
  cuisine: string;
  proteinType: string;
  prepTime: number;
  cookTime: number;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: Ingredient[];
  instructions: string[];
  cookingMethod: string;
  texture: string;
  flavorProfile: string;
  mealFormat: string;
  effortLevel: string;
  reheatQuality: string;
  isFavorite: boolean;
  feedback: "thumbs_up" | "thumbs_down" | null;
  isHidden: boolean;
  dislikeReasons: string[];
  isUserUploaded: boolean;
  source: "ai_generated" | "user_uploaded" | "user_modified";
  createdAt: string;
}

export interface RecipePreview {
  name: string;
  description: string;
  cuisine: string;
  proteinType: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  cookingMethod: string;
  texture: string;
  flavorProfile: string;
  mealFormat: string;
  effortLevel: string;
}

export interface Ingredient {
  name: string;
  quantity: number;
  unit: string;
  category:
    | "Meat & Seafood"
    | "Produce"
    | "Dairy & Eggs"
    | "Pantry"
    | "Spices"
    | "Other";
}

export interface UserPreferences {
  allergies: string[];
  dislikes: string[];
  preferredCuisines: string[];
  kitchenEquipment: string[];
  pantryStaples: string[];
  chefInstructions: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  batchSize: 2 | 3;
  servings: number;
  noveltyMode: "reliable" | "balanced" | "adventurous";
  onboardingComplete: boolean;
}

export interface FeedbackSignal {
  id: string;
  recipeId: string | null;
  recipeName: string;
  cuisine: string;
  proteinType: string;
  signal:
    | "selected"
    | "swapped_away"
    | "favorited"
    | "unfavorited"
    | "thumbs_up"
    | "thumbs_down";
  createdAt: string;
}

export interface DishClassification {
  cuisine: string;
  proteinType: string;
  cookingMethod: string;
  flavorProfile: string;
}

export interface DishClassificationRequest {
  dishName: string;
}

export interface MealPlanSlot {
  id: string;
  mealPlanId: string;
  recipeId: string;
  recipe: Recipe;
  startDay: number;
  endDay: number;
  slotOrder: number;
}

export interface WeeklyMealPlan {
  id: string;
  weekStart: string;
  slots: MealPlanSlot[];
}

export interface PreferenceScores {
  cuisine: Array<{ name: string; score: number }>;
  proteinType: Array<{ name: string; score: number }>;
  cookingMethod: Array<{ name: string; score: number }>;
  texture: Array<{ name: string; score: number }>;
  flavorProfile: Array<{ name: string; score: number }>;
  mealFormat: Array<{ name: string; score: number }>;
  effortLevel: Array<{ name: string; score: number }>;
}
