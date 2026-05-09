import type { Ingredient, UserPreferences, WeeklyMealPlan } from "@/lib/types";

const CATEGORY_ORDER: Ingredient["category"][] = [
  "Meat & Seafood",
  "Produce",
  "Dairy & Eggs",
  "Pantry",
  "Spices",
  "Other",
];

type AggregatedItemInternal = {
  key: string;
  name: string;
  normalizedName: string;
  unit: string;
  normalizedUnit: string;
  quantity: number;
  category: Ingredient["category"];
};

export type ShoppingListItem = {
  key: string;
  name: string;
  unit: string;
  quantity: number;
  category: Ingredient["category"];
};

export type ShoppingListSection = {
  category: Ingredient["category"];
  items: ShoppingListItem[];
};

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function roundQuantity(value: number): number {
  return Number.parseFloat(value.toFixed(2));
}

function isPantryStapleMatch(
  ingredientName: string,
  pantryStaples: string[],
): boolean {
  const normalizedIngredient = normalizeText(ingredientName);

  return pantryStaples.some((staple) => {
    const normalizedStaple = normalizeText(staple);
    if (!normalizedStaple) {
      return false;
    }

    return normalizedIngredient.includes(normalizedStaple);
  });
}

function sundayOfDate(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentWeekStartIso(now = new Date()): string {
  return isoDate(sundayOfDate(now));
}

export function getWeekRangeLabel(weekStartIso: string): string {
  const weekStart = new Date(`${weekStartIso}T00:00:00`);
  const weekEnd = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" });
  const startMonth = monthFmt.format(weekStart);
  const endMonth = monthFmt.format(weekEnd);

  if (sameMonth) {
    return `${startMonth} ${weekStart.getDate()} – ${weekEnd.getDate()}`;
  }

  return `${startMonth} ${weekStart.getDate()} – ${endMonth} ${weekEnd.getDate()}`;
}

export function formatShoppingQuantity(quantity: number): string {
  if (Number.isInteger(quantity)) {
    return String(quantity);
  }

  return roundQuantity(quantity).toString();
}

export function buildShoppingList(
  mealPlan: WeeklyMealPlan,
  preferences: UserPreferences,
): {
  sections: ShoppingListSection[];
  totalItems: number;
} {
  const pantryStaples = preferences.pantryStaples.map((item) => normalizeText(item));
  const grouped = new Map<string, AggregatedItemInternal>();

  for (const slot of mealPlan.slots) {
    const daysInSlot = Math.max(1, slot.endDay - slot.startDay + 1);
    const recipeServings = slot.recipe.servings > 0 ? slot.recipe.servings : 1;
    const multiplier = (preferences.servings * daysInSlot) / recipeServings;

    for (const ingredient of slot.recipe.ingredients) {
      if (!ingredient?.name) {
        continue;
      }

      if (isPantryStapleMatch(ingredient.name, pantryStaples)) {
        continue;
      }

      const normalizedName = normalizeText(ingredient.name);
      if (!normalizedName) {
        continue;
      }

      const normalizedUnit = normalizeText(ingredient.unit ?? "");
      const category = ingredient.category ?? "Other";
      const quantity = Math.max(0, ingredient.quantity * multiplier);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }

      const key = `${normalizedName}|${normalizedUnit}`;
      const existing = grouped.get(key);

      if (!existing) {
        grouped.set(key, {
          key: `${category}|${normalizedName}|${normalizedUnit}`,
          name: normalizedName,
          normalizedName,
          unit: ingredient.unit?.trim() ?? "",
          normalizedUnit,
          quantity,
          category,
        });
      } else {
        existing.quantity += quantity;
      }
    }
  }

  const sections: ShoppingListSection[] = CATEGORY_ORDER.map((category) => ({
    category,
    items: [],
  }));
  const sectionIndex = new Map(
    sections.map((section, index) => [section.category, index]),
  );

  for (const item of grouped.values()) {
    const index = sectionIndex.get(item.category);
    const section = index === undefined ? sections[sections.length - 1] : sections[index];

    section.items.push({
      key: item.key,
      name: item.name,
      unit: item.unit,
      quantity: roundQuantity(item.quantity),
      category: item.category,
    });
  }

  for (const section of sections) {
    section.items.sort((a, b) => {
      if (a.name === b.name) {
        return a.unit.localeCompare(b.unit);
      }

      return a.name.localeCompare(b.name);
    });
  }

  return {
    sections,
    totalItems: sections.reduce((acc, section) => acc + section.items.length, 0),
  };
}
