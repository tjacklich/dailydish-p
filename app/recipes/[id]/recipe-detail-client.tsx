"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock3,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Utensils,
} from "lucide-react";
import type { Ingredient, Recipe, UserPreferences } from "@/lib/types";

const INGREDIENT_CATEGORIES: Ingredient["category"][] = [
  "Meat & Seafood",
  "Produce",
  "Dairy & Eggs",
  "Pantry",
  "Spices",
  "Other",
];

const DISLIKE_REASON_OPTIONS = [
  "Too complex",
  "Bad flavor combo",
  "Bad ingredients",
  "Takes too long",
  "Other",
] as const;

const MODIFICATION_SUGGESTIONS = [
  "Make it spicier",
  "Substitute protein",
  "Reduce carbs",
  "Make it faster",
] as const;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function formatQuantity(quantity: number): string {
  if (Number.isInteger(quantity)) {
    return String(quantity);
  }

  return parseFloat(quantity.toFixed(2)).toString();
}

function getCuisineBadgeClass(cuisine: string): string {
  const key = normalize(cuisine);

  if (key === "american") {
    return "bg-amber-100 text-amber-900";
  }

  if (key === "mexican") {
    return "bg-red-100 text-red-900";
  }

  if (key === "italian") {
    return "bg-lime-100 text-lime-900";
  }

  if (key === "chinese") {
    return "bg-rose-100 text-rose-900";
  }

  if (key === "japanese") {
    return "bg-indigo-100 text-indigo-900";
  }

  if (key === "thai") {
    return "bg-yellow-100 text-yellow-900";
  }

  if (key === "indian") {
    return "bg-orange-100 text-orange-900";
  }

  if (key === "mediterranean") {
    return "bg-cyan-100 text-cyan-900";
  }

  if (key === "korean") {
    return "bg-pink-100 text-pink-900";
  }

  return "bg-zinc-100 text-zinc-900";
}

function compareArrays(oldValue: unknown, newValue: unknown): boolean {
  return JSON.stringify(oldValue) !== JSON.stringify(newValue);
}

function buildDiffSummary(original: Recipe, modified: Partial<Recipe>): string[] {
  const lines: string[] = [];

  const scalarFields: Array<{ key: keyof Recipe; label: string }> = [
    { key: "name", label: "name" },
    { key: "description", label: "description" },
    { key: "cuisine", label: "cuisine" },
    { key: "proteinType", label: "protein type" },
    { key: "prepTime", label: "prep time" },
    { key: "cookTime", label: "cook time" },
    { key: "servings", label: "servings" },
    { key: "calories", label: "calories" },
    { key: "protein", label: "protein" },
    { key: "carbs", label: "carbs" },
    { key: "fat", label: "fat" },
    { key: "cookingMethod", label: "cooking method" },
    { key: "texture", label: "texture" },
    { key: "flavorProfile", label: "flavor profile" },
    { key: "mealFormat", label: "meal format" },
    { key: "effortLevel", label: "effort level" },
    { key: "reheatQuality", label: "reheat quality" },
  ];

  for (const { key, label } of scalarFields) {
    const oldValue = original[key];
    const newValue = modified[key];

    if (newValue === undefined) {
      continue;
    }

    if (oldValue !== newValue) {
      lines.push(`Changed ${label}: ${String(oldValue)} -> ${String(newValue)}`);
    }
  }

  if (modified.ingredients && compareArrays(original.ingredients, modified.ingredients)) {
    const oldNames = original.ingredients.map((item) => item.name).slice(0, 5).join(", ");
    const newNames = modified.ingredients.map((item) => item.name).slice(0, 5).join(", ");
    lines.push(`Changed ingredients: ${oldNames || "none"} -> ${newNames || "none"}`);
  }

  if (modified.instructions && compareArrays(original.instructions, modified.instructions)) {
    lines.push(
      `Changed instructions: ${original.instructions.length} steps -> ${modified.instructions.length} steps`,
    );
  }

  return lines;
}

export function RecipeDetailClient({
  initialRecipe,
  preferences,
}: {
  initialRecipe: Recipe;
  preferences: UserPreferences;
}) {
  const router = useRouter();

  const [recipe, setRecipe] = useState<Recipe>(initialRecipe);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isThumbsDownPopoverOpen, setIsThumbsDownPopoverOpen] = useState(false);
  const [thumbsDownReasons, setThumbsDownReasons] = useState<string[]>([]);
  const [neverShowAgain, setNeverShowAgain] = useState(false);
  const [pendingThumbsDown, setPendingThumbsDown] = useState(false);
  const [submittingThumbsDown, setSubmittingThumbsDown] = useState(false);

  const [expandedCategories, setExpandedCategories] = useState<
    Record<Ingredient["category"], boolean>
  >({
    "Meat & Seafood": true,
    Produce: true,
    "Dairy & Eggs": true,
    Pantry: true,
    Spices: true,
    Other: true,
  });

  const [isModifyExpanded, setIsModifyExpanded] = useState(false);
  const [modificationInput, setModificationInput] = useState("");
  const [isModifying, setIsModifying] = useState(false);
  const [modifiedRecipe, setModifiedRecipe] = useState<Partial<Recipe> | null>(null);
  const [diffSummary, setDiffSummary] = useState<string[]>([]);
  const [applyingModification, setApplyingModification] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const groupedIngredients = useMemo(() => {
    const grouped: Record<Ingredient["category"], Ingredient[]> = {
      "Meat & Seafood": [],
      Produce: [],
      "Dairy & Eggs": [],
      Pantry: [],
      Spices: [],
      Other: [],
    };

    for (const ingredient of recipe.ingredients) {
      const category = grouped[ingredient.category] ? ingredient.category : "Other";
      grouped[category].push(ingredient);
    }

    return grouped;
  }, [recipe.ingredients]);

  const nutritionStats = useMemo(
    () => [
      { label: "Prep", value: `${recipe.prepTime} min`, icon: Timer },
      { label: "Cook", value: `${recipe.cookTime} min`, icon: Clock3 },
      { label: "Calories", value: `${recipe.calories} cal`, icon: Flame },
      { label: "Protein", value: `${recipe.protein}g`, icon: Dumbbell },
      { label: "Carbs", value: `${recipe.carbs}g`, icon: Utensils },
      { label: "Fat", value: `${recipe.fat}g`, icon: Droplets },
    ],
    [recipe.calories, recipe.carbs, recipe.cookTime, recipe.fat, recipe.prepTime, recipe.protein],
  );

  const thumbsDownActive = recipe.feedback === "thumbs_down" || pendingThumbsDown;

  function showToast(message: string) {
    setToastMessage(message);

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  }

  async function saveRecipePatch(patch: Partial<Recipe>): Promise<Recipe> {
    const response = await fetch("/api/recipes/upsert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: patch }),
    });

    if (!response.ok) {
      throw new Error("Failed to save recipe changes.");
    }

    return (await response.json()) as Recipe;
  }

  async function recordSignal(signal: Recipe["feedback"] | "favorited" | "unfavorited" | "selected" | "swapped_away") {
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipeId: recipe.id,
        recipeName: recipe.name,
        cuisine: recipe.cuisine,
        proteinType: recipe.proteinType,
        signal,
      }),
    });
  }

  async function handleFavoriteToggle() {
    try {
      setErrorMessage(null);
      const nextFavorite = !recipe.isFavorite;
      const updated = await saveRecipePatch({
        id: recipe.id,
        isFavorite: nextFavorite,
      });
      setRecipe(updated);

      await recordSignal(nextFavorite ? "favorited" : "unfavorited");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update favorite.";
      setErrorMessage(message);
    }
  }

  async function handleThumbsUpToggle() {
    try {
      setErrorMessage(null);
      setIsThumbsDownPopoverOpen(false);
      setPendingThumbsDown(false);

      if (recipe.feedback === "thumbs_up") {
        const updated = await saveRecipePatch({ id: recipe.id, feedback: null });
        setRecipe(updated);
        return;
      }

      const updated = await saveRecipePatch({
        id: recipe.id,
        feedback: "thumbs_up",
        dislikeReasons: [],
      });
      setRecipe(updated);

      await recordSignal("thumbs_up");
      showToast("More like this!");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update feedback.";
      setErrorMessage(message);
    }
  }

  function openThumbsDownPopover() {
    setIsThumbsDownPopoverOpen(true);
    setPendingThumbsDown(true);
    setThumbsDownReasons(recipe.dislikeReasons ?? []);
    setNeverShowAgain(false);
  }

  async function finalizeThumbsDown() {
    if (!pendingThumbsDown || submittingThumbsDown) {
      return;
    }

    try {
      setSubmittingThumbsDown(true);
      setErrorMessage(null);

      const updated = await saveRecipePatch({
        id: recipe.id,
        feedback: "thumbs_down",
        dislikeReasons: thumbsDownReasons,
        isHidden: neverShowAgain,
      });
      setRecipe(updated);

      await recordSignal("thumbs_down");
      showToast("Got it — fewer like this");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update feedback.";
      setErrorMessage(message);
    } finally {
      setSubmittingThumbsDown(false);
      setPendingThumbsDown(false);
      setIsThumbsDownPopoverOpen(false);
    }
  }

  async function handleThumbsDownClick() {
    try {
      setErrorMessage(null);

      if (recipe.feedback === "thumbs_down" && !pendingThumbsDown) {
        const updated = await saveRecipePatch({ id: recipe.id, feedback: null });
        setRecipe(updated);
        setIsThumbsDownPopoverOpen(false);
        return;
      }

      openThumbsDownPopover();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update feedback.";
      setErrorMessage(message);
    }
  }

  function toggleReason(reason: string) {
    setThumbsDownReasons((prev) =>
      prev.includes(reason)
        ? prev.filter((item) => item !== reason)
        : [...prev, reason],
    );
  }

  async function handleModifySubmit() {
    const request = modificationInput.trim();

    if (!request || isModifying) {
      return;
    }

    try {
      setErrorMessage(null);
      setIsModifying(true);

      const response = await fetch("/api/modify-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipe,
          modification: request,
          preferences,
        }),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string };
        throw new Error(errorData.error ?? "Failed to modify recipe.");
      }

      const data = (await response.json()) as Partial<Recipe>;
      setModifiedRecipe(data);

      const lines = buildDiffSummary(recipe, data);
      setDiffSummary(
        lines.length > 0 ? lines : ["No material changes detected in recipe fields."],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to modify recipe.";
      setErrorMessage(message);
    } finally {
      setIsModifying(false);
    }
  }

  async function handleApplyModification() {
    if (!modifiedRecipe || applyingModification) {
      return;
    }

    try {
      setErrorMessage(null);
      setApplyingModification(true);

      const recipeToSave: Partial<Recipe> = {
        name: modifiedRecipe.name ?? recipe.name,
        description: modifiedRecipe.description ?? recipe.description,
        cuisine: modifiedRecipe.cuisine ?? recipe.cuisine,
        proteinType: modifiedRecipe.proteinType ?? recipe.proteinType,
        prepTime: modifiedRecipe.prepTime ?? recipe.prepTime,
        cookTime: modifiedRecipe.cookTime ?? recipe.cookTime,
        servings: modifiedRecipe.servings ?? recipe.servings,
        calories: modifiedRecipe.calories ?? recipe.calories,
        protein: modifiedRecipe.protein ?? recipe.protein,
        carbs: modifiedRecipe.carbs ?? recipe.carbs,
        fat: modifiedRecipe.fat ?? recipe.fat,
        ingredients: modifiedRecipe.ingredients ?? recipe.ingredients,
        instructions: modifiedRecipe.instructions ?? recipe.instructions,
        cookingMethod: modifiedRecipe.cookingMethod ?? recipe.cookingMethod,
        texture: modifiedRecipe.texture ?? recipe.texture,
        flavorProfile: modifiedRecipe.flavorProfile ?? recipe.flavorProfile,
        mealFormat: modifiedRecipe.mealFormat ?? recipe.mealFormat,
        effortLevel: modifiedRecipe.effortLevel ?? recipe.effortLevel,
        reheatQuality: modifiedRecipe.reheatQuality ?? recipe.reheatQuality,
        isFavorite: false,
        feedback: null,
        isHidden: false,
        dislikeReasons: [],
        isUserUploaded: false,
        source: "user_modified",
        createdAt: new Date().toISOString(),
      };

      const saveResponse = await fetch("/api/recipes/upsert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipe: recipeToSave }),
      });

      if (!saveResponse.ok) {
        throw new Error("Failed to save modified recipe.");
      }

      const savedRecipe = (await saveResponse.json()) as Recipe;

      const replaceResponse = await fetch("/api/meal-plans/replace-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldRecipeId: recipe.id,
          newRecipeId: savedRecipe.id,
        }),
      });

      if (!replaceResponse.ok) {
        throw new Error("Failed to update meal plan slots for modified recipe.");
      }

      setRecipe(savedRecipe);
      setModifiedRecipe(null);
      setDiffSummary([]);
      setModificationInput("");
      showToast("Applied changes");

      router.replace(`/recipes/${savedRecipe.id}`);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to apply changes.";
      setErrorMessage(message);
    } finally {
      setApplyingModification(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ef] to-[#fff3de] px-4 py-5 sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-24">
        {errorMessage ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {errorMessage}
          </p>
        ) : null}

        <header className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-1.5 text-sm transition hover:bg-muted"
          >
            <ArrowLeft size={16} />
            Back
          </button>

          <div className="space-y-2">
            <h1 className="text-4xl leading-tight sm:text-5xl">{recipe.name}</h1>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getCuisineBadgeClass(
                recipe.cuisine,
              )}`}
            >
              {recipe.cuisine || "Other"}
            </span>
          </div>

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleFavoriteToggle()}
              className={`rounded-xl border px-3 py-2 transition ${
                recipe.isFavorite
                  ? "border-red-200 bg-red-50 text-red-600"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Toggle favorite"
            >
              <Heart
                size={18}
                className={recipe.isFavorite ? "fill-current" : ""}
              />
            </button>

            <button
              type="button"
              onClick={() => void handleThumbsUpToggle()}
              className={`rounded-xl border px-3 py-2 transition ${
                recipe.feedback === "thumbs_up"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Thumbs up"
            >
              <ThumbsUp
                size={18}
                className={recipe.feedback === "thumbs_up" ? "fill-current" : ""}
              />
            </button>

            <button
              type="button"
              onClick={() => void handleThumbsDownClick()}
              className={`rounded-xl border px-3 py-2 transition ${
                thumbsDownActive
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
              aria-label="Thumbs down"
            >
              <ThumbsDown
                size={18}
                className={thumbsDownActive ? "fill-current" : ""}
              />
            </button>

            {isThumbsDownPopoverOpen ? (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => {
                    void finalizeThumbsDown();
                  }}
                />

                <div className="absolute left-0 top-14 z-30 w-full max-w-md rounded-2xl border border-border bg-card p-4 shadow-xl">
                  <h2 className="text-sm font-semibold text-foreground">
                    What didn&apos;t you like?
                  </h2>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {DISLIKE_REASON_OPTIONS.map((reason) => {
                      const active = thumbsDownReasons.includes(reason);

                      return (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => toggleReason(reason)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border bg-background text-foreground"
                          }`}
                        >
                          {reason}
                        </button>
                      );
                    })}
                  </div>

                  <label className="mt-4 flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                    <span>Never show again</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={neverShowAgain}
                      onClick={() => setNeverShowAgain((prev) => !prev)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                        neverShowAgain ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${
                          neverShowAgain ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      void finalizeThumbsDown();
                    }}
                    disabled={submittingThumbsDown}
                    className="mt-4 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
                  >
                    {submittingThumbsDown ? "Submitting..." : "Submit"}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </header>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <h2 className="text-2xl">Nutrition</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {nutritionStats.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Icon size={16} />
                    <p className="text-xs font-medium uppercase tracking-wide">
                      {item.label}
                    </p>
                  </div>
                  <p className="mt-2 text-base font-semibold">{item.value}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <h2 className="text-2xl">Ingredients</h2>
          <div className="mt-4 space-y-3">
            {INGREDIENT_CATEGORIES.map((category) => {
              const ingredients = groupedIngredients[category];

              if (ingredients.length === 0) {
                return null;
              }

              const expanded = expandedCategories[category];

              return (
                <div key={category} className="rounded-2xl border border-border bg-background">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCategories((prev) => ({
                        ...prev,
                        [category]: !prev[category],
                      }))
                    }
                    className="flex w-full items-center justify-between px-4 py-3 text-left"
                  >
                    <span className="font-semibold">{category}</span>
                    {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {expanded ? (
                    <ul className="space-y-2 border-t border-border px-4 py-3 text-sm leading-6">
                      {ingredients.map((ingredient, index) => (
                        <li key={`${ingredient.name}-${index}`}>
                          {formatQuantity(ingredient.quantity)} {ingredient.unit} {ingredient.name}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <h2 className="text-2xl">Instructions</h2>
          <ol className="mt-4 space-y-4 text-base leading-8">
            {recipe.instructions.map((step, index) => (
              <li key={index} className="flex gap-3">
                <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                  {index + 1}
                </span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <button
            type="button"
            onClick={() => setIsModifyExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between text-left"
          >
            <h2 className="text-2xl">Modify this recipe</h2>
            {isModifyExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>

          {isModifyExpanded ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {MODIFICATION_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setModificationInput(suggestion)}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium transition hover:border-primary/40"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={modificationInput}
                  onChange={(event) => setModificationInput(event.target.value)}
                  placeholder="Ask to modify this recipe..."
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-primary/30 focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => {
                    void handleModifySubmit();
                  }}
                  disabled={isModifying}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
                >
                  {isModifying ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary-foreground border-r-transparent" />
                      Modifying...
                    </span>
                  ) : (
                    "Modify"
                  )}
                </button>
              </div>

              {modifiedRecipe ? (
                <div className="space-y-3 rounded-2xl border border-border bg-background p-4">
                  <h3 className="text-lg font-semibold">Modified Recipe Preview</h3>
                  <p className="text-sm text-muted-foreground">
                    {modifiedRecipe.name ?? recipe.name}
                  </p>

                  <div className="space-y-1 rounded-xl border border-border bg-card px-3 py-2 text-sm">
                    <p className="font-medium">Changed:</p>
                    {diffSummary.map((line) => (
                      <p key={line} className="text-muted-foreground">
                        {line}
                      </p>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void handleApplyModification();
                      }}
                      disabled={applyingModification}
                      className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
                    >
                      {applyingModification ? "Applying..." : "Apply Changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModifiedRecipe(null);
                        setDiffSummary([]);
                      }}
                      className="rounded-xl border border-border px-4 py-2 text-sm font-medium transition hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      {toastMessage ? (
        <div className="fixed right-4 top-4 z-50 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 shadow">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
