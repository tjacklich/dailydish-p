import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, error: "Database seeding is disabled in production." },
      { status: 404 },
    );
  }

  try {
    const schemaPath = path.join(process.cwd(), "lib", "schema.sql");
    const schemaSql = await readFile(schemaPath, "utf8");

    const statements = schemaSql
      .split(/;\s*(?:\r?\n|$)/)
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      await sql.query(`${statement};`);
    }

    await sql`
      ALTER TABLE feedback_signals
      ALTER COLUMN recipe_id DROP NOT NULL
    `;

    await sql`
      INSERT INTO user_preferences (
        id,
        allergies,
        batch_size,
        servings,
        calorie_target,
        protein_target,
        onboarding_complete
      )
      VALUES (1, '{}', 3, 2, 600, 40, FALSE)
      ON CONFLICT (id) DO NOTHING
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
