"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, X } from "lucide-react";
import type { Ingredient, Recipe } from "@/lib/types";

const INGREDIENT_CATEGORIES: Ingredient["category"][] = [
  "Meat & Seafood",
  "Produce",
  "Dairy & Eggs",
  "Pantry",
  "Spices",
  "Other",
];

type RecipeFormDraft = {
  name: string;
  description: string;
  cuisine: string;
  proteinType: string;
  prepTime: number;
  cookTime: number;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  cookingMethod: string;
  texture: string;
  flavorProfile: string;
  mealFormat: string;
  effortLevel: string;
  reheatQuality: string;
  ingredients: Ingredient[];
  instructions: string[];
};

const EMPTY_DRAFT: RecipeFormDraft = {
  name: "",
  description: "",
  cuisine: "",
  proteinType: "",
  prepTime: 0,
  cookTime: 0,
  servings: 2,
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  cookingMethod: "",
  texture: "",
  flavorProfile: "",
  mealFormat: "",
  effortLevel: "",
  reheatQuality: "good",
  ingredients: [],
  instructions: [],
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function cuisineBarClass(cuisine: string): string {
  const key = normalize(cuisine);

  if (key === "american") {
    return "bg-amber-400";
  }

  if (key === "mexican") {
    return "bg-red-500";
  }

  if (key === "italian") {
    return "bg-lime-500";
  }

  if (key === "chinese") {
    return "bg-red-700";
  }

  if (key === "japanese") {
    return "bg-indigo-600";
  }

  if (key === "thai") {
    return "bg-yellow-400";
  }

  if (key === "indian") {
    return "bg-orange-500";
  }

  if (key === "mediterranean") {
    return "bg-cyan-500";
  }

  if (key === "korean") {
    return "bg-rose-600";
  }

  return "bg-zinc-400";
}

function cuisineIcon(cuisine: string): string {
  const key = normalize(cuisine);

  if (key.includes("middle eastern")) return "🥘";
  if (key.includes("chinese") || key.includes("japanese") || key.includes("korean")) return "🥢";
  if (key.includes("mediterranean") || key.includes("greek")) return "🍋";
  if (key.includes("thai") || key.includes("mexican") || key.includes("indian")) return "🌶️";
  if (key.includes("italian")) return "🍅";
  return "🍽️";
}

function toDraft(recipe: Partial<Recipe>): RecipeFormDraft {
  return {
    ...EMPTY_DRAFT,
    name: recipe.name ?? "",
    description: recipe.description ?? "",
    cuisine: recipe.cuisine ?? "",
    proteinType: recipe.proteinType ?? "",
    prepTime: recipe.prepTime ?? 0,
    cookTime: recipe.cookTime ?? 0,
    servings: recipe.servings ?? 2,
    calories: recipe.calories ?? 0,
    protein: recipe.protein ?? 0,
    carbs: recipe.carbs ?? 0,
    fat: recipe.fat ?? 0,
    cookingMethod: recipe.cookingMethod ?? "",
    texture: recipe.texture ?? "",
    flavorProfile: recipe.flavorProfile ?? "",
    mealFormat: recipe.mealFormat ?? "",
    effortLevel: recipe.effortLevel ?? "",
    reheatQuality: recipe.reheatQuality ?? "good",
    ingredients: recipe.ingredients ?? [],
    instructions: recipe.instructions ?? [],
  };
}

function ingredientsToText(ingredients: Ingredient[]): string {
  return ingredients
    .map((ingredient) => {
      const quantity = Number.isFinite(ingredient.quantity)
        ? ingredient.quantity
        : 0;
      const unit = ingredient.unit?.trim() ?? "";
      const name = ingredient.name?.trim() ?? "";
      const base = unit ? `${quantity} ${unit} ${name}` : `${quantity} ${name}`;
      return `${base.trim()} | ${ingredient.category}`;
    })
    .join("\n");
}

function parseIngredientCategory(raw: string): Ingredient["category"] {
  const found = INGREDIENT_CATEGORIES.find(
    (category) => category.toLowerCase() === raw.trim().toLowerCase(),
  );
  return found ?? "Other";
}

function textToIngredients(value: string): Ingredient[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [left, right] = line.split("|");
      const category = parseIngredientCategory(right ?? "Other");
      const content = (left ?? "").trim();

      const fullMatch = content.match(/^(\d*\.?\d+)\s+(\S+)\s+(.+)$/);
      if (fullMatch) {
        return {
          quantity: Number.parseFloat(fullMatch[1]),
          unit: fullMatch[2],
          name: fullMatch[3].trim(),
          category,
        };
      }

      const qtyNameMatch = content.match(/^(\d*\.?\d+)\s+(.+)$/);
      if (qtyNameMatch) {
        return {
          quantity: Number.parseFloat(qtyNameMatch[1]),
          unit: "",
          name: qtyNameMatch[2].trim(),
          category,
        };
      }

      return {
        quantity: 1,
        unit: "",
        name: content,
        category,
      };
    });
}

function instructionsToText(instructions: string[]): string {
  return instructions.join("\n");
}

function textToInstructions(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function totalMinutes(recipe: Recipe): number {
  return Math.max(0, recipe.prepTime + recipe.cookTime);
}

export function RecipeLibraryClient({
  initialRecipes,
  initialCuisines,
}: {
  initialRecipes: Recipe[];
  initialCuisines: string[];
}) {
  const router = useRouter();

  const [recipes, setRecipes] = useState<Recipe[]>(initialRecipes);
  const [cuisines, setCuisines] = useState<string[]>(initialCuisines);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [parseText, setParseText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [draft, setDraft] = useState<RecipeFormDraft | null>(null);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();

    return recipes.filter((recipe) => {
      if (activeFilter === "favorites" && !recipe.isFavorite) {
        return false;
      }

      if (
        activeFilter !== "all" &&
        activeFilter !== "favorites" &&
        normalize(recipe.cuisine) !== normalize(activeFilter)
      ) {
        return false;
      }

      if (!q) {
        return true;
      }

      return (
        recipe.name.toLowerCase().includes(q) ||
        recipe.description.toLowerCase().includes(q) ||
        recipe.cuisine.toLowerCase().includes(q) ||
        recipe.proteinType.toLowerCase().includes(q)
      );
    });
  }, [activeFilter, recipes, search]);

  function closeModal() {
    setIsModalOpen(false);
    setParseText("");
    setParseError(null);
    setDraft(null);
    setIsParsing(false);
    setIsSaving(false);
  }

  async function handleParseRecipe() {
    if (!parseText.trim()) {
      setParseError("Paste recipe text before parsing.");
      return;
    }

    try {
      setIsParsing(true);
      setParseError(null);

      const response = await fetch("/api/parse-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: parseText }),
      });

      if (!response.ok) {
        throw new Error("Could not parse recipe");
      }

      const parsed = (await response.json()) as Partial<Recipe>;
      setDraft(toDraft(parsed));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not parse recipe";
      setParseError(message);
    } finally {
      setIsParsing(false);
    }
  }

  async function handleSaveRecipe() {
    if (!draft) {
      return;
    }

    if (!draft.name.trim()) {
      setParseError("Recipe name is required.");
      return;
    }

    try {
      setIsSaving(true);
      setParseError(null);

      const recipePayload: Partial<Recipe> = {
        name: draft.name.trim(),
        description: draft.description.trim(),
        cuisine: draft.cuisine.trim(),
        proteinType: draft.proteinType.trim(),
        prepTime: draft.prepTime,
        cookTime: draft.cookTime,
        servings: draft.servings,
        calories: draft.calories,
        protein: draft.protein,
        carbs: draft.carbs,
        fat: draft.fat,
        ingredients: draft.ingredients,
        instructions: draft.instructions,
        cookingMethod: draft.cookingMethod.trim(),
        texture: draft.texture.trim(),
        flavorProfile: draft.flavorProfile.trim(),
        mealFormat: draft.mealFormat.trim(),
        effortLevel: draft.effortLevel.trim(),
        reheatQuality: draft.reheatQuality.trim(),
        isUserUploaded: true,
        source: "user_uploaded",
      };

      const response = await fetch("/api/recipes/upsert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipe: recipePayload }),
      });

      if (!response.ok) {
        throw new Error("Failed to save recipe.");
      }

      const savedRecipe = (await response.json()) as Recipe;

      setRecipes((prev) => [savedRecipe, ...prev]);
      setCuisines((prev) => {
        const next = new Set(prev);
        if (savedRecipe.cuisine.trim()) {
          next.add(savedRecipe.cuisine.trim());
        }
        return Array.from(next).sort((a, b) => a.localeCompare(b));
      });

      closeModal();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save recipe.";
      setParseError(message);
    } finally {
      setIsSaving(false);
    }
  }

  const hasAnyRecipes = recipes.length > 0;

  return (
    <main className="page-shell min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ef] to-[#fff3de] px-4 py-5 sm:px-6">
      <div className="mx-auto w-full max-w-6xl space-y-4 pb-28">
        <header className="space-y-3">
          <h1 className="text-4xl">My Recipes</h1>

          <div className="flex items-center gap-2 rounded-2xl bg-card px-3 py-2 shadow-[var(--shadow-soft)] ring-1 ring-border/70 transition focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-300/50">
            <Search size={16} className="text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search recipes"
              className="w-full bg-transparent text-sm outline-none placeholder:text-stone-500"
            />
          </div>
        </header>

        <div className="-mx-1 overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2 px-1">
            <button
              type="button"
              onClick={() => setActiveFilter("all")}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                activeFilter === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              All
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("favorites")}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                activeFilter === "favorites"
                  ? "border-secondary bg-secondary text-secondary-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              Favorites
            </button>

            {cuisines.map((cuisine) => {
              const isActive = normalize(activeFilter) === normalize(cuisine);

              return (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => setActiveFilter(cuisine)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  {cuisine}
                </button>
              );
            })}
          </div>
        </div>

        {!hasAnyRecipes ? (
          <div className="rounded-3xl border border-dashed border-border bg-card px-5 py-12 text-center text-muted-foreground">
            Your recipe collection is empty. Generate your first meal plan to start building your library!
          </div>
        ) : filteredRecipes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card px-5 py-12 text-center text-muted-foreground">
            No recipes match your current search and filters.
          </div>
        ) : (
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            {filteredRecipes.map((recipe) => (
              <button
                key={recipe.id}
                type="button"
                onClick={() => router.push(`/recipes/${recipe.id}`)}
                className="overflow-hidden rounded-2xl border border-transparent bg-card text-left shadow-[var(--shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md"
              >
                <div className={`h-1 w-full ${cuisineBarClass(recipe.cuisine)}`} />
                <div className="space-y-2 p-3">
                  <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-card-foreground md:text-base">
                    {recipe.name}
                  </h2>
                  <p className="text-xs text-stone-500">
                    <span aria-hidden="true">{cuisineIcon(recipe.cuisine)}</span> {recipe.cuisine || "Other"} · {recipe.proteinType || "Mixed"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{totalMinutes(recipe)} min</span>
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{Math.round(recipe.calories)} cal</span>
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{Math.round(recipe.protein)}g protein</span>
                  </div>
                </div>
              </button>
            ))}
            <div className="col-span-2 rounded-2xl border border-dashed border-amber-200/80 bg-white/45 px-4 py-8 text-center text-sm italic text-stone-500 md:col-span-3">
              More recipes will appear as you generate new meal plans
            </div>
          </section>
        )}
      </div>

      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="group fixed bottom-24 right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105 hover:brightness-95 sm:right-6"
        aria-label="Upload recipe"
      >
        <Plus size={24} />
        <span className="pointer-events-none absolute bottom-full right-0 mb-2 rounded-lg bg-stone-900 px-2 py-1 text-xs text-white opacity-0 shadow transition group-hover:opacity-100">
          Add recipe
        </span>
      </button>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/45 px-4 py-6 sm:px-6">
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col rounded-3xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
              <h2 className="text-2xl">Paste Recipe Text</h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-border p-2 transition hover:bg-muted"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
              {parseError ? (
                <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
                  {parseError}
                </p>
              ) : null}

              {!draft ? (
                <>
                  <textarea
                    value={parseText}
                    onChange={(event) => setParseText(event.target.value)}
                    placeholder="Paste the full recipe text here..."
                    className="h-72 w-full resize-none rounded-2xl border border-border bg-background px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />

                  <button
                    type="button"
                    onClick={() => void handleParseRecipe()}
                    disabled={isParsing}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isParsing ? <Loader2 size={16} className="animate-spin" /> : null}
                    Parse Recipe
                  </button>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">Name</span>
                      <input
                        value={draft.name}
                        onChange={(event) =>
                          setDraft((prev) =>
                            prev ? { ...prev, name: event.target.value } : prev,
                          )
                        }
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>

                    <label className="space-y-1 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">Description</span>
                      <textarea
                        value={draft.description}
                        onChange={(event) =>
                          setDraft((prev) =>
                            prev ? { ...prev, description: event.target.value } : prev,
                          )
                        }
                        className="h-20 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>

                    {[
                      ["Cuisine", "cuisine"],
                      ["Protein Type", "proteinType"],
                      ["Cooking Method", "cookingMethod"],
                      ["Texture", "texture"],
                      ["Flavor Profile", "flavorProfile"],
                      ["Meal Format", "mealFormat"],
                      ["Effort Level", "effortLevel"],
                      ["Reheat Quality", "reheatQuality"],
                    ].map(([label, key]) => (
                      <label key={key} className="space-y-1 text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <input
                          value={String(draft[key as keyof RecipeFormDraft] ?? "")}
                          onChange={(event) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    [key]: event.target.value,
                                  }
                                : prev,
                            )
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                        />
                      </label>
                    ))}

                    {[
                      ["Prep Time", "prepTime"],
                      ["Cook Time", "cookTime"],
                      ["Servings", "servings"],
                      ["Calories", "calories"],
                      ["Protein", "protein"],
                      ["Carbs", "carbs"],
                      ["Fat", "fat"],
                    ].map(([label, key]) => (
                      <label key={key} className="space-y-1 text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <input
                          type="number"
                          value={Number(draft[key as keyof RecipeFormDraft] ?? 0)}
                          onChange={(event) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    [key]: Number.parseFloat(event.target.value) || 0,
                                  }
                                : prev,
                            )
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                        />
                      </label>
                    ))}

                    <label className="space-y-1 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">Ingredients (one per line: quantity unit name | category)</span>
                      <textarea
                        value={ingredientsToText(draft.ingredients)}
                        onChange={(event) =>
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  ingredients: textToIngredients(event.target.value),
                                }
                              : prev,
                          )
                        }
                        className="h-32 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>

                    <label className="space-y-1 text-sm sm:col-span-2">
                      <span className="text-muted-foreground">Instructions (one step per line)</span>
                      <textarea
                        value={instructionsToText(draft.instructions)}
                        onChange={(event) =>
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  instructions: textToInstructions(event.target.value),
                                }
                              : prev,
                          )
                        }
                        className="h-36 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-2xl border border-border px-4 py-2 text-sm font-medium transition hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveRecipe()}
                      disabled={isSaving}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {isSaving ? <Loader2 size={16} className="animate-spin" /> : null}
                      Save to Library
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
