import { NextResponse } from "next/server";
import { getHiddenRecipes } from "@/lib/db-helpers";
import type { Recipe } from "@/lib/types";

export async function GET() {
  try {
    const recipes = (await getHiddenRecipes()) as Recipe[];
    return NextResponse.json(recipes);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
