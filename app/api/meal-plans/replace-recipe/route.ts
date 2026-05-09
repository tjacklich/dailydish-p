import { NextResponse } from "next/server";
import { replaceRecipeInMealPlanSlots } from "@/lib/db-helpers";
import type { Recipe } from "@/lib/types";

type ReplaceRecipeRequest = {
  oldRecipeId: Recipe["id"];
  newRecipeId: Recipe["id"];
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReplaceRecipeRequest;

    if (!body.oldRecipeId || !body.newRecipeId) {
      return NextResponse.json(
        { success: false, error: "oldRecipeId and newRecipeId are required" },
        { status: 400 },
      );
    }

    const updatedSlots = await replaceRecipeInMealPlanSlots(
      body.oldRecipeId,
      body.newRecipeId,
    );

    return NextResponse.json({ success: true, updatedSlots });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
