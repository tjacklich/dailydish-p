import { NextResponse } from "next/server";
import { createMealPlan } from "@/lib/db-helpers";
import { normalizeWeekStartToSundayIso } from "@/lib/week-utils";
import type { MealPlanSlot, WeeklyMealPlan } from "@/lib/types";

type CreateMealPlanRequest = {
  weekStart: WeeklyMealPlan["weekStart"];
  slots: Array<{
    recipeId: MealPlanSlot["recipeId"];
    startDay: MealPlanSlot["startDay"];
    endDay: MealPlanSlot["endDay"];
    slotOrder: MealPlanSlot["slotOrder"];
  }>;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CreateMealPlanRequest;

    if (!body.weekStart || !Array.isArray(body.slots)) {
      return NextResponse.json(
        { success: false, error: "weekStart and slots are required" },
        { status: 400 },
      );
    }

    const normalizedWeekStart = normalizeWeekStartToSundayIso(body.weekStart);
    if (!normalizedWeekStart) {
      return NextResponse.json(
        { success: false, error: "Invalid weekStart format" },
        { status: 400 },
      );
    }

    const mealPlan = await createMealPlan(body.weekStart, body.slots);

    return NextResponse.json(mealPlan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
