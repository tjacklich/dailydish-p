"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { Recipe, UserPreferences } from "@/lib/types";

const ALLERGY_OPTIONS = [
  "Dairy",
  "Gluten",
  "Nuts",
  "Peanuts",
  "Shellfish",
  "Fish",
  "Eggs",
  "Soy",
] as const;

const CUISINE_OPTIONS = [
  "American",
  "Mexican",
  "Italian",
  "Chinese",
  "Japanese",
  "Thai",
  "Indian",
  "Mediterranean",
  "Korean",
  "Greek",
  "French",
  "Middle Eastern",
] as const;

const EQUIPMENT_OPTIONS = [
  "Air Fryer",
  "Slow Cooker",
  "Instant Pot",
  "Rice Cooker",
  "Grill",
  "Dutch Oven",
  "Cast Iron Skillet",
] as const;

const PANTRY_SUGGESTIONS = [
  "salt",
  "pepper",
  "olive oil",
  "butter",
  "garlic",
  "onions",
  "soy sauce",
  "rice",
  "pasta",
  "flour",
  "sugar",
  "chicken broth",
  "hot sauce",
] as const;

const DEFAULT_FORM: UserPreferences = {
  allergies: [],
  dislikes: [],
  preferredCuisines: [],
  kitchenEquipment: [],
  pantryStaples: [],
  chefInstructions: "",
  calorieTarget: 600,
  proteinTarget: 40,
  carbsTarget: 75,
  fatTarget: 20,
  batchSize: 3,
  servings: 2,
  noveltyMode: "balanced",
  onboardingComplete: false,
};

type TagInputProps = {
  label: string;
  placeholder: string;
  tags: string[];
  inputValue: string;
  onInputChange: (value: string) => void;
  onAddTag: (value: string) => void;
  onRemoveTag: (value: string) => void;
  suggestions?: string[];
  showSuggestions?: boolean;
  setShowSuggestions?: (show: boolean) => void;
};

function toTitleCase(value: string): string {
  return value
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function parseNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-4 rounded-xl bg-white p-5 shadow-[var(--shadow-soft)]">
      <h2 className="mb-4 border-l-[3px] border-amber-400 pl-3 font-sans text-base font-semibold tracking-tight">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function TagInput({
  label,
  placeholder,
  tags,
  inputValue,
  onInputChange,
  onAddTag,
  onRemoveTag,
  suggestions,
  showSuggestions,
  setShowSuggestions,
}: TagInputProps) {
  const filteredSuggestions = useMemo(() => {
    if (!suggestions) {
      return [];
    }

    const query = inputValue.trim().toLowerCase();

    return suggestions
      .filter((item) => !tags.some((tag) => tag.toLowerCase() === item.toLowerCase()))
      .filter((item) => (query ? item.toLowerCase().includes(query) : true));
  }, [inputValue, suggestions, tags]);

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-foreground">{label}</label>
      <div className="rounded-2xl border border-border bg-background p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="tag-appear inline-flex items-center gap-1 rounded-full bg-secondary/20 px-3 py-1 text-sm text-secondary-foreground"
            >
              {toTitleCase(tag)}
              <button
                type="button"
                onClick={() => onRemoveTag(tag)}
                className="rounded-full p-0.5 transition hover:bg-secondary/20"
                aria-label={`Remove ${tag}`}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>

        <div className="relative">
          <input
            type="text"
            value={inputValue}
            onFocus={() => setShowSuggestions?.(true)}
            onBlur={() => setTimeout(() => setShowSuggestions?.(false), 120)}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                onAddTag(inputValue);
              }
            }}
            placeholder={placeholder}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-primary/30 transition focus:ring-2"
          />

          {showSuggestions && filteredSuggestions.length > 0 ? (
            <div className="absolute z-20 mt-2 max-h-44 w-full overflow-auto rounded-xl border border-border bg-background p-2 shadow-lg">
              {filteredSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onAddTag(suggestion);
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm text-foreground transition hover:bg-muted"
                >
                  {toTitleCase(suggestion)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<UserPreferences>(DEFAULT_FORM);
  const [hiddenRecipes, setHiddenRecipes] = useState<Recipe[]>([]);

  const [dislikeInput, setDislikeInput] = useState("");
  const [pantryInput, setPantryInput] = useState("");
  const [showPantrySuggestions, setShowPantrySuggestions] = useState(false);

  const [savedToastVisible, setSavedToastVisible] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [unhidingId, setUnhidingId] = useState<string | null>(null);

  const initializedRef = useRef(false);
  const skipAutosaveRef = useRef(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [prefResponse, hiddenResponse] = await Promise.all([
          fetch("/api/preferences", { cache: "no-store" }),
          fetch("/api/recipes/hidden", { cache: "no-store" }),
        ]);

        if (!prefResponse.ok) {
          throw new Error("Could not load preferences");
        }

        const prefData = (await prefResponse.json()) as UserPreferences;
        const hiddenData = hiddenResponse.ok
          ? ((await hiddenResponse.json()) as Recipe[])
          : [];

        if (!active) {
          return;
        }

        setForm({ ...DEFAULT_FORM, ...prefData });
        setHiddenRecipes(hiddenData);
        initializedRef.current = true;
        skipAutosaveRef.current = true;
      } catch {
        if (active) {
          setSaveError("Could not load settings.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      active = false;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!initializedRef.current) {
      return;
    }

    if (skipAutosaveRef.current) {
      skipAutosaveRef.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSaveError(null);

        const response = await fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });

        if (!response.ok) {
          throw new Error("Failed to save settings");
        }

        setSavedToastVisible(true);
        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
        }

        toastTimerRef.current = setTimeout(() => {
          setSavedToastVisible(false);
        }, 2000);
      } catch {
        setSaveError("Could not auto-save changes.");
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [form]);

  function toggleArrayValue(
    key: "allergies" | "preferredCuisines" | "kitchenEquipment",
    value: string,
  ) {
    setForm((prev) => {
      const values = prev[key];
      const exists = values.includes(value);

      return {
        ...prev,
        [key]: exists ? values.filter((item) => item !== value) : [...values, value],
      };
    });
  }

  function addTag(
    key: "dislikes" | "pantryStaples",
    value: string,
    clearInput: () => void,
  ) {
    const cleaned = value.trim();

    if (!cleaned) {
      return;
    }

    setForm((prev) => {
      const current = prev[key];
      const exists = current.some((item) => item.toLowerCase() === cleaned.toLowerCase());

      if (exists) {
        return prev;
      }

      return {
        ...prev,
        [key]: [...current, cleaned],
      };
    });

    clearInput();
  }

  function removeTag(key: "dislikes" | "pantryStaples", value: string) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].filter((item) => item !== value),
    }));
  }

  async function handleUnhide(recipeId: string) {
    try {
      setUnhidingId(recipeId);

      const response = await fetch("/api/recipes/unhide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId }),
      });

      if (!response.ok) {
        throw new Error("Failed to unhide recipe");
      }

      setHiddenRecipes((prev) => prev.filter((recipe) => recipe.id !== recipeId));
    } catch {
      setSaveError("Could not unhide recipe.");
    } finally {
      setUnhidingId(null);
    }
  }

  async function handleResetAllData() {
    try {
      setResetting(true);
      setSaveError(null);

      const response = await fetch("/api/db/reset", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Failed to reset data");
      }

      router.push("/onboarding");
      router.refresh();
    } catch {
      setSaveError("Could not clear data. Please try again.");
      setResetting(false);
      setShowResetDialog(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <p className="text-sm text-muted-foreground">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="page-shell min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ec] to-[#fff3df] px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-28">
        <header className="space-y-1">
          <h1 className="text-4xl">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Everything here auto-saves 500ms after you change it.
          </p>
        </header>

        {saveError ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {saveError}
          </p>
        ) : null}

        <SectionCard title="Dietary Restrictions">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALLERGY_OPTIONS.map((allergy) => {
              const active = form.allergies.includes(allergy);

              return (
                <button
                  key={allergy}
                  type="button"
                  onClick={() => toggleArrayValue("allergies", allergy)}
                  className={`rounded-2xl border px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-stone-200 bg-white text-stone-600 hover:border-primary/40"
                  }`}
                >
                  {allergy}
                </button>
              );
            })}
          </div>

          <TagInput
            label="Dislikes"
            placeholder="Type ingredient and press Enter"
            tags={form.dislikes}
            inputValue={dislikeInput}
            onInputChange={setDislikeInput}
            onAddTag={(value) => addTag("dislikes", value, () => setDislikeInput(""))}
            onRemoveTag={(value) => removeTag("dislikes", value)}
          />
        </SectionCard>

        <SectionCard title="Cuisine Preferences">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CUISINE_OPTIONS.map((cuisine) => {
              const active = form.preferredCuisines.includes(cuisine);

              return (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => toggleArrayValue("preferredCuisines", cuisine)}
                  className={`rounded-2xl border px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-stone-200 bg-white text-stone-600 hover:border-secondary/40"
                  }`}
                >
                  {cuisine}
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Kitchen Setup">
          <div className="grid grid-cols-2 gap-3">
            {EQUIPMENT_OPTIONS.map((equipment) => {
              const active = form.kitchenEquipment.includes(equipment);

              return (
                <label
                  key={equipment}
                  className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
                    active
                      ? "border-amber-200 bg-amber-50"
                      : "border-border bg-background hover:border-primary/35"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleArrayValue("kitchenEquipment", equipment)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span>{equipment}</span>
                </label>
              );
            })}
          </div>

          <TagInput
            label="Pantry Staples"
            placeholder="Add staples or choose suggestions"
            tags={form.pantryStaples}
            inputValue={pantryInput}
            onInputChange={setPantryInput}
            onAddTag={(value) => addTag("pantryStaples", value, () => setPantryInput(""))}
            onRemoveTag={(value) => removeTag("pantryStaples", value)}
            suggestions={[...PANTRY_SUGGESTIONS]}
            showSuggestions={showPantrySuggestions}
            setShowSuggestions={setShowPantrySuggestions}
          />
        </SectionCard>

        <SectionCard title="Nutrition Targets">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Calories</span>
              <div className="relative">
                <input
                  type="number"
                  value={form.calorieTarget}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      calorieTarget: parseNumber(event.target.value, 600),
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-10 outline-none ring-primary/30 focus:ring-2"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">cal</span>
              </div>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium">Protein (g)</span>
              <div className="relative">
                <input
                  type="number"
                  value={form.proteinTarget}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      proteinTarget: parseNumber(event.target.value, 40),
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-8 outline-none ring-primary/30 focus:ring-2"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">g</span>
              </div>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium">Carbs (g)</span>
              <div className="relative">
                <input
                  type="number"
                  value={form.carbsTarget}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      carbsTarget: parseNumber(event.target.value, 75),
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-8 outline-none ring-primary/30 focus:ring-2"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">g</span>
              </div>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium">Fat (g)</span>
              <div className="relative">
                <input
                  type="number"
                  value={form.fatTarget}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      fatTarget: parseNumber(event.target.value, 20),
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 pr-8 outline-none ring-primary/30 focus:ring-2"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-500">g</span>
              </div>
            </label>
          </div>
        </SectionCard>

        <SectionCard title="Meal Prep">
          <div className="space-y-2">
            <p className="text-sm font-medium">Batch size</p>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, batchSize: 2 }))}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  form.batchSize === 2 ? "bg-amber-500 text-white shadow-sm" : "bg-stone-100 text-stone-600"
                }`}
              >
                2-day batches (~4 recipes/week)
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, batchSize: 3 }))}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  form.batchSize === 3 ? "bg-amber-500 text-white shadow-sm" : "bg-stone-100 text-stone-600"
                }`}
              >
                3-day batches (~3 recipes/week)
              </button>
            </div>
          </div>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Servings</span>
            <input
              type="number"
              value={form.servings}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  servings: parseNumber(event.target.value, 2),
                }))
              }
              className="min-h-11 w-full rounded-full border border-stone-300 bg-background px-4 py-2 outline-none ring-primary/30 focus:ring-2"
            />
          </label>

          <div className="space-y-2">
            <p className="text-sm font-medium">Variety</p>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "reliable" }))}
                className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                  form.noveltyMode === "reliable"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "bg-stone-100 text-stone-600"
                }`}
              >
                Reliable Favorites
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "balanced" }))}
                className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                  form.noveltyMode === "balanced"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "bg-stone-100 text-stone-600"
                }`}
              >
                Balanced
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "adventurous" }))}
                className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                  form.noveltyMode === "adventurous"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "bg-stone-100 text-stone-600"
                }`}
              >
                Try New Things
              </button>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Chef Instructions">
          <div className="relative">
            <textarea
              value={form.chefInstructions}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, chefInstructions: event.target.value }))
              }
              placeholder="Tell us about your cooking style (e.g., 'I love to cook and have a well-stocked kitchen' or 'Keep it simple, 30 minutes or less')"
              rows={5}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 pb-7 text-sm outline-none ring-primary/30 placeholder:text-stone-400 placeholder:italic focus:ring-2"
            />
            <span className="pointer-events-none absolute bottom-3 right-3 text-xs text-stone-500">
              {form.chefInstructions.length} chars
            </span>
          </div>
        </SectionCard>

        <SectionCard title="Hidden Recipes">
          {hiddenRecipes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hidden recipes.</p>
          ) : (
            <ul className="space-y-2">
              {hiddenRecipes.map((recipe) => (
                <li
                  key={recipe.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2"
                >
                  <span className="text-sm text-foreground">{recipe.name}</span>
                  <button
                    type="button"
                    onClick={() => void handleUnhide(recipe.id)}
                    disabled={unhidingId === recipe.id}
                    className="rounded-lg border border-border px-3 py-1 text-xs font-medium transition hover:bg-muted disabled:opacity-50"
                  >
                    {unhidingId === recipe.id ? "Unhiding..." : "Unhide"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <div className="rounded-3xl border border-red-200 bg-red-50/70 p-4">
          <h2 className="text-2xl text-red-800">Clear All Data</h2>
          <p className="mt-2 text-sm text-red-700">
            This will reset preferences, recipes, meal plans, feedback, and shopping checks.
          </p>
          <button
            type="button"
            onClick={() => setShowResetDialog(true)}
            className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Clear All Data
          </button>
        </div>
      </div>

      {savedToastVisible ? (
        <div className="fixed right-4 top-4 z-40 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 shadow transition-opacity">
          Saved ✓
        </div>
      ) : null}

      {showResetDialog ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-lg" role="dialog" aria-modal="true" aria-labelledby="reset-dialog-title">
            <h3 id="reset-dialog-title" className="text-2xl">Clear all data?</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              This cannot be undone. Your app will restart at onboarding.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetDialog(false)}
                disabled={resetting}
                className="rounded-xl border border-border px-3 py-2 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleResetAllData()}
                disabled={resetting}
                className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {resetting ? "Clearing..." : "Yes, clear everything"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
