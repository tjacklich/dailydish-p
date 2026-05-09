import { NextResponse } from "next/server";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import type {
  DishClassification,
  DishClassificationRequest,
} from "@/lib/types";

const DISH_CLASSIFICATION_SCHEMA = {
  name: "dish_classification",
  strict: true,
  schema: {
    type: "object",
    properties: {
      cuisine: { type: "string" },
      proteinType: { type: "string" },
      cookingMethod: { type: "string" },
      flavorProfile: { type: "string" },
    },
    required: ["cuisine", "proteinType", "cookingMethod", "flavorProfile"],
    additionalProperties: false,
  },
} as const;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as DishClassificationRequest;
    const dishName = body.dishName?.trim();

    if (!dishName) {
      return NextResponse.json(
        { success: false, error: "dishName is required" },
        { status: 400 },
      );
    }

    const response = await getOpenAIClient(120_000).chat.completions.create({
      model: "gpt-5-mini-2025-08-07",
      reasoning_effort: "low",
      max_completion_tokens: 500,
      messages: [
        {
          role: "system",
          content:
            "Classify the given dish name. Return the cuisine type, primary protein, cooking method, and flavor profile.",
        },
        { role: "user", content: `Classify this dish: ${dishName}` },
      ],
      response_format: {
        type: "json_schema",
        json_schema: DISH_CLASSIFICATION_SCHEMA,
      },
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new Error("OpenAI returned empty content");
    }

    const classification = JSON.parse(content) as DishClassification;
    return NextResponse.json(classification);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
