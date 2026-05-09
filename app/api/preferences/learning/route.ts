import { NextResponse } from "next/server";
import {
  computePreferenceScores,
  getOrBuildPreferenceProfile,
} from "@/lib/ai/preference-engine";
import type { PreferenceScores } from "@/lib/types";

type LearningResponse = {
  preferenceScores: PreferenceScores;
  learnedPreferences: string;
};

export async function GET() {
  try {
    const [preferenceScores, learnedPreferences] = await Promise.all([
      computePreferenceScores(),
      getOrBuildPreferenceProfile(),
    ]);

    const response: LearningResponse = {
      preferenceScores,
      learnedPreferences,
    };

    return NextResponse.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
