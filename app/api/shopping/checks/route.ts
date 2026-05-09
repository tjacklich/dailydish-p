import { NextResponse } from "next/server";
import { clearShoppingChecks, toggleShoppingCheck } from "@/lib/db-helpers";
import type { WeeklyMealPlan } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<{
      planId: WeeklyMealPlan["id"];
      ingredientKey: string;
    }>;

    if (!body.planId || !body.ingredientKey) {
      return NextResponse.json(
        { success: false, error: "planId and ingredientKey are required" },
        { status: 400 },
      );
    }

    await toggleShoppingCheck(body.planId, body.ingredientKey);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as Partial<{
      planId: WeeklyMealPlan["id"];
    }>;

    if (!body.planId) {
      return NextResponse.json(
        { success: false, error: "planId is required" },
        { status: 400 },
      );
    }

    await clearShoppingChecks(body.planId);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
