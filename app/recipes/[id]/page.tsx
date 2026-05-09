import { notFound } from "next/navigation";
import { getPreferences, getRecipeById } from "@/lib/db-helpers";
import { RecipeDetailClient } from "@/app/recipes/[id]/recipe-detail-client";
import type { Recipe, UserPreferences } from "@/lib/types";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: Recipe["id"] }>;
}) {
  const { id } = await params;

  const [recipe, preferences] = (await Promise.all([
    getRecipeById(id),
    getPreferences(),
  ])) as [Recipe | null, UserPreferences];

  if (!recipe) {
    notFound();
  }

  return <RecipeDetailClient initialRecipe={recipe} preferences={preferences} />;
}
