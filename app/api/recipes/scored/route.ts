import { NextResponse } from "next/server";
import { getVisibleRecipeCount, scoreLibraryRecipes } from "@/lib/db-helpers";
import type { PreferenceScores, Recipe, UserPreferences } from "@/lib/types";

type ScoreRequest = {
  alreadyPicked: Array<{ cuisine: string; proteinType: string; cookingMethod: string }>;
  preferenceScores: PreferenceScores;
  noveltyMode: UserPreferences["noveltyMode"];
};

type ScoreResponse = {
  recipes: Array<Recipe & { libraryScore: number }>;
  libraryCount: number;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ScoreRequest;

    const [libraryRecipes, visibleRecipeCount] = await Promise.all([
      scoreLibraryRecipes(
        body.alreadyPicked ?? [],
        body.preferenceScores,
        body.noveltyMode,
      ),
      getVisibleRecipeCount(),
    ]);

    const response: ScoreResponse = {
      recipes: libraryRecipes,
      libraryCount: visibleRecipeCount,
    };

    return NextResponse.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
