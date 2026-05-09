import { NextResponse } from "next/server";
import { unhideRecipe } from "@/lib/db-helpers";
import type { Recipe } from "@/lib/types";

type UnhideRecipeBody = {
  recipeId: Recipe["id"];
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UnhideRecipeBody;

    if (!body.recipeId) {
      return NextResponse.json(
        { success: false, error: "recipeId is required" },
        { status: 400 },
      );
    }

    await unhideRecipe(body.recipeId);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
