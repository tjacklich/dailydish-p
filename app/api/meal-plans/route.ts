import { NextResponse } from "next/server";
import { getMealPlan } from "@/lib/db-helpers";
import { normalizeWeekStartToSundayIso } from "@/lib/week-utils";
import type { WeeklyMealPlan } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get("weekStart");

    if (!weekStart) {
      return NextResponse.json(
        { success: false, error: "weekStart is required" },
        { status: 400 },
      );
    }

    const normalizedWeekStart = normalizeWeekStartToSundayIso(weekStart);
    if (!normalizedWeekStart) {
      return NextResponse.json(
        { success: false, error: "Invalid weekStart format" },
        { status: 400 },
      );
    }

    const mealPlan = (await getMealPlan(normalizedWeekStart)) as WeeklyMealPlan | null;

    return NextResponse.json(mealPlan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
