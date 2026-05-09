import { getRecipeCuisines, getRecipes } from "@/lib/db-helpers";
import { RecipeLibraryClient } from "@/app/recipes/recipe-library-client";
import type { Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const [allRecipes, cuisines] = (await Promise.all([
    getRecipes(),
    getRecipeCuisines(),
  ])) as [Recipe[], string[]];
  const recipes = allRecipes.filter((recipe) => !recipe.isHidden);

  return (
    <RecipeLibraryClient
      initialRecipes={recipes}
      initialCuisines={cuisines}
    />
  );
}
