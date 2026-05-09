"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, X } from "lucide-react";
import type {
  MealPlanSlot,
  PreferenceScores,
  Recipe,
  RecipePreview,
  UserPreferences,
  WeeklyMealPlan,
} from "@/lib/types";
import { WeekHeader } from "@/components/week-header";
import { LoadingMealCard } from "@/components/loading-meal-card";

type LibraryOption = Recipe & { optionSource: "library"; libraryScore: number };
type AiOption = RecipePreview & { optionSource: "ai" };
type SwapOption = LibraryOption | AiOption;

type LearningResponse = {
  preferenceScores: PreferenceScores;
  learnedPreferences: string;
};

type ScoredLibraryResponse = {
  recipes: Array<Recipe & { libraryScore: number }>;
  libraryCount: number;
};

type DayEntry = {
  dayIndex: number;
  date: Date;
  slot: MealPlanSlot | null;
  isCookDay: boolean;
};

const EMPTY_PREFERENCE_SCORES: PreferenceScores = {
  cuisine: [],
  proteinType: [],
  cookingMethod: [],
  texture: [],
  flavorProfile: [],
  mealFormat: [],
  effortLevel: [],
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const CUISINE_BADGE_COLORS: Record<string, string> = {
  american: "bg-amber-50 text-amber-700",
  mexican: "bg-red-50 text-red-700",
  italian: "bg-lime-50 text-lime-700",
  chinese: "bg-red-50 text-red-700",
  japanese: "bg-indigo-50 text-indigo-700",
  thai: "bg-emerald-50 text-emerald-700",
  indian: "bg-orange-50 text-orange-700",
  mediterranean: "bg-sky-50 text-sky-700",
  korean: "bg-rose-50 text-rose-700",
  greek: "bg-cyan-50 text-cyan-700",
  french: "bg-violet-50 text-violet-700",
  "middle eastern": "bg-amber-50 text-amber-700",
  other: "bg-stone-100 text-stone-600",
};

const CUISINE_GRADIENTS: Record<string, string> = {
  american: "from-amber-300 to-orange-400",
  mexican: "from-red-400 to-orange-500",
  italian: "from-lime-400 to-emerald-500",
  chinese: "from-red-500 to-rose-600",
  japanese: "from-indigo-500 to-blue-600",
  thai: "from-yellow-300 to-amber-500",
  indian: "from-orange-400 to-amber-600",
  mediterranean: "from-sky-400 to-cyan-600",
  korean: "from-rose-500 to-red-700",
  other: "from-zinc-400 to-zinc-600",
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter((value) => value.trim().length > 0)));
}

function sundayOfDate(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const weekday = copy.getDay();
  copy.setDate(copy.getDate() - weekday);
  return copy;
}

function parseSundayIsoToDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [yearRaw, monthRaw, dayRaw] = value.split("-");
  const year = Number.parseInt(yearRaw, 10);
  const month = Number.parseInt(monthRaw, 10);
  const day = Number.parseInt(dayRaw, 10);

  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (parsed.getDay() !== 0) {
    return null;
  }

  return isoDate(parsed) === value ? parsed : null;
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

function getWeekRangeLabel(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" });
  const weekMonth = monthFmt.format(weekStart);
  const endMonth = monthFmt.format(end);

  if (sameMonth) {
    return `${weekMonth} ${weekStart.getDate()} – ${end.getDate()}`;
  }

  return `${weekMonth} ${weekStart.getDate()} – ${endMonth} ${end.getDate()}`;
}

function cuisineBadgeClass(cuisine: string): string {
  const key = normalize(cuisine);
  return CUISINE_BADGE_COLORS[key] ?? CUISINE_BADGE_COLORS.other;
}

function cuisineGradient(cuisine: string): string {
  const key = normalize(cuisine);
  return CUISINE_GRADIENTS[key] ?? CUISINE_GRADIENTS.other;
}

function isLibraryOption(option: SwapOption): option is LibraryOption {
  return option.optionSource === "library";
}

function calcWithinTenPercent(value: number, target: number): boolean {
  if (!target) {
    return false;
  }

  const diff = Math.abs(value - target) / target;
  return diff <= 0.1;
}

function toPreview(recipe: SwapOption): RecipePreview {
  return {
    name: recipe.name,
    description: recipe.description,
    cuisine: recipe.cuisine,
    proteinType: recipe.proteinType,
    calories: recipe.calories,
    protein: recipe.protein,
    carbs: recipe.carbs,
    fat: recipe.fat,
    cookingMethod: recipe.cookingMethod,
    texture: recipe.texture,
    flavorProfile: recipe.flavorProfile,
    mealFormat: recipe.mealFormat,
    effortLevel: recipe.effortLevel,
  };
}

export function WeeklyPlanClient({
  initialPreferences,
  initialWeekStartIso,
}: {
  initialPreferences: UserPreferences;
  initialWeekStartIso?: string | null;
}) {
  const router = useRouter();
  const initialWeekStart =
    parseSundayIsoToDate(initialWeekStartIso) ?? sundayOfDate(new Date());

  const [preferences, setPreferences] = useState<UserPreferences>(initialPreferences);
  const [weekStart] = useState<Date>(initialWeekStart);
  const [mealPlan, setMealPlan] = useState<WeeklyMealPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showSwapSheet, setShowSwapSheet] = useState(false);
  const [swapSlot, setSwapSlot] = useState<MealPlanSlot | null>(null);
  const [swapOptions, setSwapOptions] = useState<SwapOption[]>([]);
  const [loadingSwapOptions, setLoadingSwapOptions] = useState(false);
  const [swapping, setSwapping] = useState(false);

  const [preferenceScores, setPreferenceScores] =
    useState<PreferenceScores>(EMPTY_PREFERENCE_SCORES);
  const [learnedPreferences, setLearnedPreferences] = useState("");
  const [learningLoaded, setLearningLoaded] = useState(false);

  const weekStartIso = useMemo(() => isoDate(weekStart), [weekStart]);

  const dayEntries = useMemo<DayEntry[]>(() => {
    return Array.from({ length: 7 }, (_, dayIndex) => {
      const date = addDays(weekStart, dayIndex);
      const slot =
        mealPlan?.slots.find(
          (mealSlot) => dayIndex >= mealSlot.startDay && dayIndex <= mealSlot.endDay,
        ) ?? null;

      return {
        dayIndex,
        date,
        slot,
        isCookDay: slot ? dayIndex === slot.startDay : false,
      };
    });
  }, [mealPlan, weekStart]);

  const summary = useMemo(() => {
    const plannedDays = dayEntries.filter((entry) => Boolean(entry.slot));

    if (plannedDays.length === 0) {
      return {
        avgCalories: 0,
        avgProtein: 0,
        onTarget: false,
      };
    }

    const total = plannedDays.reduce(
      (acc, entry) => {
        if (!entry.slot) {
          return acc;
        }

        return {
          calories: acc.calories + entry.slot.recipe.calories,
          protein: acc.protein + entry.slot.recipe.protein,
        };
      },
      { calories: 0, protein: 0 },
    );

    const avgCalories = total.calories / plannedDays.length;
    const avgProtein = total.protein / plannedDays.length;

    const onTarget =
      calcWithinTenPercent(avgCalories, preferences.calorieTarget) &&
      calcWithinTenPercent(avgProtein, preferences.proteinTarget);

    return {
      avgCalories,
      avgProtein,
      onTarget,
    };
  }, [dayEntries, preferences.calorieTarget, preferences.proteinTarget]);

  async function loadWeekPlan(startIso: string) {
    try {
      setLoadingPlan(true);
      setError(null);

      const response = await fetch(`/api/meal-plans?weekStart=${encodeURIComponent(startIso)}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Could not load meal plan.");
      }

      const data = (await response.json()) as WeeklyMealPlan | null;
      setMealPlan(data);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Could not load meal plan.";
      setError(message);
    } finally {
      setLoadingPlan(false);
    }
  }

  async function ensureLearningLoaded(): Promise<{
    scores: PreferenceScores;
    learned: string;
  }> {
    if (learningLoaded) {
      return { scores: preferenceScores, learned: learnedPreferences };
    }

    const response = await fetch("/api/preferences/learning", {
      cache: "no-store",
    });

    if (!response.ok) {
      setPreferenceScores(EMPTY_PREFERENCE_SCORES);
      setLearnedPreferences("");
      setLearningLoaded(true);
      return { scores: EMPTY_PREFERENCE_SCORES, learned: "" };
    }

    const data = (await response.json()) as LearningResponse;
    const scores = data.preferenceScores ?? EMPTY_PREFERENCE_SCORES;
    const learned = data.learnedPreferences ?? "";

    setPreferenceScores(scores);
    setLearnedPreferences(learned);
    setLearningLoaded(true);

    return { scores, learned };
  }

  async function buildSwapOptions(
    slot: MealPlanSlot,
    learning: { scores: PreferenceScores; learned: string },
  ): Promise<SwapOption[]> {
    const alreadyPicked = (mealPlan?.slots ?? [])
      .filter((item) => item.id !== slot.id)
      .map((item) => ({
        cuisine: item.recipe.cuisine,
        proteinType: item.recipe.proteinType,
        cookingMethod: item.recipe.cookingMethod,
      }));

    const varietyConstraints = {
      cuisines: unique(alreadyPicked.map((item) => item.cuisine)),
      proteins: unique(alreadyPicked.map((item) => item.proteinType)),
      cookingMethods: unique(alreadyPicked.map((item) => item.cookingMethod)),
      mealFormats: unique(
        (mealPlan?.slots ?? [])
          .filter((item) => item.id !== slot.id)
          .map((item) => item.recipe.mealFormat),
      ),
    };

    const selectedNames = unique(
      (mealPlan?.slots ?? [])
        .filter((item) => item.id !== slot.id)
        .map((item) => item.recipe.name),
    );

    const scoredResponse = await fetch("/api/recipes/scored", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        alreadyPicked,
        preferenceScores: learning.scores,
        noveltyMode: preferences.noveltyMode,
      }),
    });

    if (!scoredResponse.ok) {
      throw new Error("Could not score recipe library.");
    }

    const scoredData = (await scoredResponse.json()) as ScoredLibraryResponse;

    const libraryOptions =
      scoredData.libraryCount === 0
        ? []
        : scoredData.recipes
            .filter((recipe) => recipe.id !== slot.recipeId)
            .map((recipe) => ({ ...recipe, optionSource: "library" as const }));

    const aiCount = Math.max(0, 3 - libraryOptions.length);
    let aiOptions: AiOption[] = [];

    if (aiCount > 0) {
      const excluded = unique([slot.recipe.name]);

      const previewResponse = await fetch("/api/generate-recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: aiCount,
          mode: "preview",
          preferences,
          learnedPreferences: learning.learned,
          alreadySelected: selectedNames,
          excluded,
          varietyConstraints,
        }),
      });

      if (!previewResponse.ok) {
        throw new Error("Could not generate AI swap options.");
      }

      const previews = (await previewResponse.json()) as RecipePreview[];

      aiOptions = previews.map((recipe) => ({
        ...recipe,
        optionSource: "ai" as const,
      }));

      if (aiOptions.length < aiCount) {
        const topUpResponse = await fetch("/api/generate-recipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            count: aiCount - aiOptions.length,
            mode: "preview",
            preferences,
            learnedPreferences: learning.learned,
            alreadySelected: selectedNames,
            excluded: unique([
              ...excluded,
              ...aiOptions.map((item) => item.name),
            ]),
            varietyConstraints,
          }),
        });

        if (topUpResponse.ok) {
          const topUp = (await topUpResponse.json()) as RecipePreview[];
          aiOptions = [
            ...aiOptions,
            ...topUp.map((recipe) => ({ ...recipe, optionSource: "ai" as const })),
          ];
        }
      }
    }

    return [...libraryOptions, ...aiOptions].slice(0, 3);
  }

  async function openSwap(slot: MealPlanSlot) {
    try {
      setSwapSlot(slot);
      setShowSwapSheet(true);
      setLoadingSwapOptions(true);
      setSwapOptions([]);
      setError(null);

      const learning = await ensureLearningLoaded();
      const options = await buildSwapOptions(slot, learning);
      setSwapOptions(options);
    } catch (swapError) {
      const message =
        swapError instanceof Error ? swapError.message : "Could not load swap options.";
      setError(message);
    } finally {
      setLoadingSwapOptions(false);
    }
  }

  async function executeSwap(option: SwapOption) {
    if (!swapSlot) {
      return;
    }

    setSwapping(true);
    setError(null);

    try {
      const oldRecipe = swapSlot.recipe;
      let finalRecipe: Recipe;

      if (isLibraryOption(option)) {
        finalRecipe = option;
      } else {
        const fullResponse = await fetch("/api/generate-recipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            count: 1,
            mode: "full",
            preferences,
            learnedPreferences,
            alreadySelected: unique(
              (mealPlan?.slots ?? [])
                .filter((slot) => slot.id !== swapSlot.id)
                .map((slot) => slot.recipe.name),
            ),
            excluded: [oldRecipe.name],
            varietyConstraints: {
              cuisines: unique(
                (mealPlan?.slots ?? [])
                  .filter((slot) => slot.id !== swapSlot.id)
                  .map((slot) => slot.recipe.cuisine),
              ),
              proteins: unique(
                (mealPlan?.slots ?? [])
                  .filter((slot) => slot.id !== swapSlot.id)
                  .map((slot) => slot.recipe.proteinType),
              ),
              cookingMethods: unique(
                (mealPlan?.slots ?? [])
                  .filter((slot) => slot.id !== swapSlot.id)
                  .map((slot) => slot.recipe.cookingMethod),
              ),
              mealFormats: unique(
                (mealPlan?.slots ?? [])
                  .filter((slot) => slot.id !== swapSlot.id)
                  .map((slot) => slot.recipe.mealFormat),
              ),
            },
            previewRecipes: [toPreview(option)],
          }),
        });

        if (!fullResponse.ok) {
          throw new Error("Could not generate full swapped recipe.");
        }

        const fullRecipes = (await fullResponse.json()) as Recipe[];
        const generated = fullRecipes[0];

        if (!generated) {
          throw new Error("No full recipe returned for swap.");
        }

        const saveResponse = await fetch("/api/recipes/upsert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipe: generated }),
        });

        if (!saveResponse.ok) {
          throw new Error("Could not save swapped recipe.");
        }

        finalRecipe = (await saveResponse.json()) as Recipe;
      }

      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: oldRecipe.id,
          recipeName: oldRecipe.name,
          cuisine: oldRecipe.cuisine,
          proteinType: oldRecipe.proteinType,
          signal: "swapped_away",
        }),
      });

      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: finalRecipe.id,
          recipeName: finalRecipe.name,
          cuisine: finalRecipe.cuisine,
          proteinType: finalRecipe.proteinType,
          signal: "selected",
        }),
      });

      const updateResponse = await fetch("/api/meal-plans/slot", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: swapSlot.id,
          newRecipeId: finalRecipe.id,
        }),
      });

      if (!updateResponse.ok) {
        throw new Error("Could not update meal plan slot.");
      }

      setShowSwapSheet(false);
      setSwapSlot(null);
      await loadWeekPlan(weekStartIso);
    } catch (swapError) {
      const message = swapError instanceof Error ? swapError.message : "Swap failed.";
      setError(message);
    } finally {
      setSwapping(false);
    }
  }

  useEffect(() => {
    void loadWeekPlan(weekStartIso);
  }, [weekStartIso]);

  useEffect(() => {
    setPreferences(initialPreferences);
  }, [initialPreferences]);

  const weekRange = getWeekRangeLabel(weekStart);

  return (
    <main className="page-shell min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ef] to-[#fff3de] px-4 py-5 md:px-8 lg:px-16">
      <div className="mx-auto w-full max-w-4xl space-y-5 pb-44">
        {error ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {error}
          </p>
        ) : null}

        <WeekHeader
          weekRange={weekRange}
          avgCalories={summary.avgCalories}
          avgProtein={summary.avgProtein}
          onGenerate={() => router.push(`/plan/generate?week=${encodeURIComponent(weekStartIso)}`)}
          onAdjust={() => router.push("/settings")}
        />

        <section>
          <div className="rounded-2xl bg-card/70 px-4 py-3 shadow-[var(--shadow-soft)]">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Weekly insight</p>
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              <p className="rounded-lg bg-white px-3 py-1.5 shadow-sm"><span className="font-semibold">{dayEntries.filter((entry) => entry.isCookDay).length}</span> cook days</p>
              <p className="rounded-lg bg-white px-3 py-1.5 shadow-sm"><span className="font-semibold">{dayEntries.filter((entry) => !entry.isCookDay).length}</span> leftover days</p>
              <p className="rounded-lg bg-white px-3 py-1.5 shadow-sm"><span className="font-semibold">{Math.round(summary.avgCalories)}</span> avg cal</p>
              <p className="rounded-lg bg-white px-3 py-1.5 shadow-sm"><span className="font-semibold">{Math.round(summary.avgProtein)}g</span> avg protein</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          {loadingPlan
            ? Array.from({ length: 7 }).map((_, index) => <LoadingMealCard key={index} />)
            : dayEntries.map((entry) => {
                const recipe = entry.slot?.recipe;
                const hasMeal = Boolean(recipe);

                return (
                  <article
                    key={entry.dayIndex}
                    onClick={() => {
                      if (recipe?.id) {
                        router.push(`/recipes/${recipe.id}`);
                      }
                    }}
                    className={`relative overflow-hidden rounded-2xl p-4 pl-5 shadow-[var(--shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                      hasMeal
                        ? entry.isCookDay
                          ? "bg-card"
                          : "bg-[#fbfbf9]"
                        : "border border-dashed border-border bg-background"
                    } ${recipe?.id ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <div className={`absolute inset-y-0 left-0 w-1 ${entry.isCookDay ? "bg-amber-500" : "bg-stone-300"}`} />
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <p className="text-[11px] uppercase tracking-[0.12em]">
                          <span className="font-semibold text-amber-700">{DAY_NAMES[entry.dayIndex]}</span>
                          <span className="ml-1 font-normal normal-case tracking-normal text-stone-500">{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(entry.date)}</span>
                        </p>

                        {hasMeal && recipe ? (
                          <>
                            <h2 className="text-lg font-semibold leading-tight">{recipe.name}</h2>

                            <div className="flex flex-wrap items-center gap-2">
                              {entry.isCookDay ? (
                                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
                                  Cook
                                </span>
                              ) : (
                                <span className="rounded-full border border-stone-300 px-2 py-0.5 text-xs text-stone-500">
                                  Leftover
                                </span>
                              )}

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${cuisineBadgeClass(
                                  recipe.cuisine,
                                )}`}
                              >
                                {recipe.cuisine || "Other"}
                              </span>

                              <span className="text-xs text-stone-500">
                                {Math.round(recipe.calories)} cal · {Math.round(recipe.protein)}g protein
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                            No meal planned
                          </div>
                        )}
                      </div>

                      {entry.isCookDay && entry.slot ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void openSwap(entry.slot as MealPlanSlot);
                          }}
                          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg transition hover:bg-stone-100"
                          aria-label="Swap recipe"
                        >
                          <ArrowLeftRight size={18} />
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
        </section>
      </div>


      {showSwapSheet ? (
        <div className="fixed inset-0 z-50 bg-black/40">
          <div className="absolute inset-x-0 bottom-0 mx-auto h-[80vh] w-full max-w-3xl rounded-t-3xl border border-border bg-card p-4 shadow-xl sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-2xl">
                  Swap {swapSlot ? `${DAY_NAMES[swapSlot.startDay]} – ${DAY_NAMES[swapSlot.endDay]}` : "Meal"}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!swapping) {
                    setShowSwapSheet(false);
                    setSwapSlot(null);
                  }
                }}
                className="rounded-xl border border-border p-2 transition hover:bg-muted"
                aria-label="Close swap"
              >
                <X size={18} />
              </button>
            </div>

            <div className="h-[calc(80vh-88px)] overflow-auto pb-6">
              {loadingSwapOptions ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-40 animate-pulse rounded-2xl border border-border bg-background"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {swapOptions.map((option) => (
                    <article
                      key={`${option.optionSource}-${option.name}`}
                      className="overflow-hidden rounded-2xl border border-border bg-background"
                    >
                      <div className={`h-8 bg-gradient-to-r ${cuisineGradient(option.cuisine)}`} />

                      <div className="space-y-2 p-3">
                        <h4 className="text-lg leading-tight">{option.name}</h4>
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {option.description}
                        </p>

                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                            {option.cuisine || "Other"}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                            {option.cookingMethod || "Method"}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                            {option.texture || "Texture"}
                          </span>
                          {isLibraryOption(option) ? (
                            <span className="rounded-full bg-secondary/25 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                              From your library
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {Math.round(option.calories)} cal · {Math.round(option.protein)}g protein · {Math.round(option.carbs)}g carbs · {Math.round(option.fat)}g fat
                        </p>

                        <button
                          type="button"
                          onClick={() => void executeSwap(option)}
                          disabled={swapping}
                          className="w-full rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
                        >
                          {swapping ? "Swapping..." : "Swap"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
