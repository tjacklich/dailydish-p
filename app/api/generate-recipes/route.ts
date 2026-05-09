import { NextResponse } from "next/server";
import { generateRecipes } from "@/lib/ai/generate";
import type { RecipePreview, UserPreferences } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 180;

let inFlightGenerateRequests = 0;

type RequestPayload = {
  count: number;
  mode: "preview" | "full";
  preferences: UserPreferences;
  learnedPreferences?: string;
  alreadySelected?: string[];
  excluded?: string[];
  varietyConstraints?: {
    cuisines: string[];
    proteins: string[];
    cookingMethods: string[];
    mealFormats: string[];
  };
  previewRecipes?: RecipePreview[];
};

async function generateWithOneRetry(payload: RequestPayload, requestId: string) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await generateRecipes({
        count: payload.count,
        mode: payload.mode,
        preferences: payload.preferences,
        learnedPreferences: payload.learnedPreferences ?? "",
        alreadySelected: payload.alreadySelected ?? [],
        excluded: payload.excluded ?? [],
        varietyConstraints: payload.varietyConstraints ?? {
          cuisines: [],
          proteins: [],
          cookingMethods: [],
          mealFormats: [],
        },
        previewRecipes: payload.previewRecipes,
      });
    } catch (error) {
      lastError = error;
      console.error("[api/generate-recipes] Attempt failed", {
        requestId,
        attempt: attempt + 1,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }

  throw lastError;
}

export async function POST(request: Request) {
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const startedAt = Date.now();
  inFlightGenerateRequests += 1;

  try {
    const body = (await request.json()) as RequestPayload;
    const recipes = await generateWithOneRetry(body, requestId);

    return NextResponse.json(recipes);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[api/generate-recipes] Request failed", {
      requestId,
      durationMs: Date.now() - startedAt,
      message,
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  } finally {
    inFlightGenerateRequests = Math.max(0, inFlightGenerateRequests - 1);
  }
}
