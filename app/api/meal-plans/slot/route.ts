import { NextResponse } from "next/server";
import { updateMealPlanSlotRecipe } from "@/lib/db-helpers";
import type { MealPlanSlot } from "@/lib/types";

type UpdateSlotRequest = {
  slotId: MealPlanSlot["id"];
  newRecipeId: MealPlanSlot["recipeId"];
};

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as UpdateSlotRequest;

    if (!body.slotId || !body.newRecipeId) {
      return NextResponse.json(
        { success: false, error: "slotId and newRecipeId are required" },
        { status: 400 },
      );
    }

    await updateMealPlanSlotRecipe(body.slotId, body.newRecipeId);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
