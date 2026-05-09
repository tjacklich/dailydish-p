import { NextResponse } from "next/server";
import { getPreferences, updatePreferences } from "@/lib/db-helpers";
import type { UserPreferences } from "@/lib/types";

export async function GET() {
  try {
    const preferences = await getPreferences();
    return NextResponse.json(preferences);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<UserPreferences>;
    await updatePreferences(body);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
