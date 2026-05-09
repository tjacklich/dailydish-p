import { NextResponse } from "next/server";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import { SINGLE_RECIPE_SCHEMA } from "@/lib/ai/schemas";
import type { Recipe } from "@/lib/types";

type ParseRecipeRequest = {
  text: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ParseRecipeRequest;

    if (!body.text || !body.text.trim()) {
      return NextResponse.json(
        { error: "Could not parse recipe" },
        { status: 400 },
      );
    }

    const response = await getOpenAIClient(300_000).chat.completions.create({
      model: "gpt-5-mini-2025-08-07",
      reasoning_effort: "low",
      max_completion_tokens: 8000,
      messages: [
        {
          role: "system",
          content:
            "You are a recipe parser. Convert the provided recipe text into structured recipe data. If nutrition information is not provided, estimate it based on the ingredients. Assign each ingredient a category: Meat & Seafood, Produce, Dairy & Eggs, Pantry, Spices, or Other.",
        },
        {
          role: "user",
          content: "Parse this recipe:\n\n" + body.text,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: SINGLE_RECIPE_SCHEMA,
      },
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new Error("OpenAI returned empty content");
    }

    const parsedRecipe = JSON.parse(content) as Partial<Recipe>;
    return NextResponse.json(parsedRecipe);
  } catch {
    return NextResponse.json(
      { error: "Could not parse recipe" },
      { status: 400 },
    );
  }
}
