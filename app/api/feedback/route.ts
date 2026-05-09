import { NextResponse } from "next/server";
import { addFeedbackSignal } from "@/lib/db-helpers";
import type { FeedbackSignal, Recipe } from "@/lib/types";

type FeedbackRequest = {
  recipeId?: Recipe["id"] | null;
  recipeName: string;
  cuisine: string;
  proteinType: string;
  signal: FeedbackSignal["signal"];
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FeedbackRequest;

    if (!body.recipeName || !body.signal) {
      return NextResponse.json(
        { success: false, error: "recipeName and signal are required" },
        { status: 400 },
      );
    }

    const safeRecipeId =
      body.recipeId && UUID_PATTERN.test(body.recipeId) ? body.recipeId : null;

    await addFeedbackSignal({
      recipeId: safeRecipeId,
      recipeName: body.recipeName,
      cuisine: body.cuisine ?? "",
      proteinType: body.proteinType ?? "",
      signal: body.signal,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
