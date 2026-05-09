import { NextResponse } from "next/server";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import { SINGLE_RECIPE_SCHEMA } from "@/lib/ai/schemas";
import { validateRecipe } from "@/lib/ai/recipe-validator";
import type { Recipe, UserPreferences } from "@/lib/types";

type ModifyRecipeRequest = {
  recipe: Recipe;
  modification: string;
  preferences: UserPreferences;
};

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(", ") : "None";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ModifyRecipeRequest;

    if (!body.recipe || !body.modification || !body.preferences) {
      return NextResponse.json(
        { success: false, error: "recipe, modification, and preferences are required" },
        { status: 400 },
      );
    }

    const systemMessage = `You are a recipe modification assistant. The user wants to change a recipe. Modify it according to their request. Return the COMPLETE modified recipe. Recalculate all nutrition numbers based on the ingredient changes. Respect the user's allergies: ${formatList(body.preferences.allergies)} and dislikes: ${formatList(body.preferences.dislikes)}.`;

    const userMessage = `Current recipe: ${JSON.stringify(body.recipe)}\n\nModification requested: ${body.modification}`;

    const response = await getOpenAIClient().chat.completions.create({
      model: "gpt-5-mini-2025-08-07",
      reasoning_effort: "low",
      max_completion_tokens: 16000,
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: userMessage },
      ],
      response_format: {
        type: "json_schema",
        json_schema: SINGLE_RECIPE_SCHEMA,
      },
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new Error("OpenAI returned empty content.");
    }

    const modifiedRecipe = JSON.parse(content) as Recipe;
    const validation = validateRecipe(modifiedRecipe, body.preferences, "full");

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.reason ?? "Invalid modified recipe" },
        { status: 400 },
      );
    }

    return NextResponse.json(modifiedRecipe);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
