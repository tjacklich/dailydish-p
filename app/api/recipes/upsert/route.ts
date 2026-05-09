import { NextResponse } from "next/server";
import { upsertRecipe } from "@/lib/db-helpers";
import type { Recipe } from "@/lib/types";

type UpsertRecipeRequest = {
  recipe: Partial<Recipe>;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UpsertRecipeRequest;

    if (!body.recipe) {
      return NextResponse.json(
        { success: false, error: "recipe is required" },
        { status: 400 },
      );
    }

    const savedRecipe = await upsertRecipe(body.recipe);
    return NextResponse.json(savedRecipe);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
