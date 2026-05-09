import { getMealPlan, getPreferences, getShoppingChecks } from "@/lib/db-helpers";
import {
  buildShoppingList,
  getCurrentWeekStartIso,
  getWeekRangeLabel,
} from "@/lib/shopping-utils";
import { ShoppingListClient } from "@/app/shopping/shopping-list-client";
import type { UserPreferences, WeeklyMealPlan } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ShoppingPage() {
  const weekStart = getCurrentWeekStartIso();
  const weekRange = getWeekRangeLabel(weekStart);

  const [preferences, mealPlan] = (await Promise.all([
    getPreferences(),
    getMealPlan(weekStart),
  ])) as [UserPreferences, WeeklyMealPlan | null];

  if (!mealPlan) {
    return (
      <ShoppingListClient
        planId={null}
        weekRange={weekRange}
        sections={[]}
        checkedKeys={[]}
      />
    );
  }

  const { sections } = buildShoppingList(mealPlan, preferences);
  const checks = await getShoppingChecks(mealPlan.id);
  const checkedKeys = checks
    .filter((check) => check.isChecked)
    .map((check) => check.ingredientKey);

  return (
    <ShoppingListClient
      planId={mealPlan.id}
      weekRange={weekRange}
      sections={sections}
      checkedKeys={checkedKeys}
    />
  );
}
