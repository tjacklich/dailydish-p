import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WeeklyPlanClient } from "@/app/plan/weekly-plan-client";
import { isSundayIsoDate } from "@/lib/week-utils";
import type { UserPreferences } from "@/lib/types";

type PlanPageSearchParams = {
  week?: string | string[];
};

function parseValidSundayWeek(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) {
    return null;
  }

  return isSundayIsoDate(raw) ? raw : null;
}

async function getPreferencesFromApi(): Promise<UserPreferences | null> {
  const headersList = await headers();
  const host =
    headersList.get("x-forwarded-host") ?? headersList.get("host") ?? "localhost:3000";
  const protocol = headersList.get("x-forwarded-proto") ?? "http";
  const origin = `${protocol}://${host}`;

  const response = await fetch(`${origin}/api/preferences`, {
    cache: "no-store",
  });

  if (!response.ok) {
    return null;
  }

  return (await response.json()) as UserPreferences;
}

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<PlanPageSearchParams>;
}) {
  const preferences = await getPreferencesFromApi();
  const resolvedSearchParams = await searchParams;
  const initialWeekStartIso = parseValidSundayWeek(resolvedSearchParams.week);

  if (!preferences?.onboardingComplete) {
    redirect("/onboarding");
  }

  return (
    <WeeklyPlanClient
      initialPreferences={preferences}
      initialWeekStartIso={initialWeekStartIso}
    />
  );
}
