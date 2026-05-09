import { NextResponse } from "next/server";
import { resetAllData } from "@/lib/db-helpers";
import type { UserPreferences } from "@/lib/types";

export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, error: "Database reset is disabled in production." },
      { status: 404 },
    );
  }

  try {
    await resetAllData();

    const payload: Pick<UserPreferences, "onboardingComplete"> = {
      onboardingComplete: false,
    };

    return NextResponse.json({ success: true, ...payload });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
