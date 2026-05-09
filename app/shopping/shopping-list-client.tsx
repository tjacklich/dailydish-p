"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { formatShoppingQuantity, type ShoppingListSection } from "@/lib/shopping-utils";
import type { Ingredient, WeeklyMealPlan } from "@/lib/types";

type ExpandedState = Record<Ingredient["category"], boolean>;

const DEFAULT_EXPANDED: ExpandedState = {
  "Meat & Seafood": true,
  Produce: true,
  "Dairy & Eggs": true,
  Pantry: true,
  Spices: true,
  Other: true,
};

const CATEGORY_ICONS: Record<Ingredient["category"], string> = {
  "Meat & Seafood": "🥩",
  Produce: "🥦",
  "Dairy & Eggs": "🥚",
  Pantry: "🥫",
  Spices: "🧂",
  Other: "•",
};

export function ShoppingListClient({
  planId,
  weekRange,
  sections,
  checkedKeys,
}: {
  planId: WeeklyMealPlan["id"] | null;
  weekRange: string;
  sections: ShoppingListSection[];
  checkedKeys: string[];
}) {
  const [expanded, setExpanded] = useState<ExpandedState>(DEFAULT_EXPANDED);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(checkedKeys));
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalItems = useMemo(
    () => sections.reduce((sum, section) => sum + section.items.length, 0),
    [sections],
  );

  const checkedCount = useMemo(() => {
    if (totalItems === 0) {
      return 0;
    }

    let count = 0;
    for (const section of sections) {
      for (const item of section.items) {
        if (checked.has(item.key)) {
          count += 1;
        }
      }
    }

    return count;
  }, [checked, sections, totalItems]);

  const progressPercent = totalItems > 0 ? (checkedCount / totalItems) * 100 : 0;

  async function handleToggleItem(itemKey: string) {
    if (!planId || savingKey) {
      return;
    }

    setError(null);
    setSavingKey(itemKey);

    const previous = new Set(checked);
    const next = new Set(checked);

    if (next.has(itemKey)) {
      next.delete(itemKey);
    } else {
      next.add(itemKey);
    }

    setChecked(next);

    try {
      const response = await fetch("/api/shopping/checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, ingredientKey: itemKey }),
      });

      if (!response.ok) {
        throw new Error("Could not save check state.");
      }
    } catch (toggleError) {
      setChecked(previous);
      const message =
        toggleError instanceof Error
          ? toggleError.message
          : "Could not save check state.";
      setError(message);
    } finally {
      setSavingKey(null);
    }
  }

  async function handleUncheckAll() {
    if (!planId || checked.size === 0 || isClearing) {
      return;
    }

    setError(null);
    setIsClearing(true);

    const previous = new Set(checked);
    setChecked(new Set());

    try {
      const response = await fetch("/api/shopping/checks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      if (!response.ok) {
        throw new Error("Could not clear checks.");
      }
    } catch (clearError) {
      setChecked(previous);
      const message =
        clearError instanceof Error ? clearError.message : "Could not clear checks.";
      setError(message);
    } finally {
      setIsClearing(false);
    }
  }

  if (!planId) {
    return (
      <main className="page-shell min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ef] to-[#fff3de] px-4 py-5 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-4 pb-28">
          <header className="space-y-1">
            <h1 className="text-4xl">Shopping List</h1>
            <p className="text-sm text-muted-foreground">{weekRange}</p>
          </header>

          <div className="rounded-3xl border border-dashed border-border bg-card px-5 py-12 text-center text-muted-foreground">
            Generate a meal plan to see your shopping list!
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ef] to-[#fff3de] px-4 py-5 sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-28">
        <header className="space-y-2">
          <h1 className="text-4xl">Shopping List</h1>
          <p className="text-sm text-muted-foreground">{weekRange}</p>

          <div className="rounded-2xl bg-card px-3 py-3 shadow-[var(--shadow-soft)]">
            <p className="text-sm font-medium text-foreground">
              {checkedCount} of {totalItems} items
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </header>

        {error ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleUncheckAll()}
            disabled={checkedCount === 0 || isClearing}
            className="min-h-11 rounded-lg border border-stone-300 bg-card px-3 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Uncheck All
          </button>
        </div>

        <section className="space-y-3">
          {sections.map((section) => {
            const isExpanded = expanded[section.category];
            const sectionChecked = section.items.filter((item) => checked.has(item.key)).length;

            return (
              <article
                key={section.category}
                className={`overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-soft)] ${section.items.length === 0 ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({
                      ...prev,
                      [section.category]: !prev[section.category],
                    }))
                  }
                  className="flex min-h-11 w-full items-center justify-between px-4 py-3 text-left"
                >
                  <div className="border-l-[3px] border-amber-400 pl-3">
                    <h2 className="font-sans text-base font-semibold tracking-tight">
                      <span className="mr-2" aria-hidden="true">{CATEGORY_ICONS[section.category]}</span>
                      {section.category}
                    </h2>
                    <p className="text-xs text-stone-500">
                      {section.items.length} items{section.items.length > 0 ? <span className="text-stone-500"> · {sectionChecked}/{section.items.length} checked</span> : ""}
                    </p>
                  </div>
                  {isExpanded ? (
                    <ChevronUp size={18} className="text-muted-foreground" />
                  ) : (
                    <ChevronDown size={18} className="text-muted-foreground" />
                  )}
                </button>

                {isExpanded ? (
                  <div className="space-y-1 border-t border-border/60 px-3 py-2">
                    {section.items.length === 0 ? (
                      <p className="px-2 py-2 text-sm text-muted-foreground">No items.</p>
                    ) : (
                      [...section.items].sort((a, b) => Number(checked.has(a.key)) - Number(checked.has(b.key))).map((item) => {
                        const isChecked = checked.has(item.key);

                        return (
                          <label
                            key={item.key}
                            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2 transition hover:bg-muted/60 ${isChecked ? "bg-stone-50" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={savingKey === item.key}
                              onChange={() => {
                                void handleToggleItem(item.key);
                              }}
                              className="mt-1 h-5 w-5 rounded border-border text-primary focus:ring-ring"
                            />
                            <span
                              className={`text-sm ${
                                isChecked
                                  ? "text-muted-foreground line-through opacity-60"
                                  : "text-foreground"
                              }`}
                            >
                              {formatShoppingQuantity(item.quantity)}
                              {item.unit ? ` ${item.unit}` : ""} {item.name}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
