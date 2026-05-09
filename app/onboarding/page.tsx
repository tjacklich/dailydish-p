"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ThumbsDown, ThumbsUp, X } from "lucide-react";
import type { DishClassification, FeedbackSignal, UserPreferences } from "@/lib/types";

const TOTAL_STEPS = 5;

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

const CUISINE_DISHES: Record<(typeof CUISINE_OPTIONS)[number], string[]> = {
  American: ["BBQ Ribs", "Mac and Cheese", "Chicken Pot Pie", "Grilled Burger"],
  Mexican: ["Tacos al Pastor", "Chicken Enchiladas", "Carnitas Bowl", "Pozole"],
  Italian: ["Spaghetti Carbonara", "Chicken Piccata", "Mushroom Risotto", "Lasagna"],
  Chinese: ["Kung Pao Chicken", "Beef and Broccoli", "Mapo Tofu", "Fried Rice"],
  Japanese: ["Chicken Teriyaki", "Tonkotsu Ramen", "Salmon Sushi Bowl", "Gyoza"],
  Thai: ["Pad Thai", "Green Curry", "Thai Basil Chicken", "Tom Kha Soup"],
  Indian: ["Butter Chicken", "Chana Masala", "Lamb Vindaloo", "Palak Paneer"],
  Mediterranean: ["Greek Chicken Bowl", "Shakshuka", "Falafel Wrap", "Lamb Kofta"],
  Korean: ["Bibimbap", "Korean BBQ Beef Bowl", "Japchae", "Kimchi Fried Rice"],
  Greek: ["Chicken Souvlaki", "Moussaka", "Spanakopita", "Lemon Herb Lamb"],
  French: ["Coq au Vin", "Beef Bourguignon", "Quiche Lorraine", "Ratatouille"],
  "Middle Eastern": [
    "Chicken Shawarma",
    "Lamb Kebabs",
    "Hummus Bowl",
    "Stuffed Peppers",
  ],
};

type DishReaction = "neutral" | "liked" | "disliked";
type DishMetadata = DishClassification & { mealFormat: string };
type CustomDish = {
  name: string;
  metadata: DishClassification;
};

const PRESET_DISH_METADATA: Record<string, DishMetadata> = {
  "BBQ Ribs": {
    cuisine: "American",
    proteinType: "pork",
    cookingMethod: "grilled",
    flavorProfile: "smoky",
    mealFormat: "stir-fry-plate",
  },
  "Mac and Cheese": {
    cuisine: "American",
    proteinType: "dairy",
    cookingMethod: "one-pot",
    flavorProfile: "savory",
    mealFormat: "pasta",
  },
  "Chicken Pot Pie": {
    cuisine: "American",
    proteinType: "chicken",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  "Grilled Burger": {
    cuisine: "American",
    proteinType: "beef",
    cookingMethod: "grilled",
    flavorProfile: "savory",
    mealFormat: "sandwich",
  },
  "Tacos al Pastor": {
    cuisine: "Mexican",
    proteinType: "pork",
    cookingMethod: "skillet",
    flavorProfile: "spicy",
    mealFormat: "taco",
  },
  "Chicken Enchiladas": {
    cuisine: "Mexican",
    proteinType: "chicken",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  "Carnitas Bowl": {
    cuisine: "Mexican",
    proteinType: "pork",
    cookingMethod: "braised",
    flavorProfile: "savory",
    mealFormat: "bowl",
  },
  Pozole: {
    cuisine: "Mexican",
    proteinType: "pork",
    cookingMethod: "one-pot",
    flavorProfile: "spicy",
    mealFormat: "stew",
  },
  "Spaghetti Carbonara": {
    cuisine: "Italian",
    proteinType: "pork",
    cookingMethod: "skillet",
    flavorProfile: "savory",
    mealFormat: "pasta",
  },
  "Chicken Piccata": {
    cuisine: "Italian",
    proteinType: "chicken",
    cookingMethod: "skillet",
    flavorProfile: "tangy",
    mealFormat: "stir-fry-plate",
  },
  "Mushroom Risotto": {
    cuisine: "Italian",
    proteinType: "vegetarian",
    cookingMethod: "one-pot",
    flavorProfile: "savory",
    mealFormat: "bowl",
  },
  Lasagna: {
    cuisine: "Italian",
    proteinType: "beef",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  "Kung Pao Chicken": {
    cuisine: "Chinese",
    proteinType: "chicken",
    cookingMethod: "stir-fry",
    flavorProfile: "spicy",
    mealFormat: "stir-fry-plate",
  },
  "Beef and Broccoli": {
    cuisine: "Chinese",
    proteinType: "beef",
    cookingMethod: "stir-fry",
    flavorProfile: "savory",
    mealFormat: "stir-fry-plate",
  },
  "Mapo Tofu": {
    cuisine: "Chinese",
    proteinType: "tofu",
    cookingMethod: "one-pot",
    flavorProfile: "spicy",
    mealFormat: "bowl",
  },
  "Fried Rice": {
    cuisine: "Chinese",
    proteinType: "mixed",
    cookingMethod: "stir-fry",
    flavorProfile: "savory",
    mealFormat: "bowl",
  },
  "Chicken Teriyaki": {
    cuisine: "Japanese",
    proteinType: "chicken",
    cookingMethod: "skillet",
    flavorProfile: "sweet-savory",
    mealFormat: "bowl",
  },
  "Tonkotsu Ramen": {
    cuisine: "Japanese",
    proteinType: "pork",
    cookingMethod: "one-pot",
    flavorProfile: "umami",
    mealFormat: "stew",
  },
  "Salmon Sushi Bowl": {
    cuisine: "Japanese",
    proteinType: "salmon",
    cookingMethod: "one-pot",
    flavorProfile: "mild",
    mealFormat: "bowl",
  },
  Gyoza: {
    cuisine: "Japanese",
    proteinType: "pork",
    cookingMethod: "skillet",
    flavorProfile: "savory",
    mealFormat: "stir-fry-plate",
  },
  "Pad Thai": {
    cuisine: "Thai",
    proteinType: "chicken",
    cookingMethod: "stir-fry",
    flavorProfile: "tangy",
    mealFormat: "pasta",
  },
  "Green Curry": {
    cuisine: "Thai",
    proteinType: "chicken",
    cookingMethod: "one-pot",
    flavorProfile: "spicy",
    mealFormat: "curry",
  },
  "Thai Basil Chicken": {
    cuisine: "Thai",
    proteinType: "chicken",
    cookingMethod: "stir-fry",
    flavorProfile: "savory",
    mealFormat: "stir-fry-plate",
  },
  "Tom Kha Soup": {
    cuisine: "Thai",
    proteinType: "chicken",
    cookingMethod: "one-pot",
    flavorProfile: "tangy",
    mealFormat: "stew",
  },
  "Butter Chicken": {
    cuisine: "Indian",
    proteinType: "chicken",
    cookingMethod: "one-pot",
    flavorProfile: "savory",
    mealFormat: "curry",
  },
  "Chana Masala": {
    cuisine: "Indian",
    proteinType: "chickpeas",
    cookingMethod: "one-pot",
    flavorProfile: "spicy",
    mealFormat: "curry",
  },
  "Lamb Vindaloo": {
    cuisine: "Indian",
    proteinType: "lamb",
    cookingMethod: "one-pot",
    flavorProfile: "spicy",
    mealFormat: "curry",
  },
  "Palak Paneer": {
    cuisine: "Indian",
    proteinType: "paneer",
    cookingMethod: "one-pot",
    flavorProfile: "savory",
    mealFormat: "curry",
  },
  "Greek Chicken Bowl": {
    cuisine: "Mediterranean",
    proteinType: "chicken",
    cookingMethod: "grilled",
    flavorProfile: "herb-forward",
    mealFormat: "bowl",
  },
  Shakshuka: {
    cuisine: "Mediterranean",
    proteinType: "eggs",
    cookingMethod: "skillet",
    flavorProfile: "savory",
    mealFormat: "stew",
  },
  "Falafel Wrap": {
    cuisine: "Mediterranean",
    proteinType: "chickpeas",
    cookingMethod: "baked",
    flavorProfile: "herb-forward",
    mealFormat: "sandwich",
  },
  "Lamb Kofta": {
    cuisine: "Mediterranean",
    proteinType: "lamb",
    cookingMethod: "grilled",
    flavorProfile: "savory",
    mealFormat: "stir-fry-plate",
  },
  Bibimbap: {
    cuisine: "Korean",
    proteinType: "beef",
    cookingMethod: "skillet",
    flavorProfile: "umami",
    mealFormat: "bowl",
  },
  "Korean BBQ Beef Bowl": {
    cuisine: "Korean",
    proteinType: "beef",
    cookingMethod: "grilled",
    flavorProfile: "sweet-savory",
    mealFormat: "bowl",
  },
  Japchae: {
    cuisine: "Korean",
    proteinType: "beef",
    cookingMethod: "stir-fry",
    flavorProfile: "sweet-savory",
    mealFormat: "pasta",
  },
  "Kimchi Fried Rice": {
    cuisine: "Korean",
    proteinType: "pork",
    cookingMethod: "stir-fry",
    flavorProfile: "spicy",
    mealFormat: "bowl",
  },
  "Chicken Souvlaki": {
    cuisine: "Greek",
    proteinType: "chicken",
    cookingMethod: "grilled",
    flavorProfile: "herb-forward",
    mealFormat: "stir-fry-plate",
  },
  Moussaka: {
    cuisine: "Greek",
    proteinType: "lamb",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  Spanakopita: {
    cuisine: "Greek",
    proteinType: "vegetarian",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  "Lemon Herb Lamb": {
    cuisine: "Greek",
    proteinType: "lamb",
    cookingMethod: "roasted",
    flavorProfile: "herb-forward",
    mealFormat: "stir-fry-plate",
  },
  "Coq au Vin": {
    cuisine: "French",
    proteinType: "chicken",
    cookingMethod: "braised",
    flavorProfile: "savory",
    mealFormat: "stew",
  },
  "Beef Bourguignon": {
    cuisine: "French",
    proteinType: "beef",
    cookingMethod: "braised",
    flavorProfile: "savory",
    mealFormat: "stew",
  },
  "Quiche Lorraine": {
    cuisine: "French",
    proteinType: "eggs",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
  Ratatouille: {
    cuisine: "French",
    proteinType: "vegetarian",
    cookingMethod: "roasted",
    flavorProfile: "herb-forward",
    mealFormat: "stew",
  },
  "Chicken Shawarma": {
    cuisine: "Middle Eastern",
    proteinType: "chicken",
    cookingMethod: "roasted",
    flavorProfile: "savory",
    mealFormat: "bowl",
  },
  "Lamb Kebabs": {
    cuisine: "Middle Eastern",
    proteinType: "lamb",
    cookingMethod: "grilled",
    flavorProfile: "smoky",
    mealFormat: "stir-fry-plate",
  },
  "Hummus Bowl": {
    cuisine: "Middle Eastern",
    proteinType: "chickpeas",
    cookingMethod: "one-pot",
    flavorProfile: "savory",
    mealFormat: "bowl",
  },
  "Stuffed Peppers": {
    cuisine: "Middle Eastern",
    proteinType: "beef",
    cookingMethod: "baked",
    flavorProfile: "savory",
    mealFormat: "casserole",
  },
};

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

function toTitleCase(value: string): string {
  return value
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function normalizeDishName(value: string): string {
  return value.trim().toLowerCase();
}

function getDishChipClasses(state: DishReaction): string {
  if (state === "liked") {
    return "border-emerald-300 bg-emerald-100 text-emerald-800";
  }

  if (state === "disliked") {
    return "border-red-300 bg-red-100 text-red-800";
  }

  return "border-border bg-background text-foreground hover:border-primary/40";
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
}: {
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
}) {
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
      <div className="rounded-2xl border border-border bg-card p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-3 py-1 text-sm text-secondary-foreground"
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

export default function OnboardingPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState<UserPreferences>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dislikeInput, setDislikeInput] = useState("");
  const [pantryInput, setPantryInput] = useState("");
  const [showPantrySuggestions, setShowPantrySuggestions] = useState(false);

  const [dishReactions, setDishReactions] = useState<Record<string, DishReaction>>({});
  const [customDishInput, setCustomDishInput] = useState("");
  const [customDishes, setCustomDishes] = useState<CustomDish[]>([]);
  const [classifyingDish, setClassifyingDish] = useState(false);

  const presetDishes = useMemo(() => {
    const dishes = form.preferredCuisines.flatMap((cuisine) => {
      const options = CUISINE_DISHES[cuisine as (typeof CUISINE_OPTIONS)[number]];
      return options ? options.slice(0, 3) : [];
    });

    return Array.from(new Set(dishes));
  }, [form.preferredCuisines]);

  const customDishMap = useMemo(() => {
    return new Map(customDishes.map((dish) => [normalizeDishName(dish.name), dish.metadata]));
  }, [customDishes]);

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const response = await fetch("/api/preferences", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Failed to load preferences.");
        }

        const data = (await response.json()) as UserPreferences;

        if (!active) {
          return;
        }

        if (data.onboardingComplete) {
          router.replace("/plan");
          return;
        }

        setForm({ ...DEFAULT_FORM, ...data, onboardingComplete: false });
      } catch {
        if (active) {
          setError("Could not load saved preferences.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadPreferences();

    return () => {
      active = false;
    };
  }, [router]);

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

  function addTag(key: "dislikes" | "pantryStaples", value: string, clearInput: () => void) {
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

  function nextStep() {
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  }

  function prevStep() {
    setStep((prev) => Math.max(1, prev - 1));
  }

  function cycleDishReaction(dishName: string) {
    setDishReactions((prev) => {
      const current = prev[dishName] ?? "neutral";
      const next: DishReaction =
        current === "neutral" ? "liked" : current === "liked" ? "disliked" : "neutral";

      return {
        ...prev,
        [dishName]: next,
      };
    });
  }

  async function addCustomDish() {
    const dishName = customDishInput.trim();
    if (!dishName || classifyingDish) {
      return;
    }

    const existingCustom = customDishes.find(
      (dish) => normalizeDishName(dish.name) === normalizeDishName(dishName),
    );

    if (existingCustom) {
      setDishReactions((prev) => ({ ...prev, [existingCustom.name]: "liked" }));
      setCustomDishInput("");
      return;
    }

    try {
      setClassifyingDish(true);
      setError(null);

      const response = await fetch("/api/calibration/classify-dish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishName }),
      });

      if (!response.ok) {
        throw new Error("Failed to classify dish");
      }

      const metadata = (await response.json()) as DishClassification;

      setCustomDishes((prev) => [...prev, { name: dishName, metadata }]);
      setDishReactions((prev) => ({ ...prev, [dishName]: "liked" }));
      setCustomDishInput("");
    } catch {
      setError("We couldn't classify that dish right now. Please try again.");
    } finally {
      setClassifyingDish(false);
    }
  }

  async function saveCalibrationSignals() {
    const selected = Object.entries(dishReactions).filter(([, state]) => state !== "neutral");

    if (selected.length === 0) {
      return;
    }

    await Promise.all(
      selected.map(async ([dishName, state]) => {
        const presetMetadata = PRESET_DISH_METADATA[dishName];
        const customMetadata = customDishMap.get(normalizeDishName(dishName));
        const metadata = presetMetadata ?? customMetadata;

        const signal: FeedbackSignal["signal"] =
          state === "liked" ? "thumbs_up" : "thumbs_down";

        const response = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipeId: null,
            recipeName: dishName,
            cuisine: metadata?.cuisine ?? "",
            proteinType: metadata?.proteinType ?? "",
            signal,
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to save calibration signal for ${dishName}`);
        }
      }),
    );
  }

  async function savePreferencesAndRedirect() {
    const payload: UserPreferences = {
      ...form,
      calorieTarget: Number(form.calorieTarget) || 600,
      proteinTarget: Number(form.proteinTarget) || 40,
      servings: Number(form.servings) || 2,
      onboardingComplete: true,
    };

    const response = await fetch("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error("Failed to save preferences.");
    }

    router.push("/plan");
    router.refresh();
  }

  async function submit({ skipCalibration = false }: { skipCalibration?: boolean } = {}) {
    try {
      setSaving(true);
      setError(null);

      if (!skipCalibration) {
        await saveCalibrationSignals();
      }

      await savePreferencesAndRedirect();
    } catch {
      setError("We couldn't save your onboarding choices. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#fffaf0] to-[#fff4dd] px-6">
        <p className="text-sm text-muted-foreground">Loading your onboarding...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff8ec] to-[#fff3df] px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6 rounded-3xl border border-border bg-card/90 p-5 shadow-sm sm:p-7">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Step {step} of {TOTAL_STEPS}
          </p>

          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${TOTAL_STEPS}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: TOTAL_STEPS }, (_, index) => {
              const active = index < step;

              return (
                <div
                  key={index}
                  className={`h-2 rounded-full transition-colors ${
                    active ? "bg-primary" : "bg-muted"
                  }`}
                />
              );
            })}
          </div>
        </header>

        {error ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {error}
          </p>
        ) : null}

        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${(step - 1) * 100}%)` }}
          >
            <section className="w-full shrink-0 space-y-4 pr-2">
              <div className="space-y-1">
                <h1 className="text-3xl">Any Allergies or Dislikes?</h1>
                <p className="text-sm text-muted-foreground">
                  Optional, but helpful to keep your recipes safe and personalized.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {ALLERGY_OPTIONS.map((allergy) => {
                  const active = form.allergies.includes(allergy);

                  return (
                    <button
                      key={allergy}
                      type="button"
                      onClick={() => toggleArrayValue("allergies", allergy)}
                      className={`rounded-2xl border px-3 py-2 text-sm font-medium transition ${
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background text-foreground hover:border-primary/40"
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
            </section>

            <section className="w-full shrink-0 space-y-4 px-1">
              <div className="space-y-1">
                <h1 className="text-3xl">Favorite Cuisines</h1>
                <p className="text-sm text-muted-foreground">
                  Pick what you already enjoy. One or more is recommended.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {CUISINE_OPTIONS.map((cuisine) => {
                  const active = form.preferredCuisines.includes(cuisine);

                  return (
                    <button
                      key={cuisine}
                      type="button"
                      onClick={() => toggleArrayValue("preferredCuisines", cuisine)}
                      className={`rounded-2xl border px-3 py-2 text-sm font-medium transition ${
                        active
                          ? "border-secondary bg-secondary/20 text-secondary-foreground"
                          : "border-border bg-background text-foreground hover:border-secondary/40"
                      }`}
                    >
                      {cuisine}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="w-full shrink-0 space-y-4 pl-2">
              <div className="space-y-1">
                <h1 className="text-3xl">Your Kitchen</h1>
                <p className="text-sm text-muted-foreground">
                  We will only recommend methods that fit your tools and staples.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {EQUIPMENT_OPTIONS.map((equipment) => {
                  const active = form.kitchenEquipment.includes(equipment);

                  return (
                    <label
                      key={equipment}
                      className={`flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
                        active
                          ? "border-primary bg-primary/10"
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
            </section>

            <section className="w-full shrink-0 space-y-4 pl-3">
              <div className="space-y-1">
                <h1 className="text-3xl">Nutrition & Preferences</h1>
                <p className="text-sm text-muted-foreground">
                  Set your meal targets and how much novelty you want.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Calories / meal</span>
                  <input
                    type="number"
                    value={form.calorieTarget}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        calorieTarget: Number(event.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none ring-primary/30 focus:ring-2"
                  />
                </label>

                <label className="space-y-1 text-sm">
                  <span className="font-medium">Protein / meal (g)</span>
                  <input
                    type="number"
                    value={form.proteinTarget}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        proteinTarget: Number(event.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none ring-primary/30 focus:ring-2"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Batch size</p>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, batchSize: 2 }))}
                    className={`rounded-xl px-3 py-2 text-xs font-medium transition sm:text-sm ${
                      form.batchSize === 2 ? "bg-primary text-primary-foreground" : "text-foreground"
                    }`}
                  >
                    2-day batches (~4 recipes/week)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, batchSize: 3 }))}
                    className={`rounded-xl px-3 py-2 text-xs font-medium transition sm:text-sm ${
                      form.batchSize === 3 ? "bg-primary text-primary-foreground" : "text-foreground"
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
                    setForm((prev) => ({ ...prev, servings: Number(event.target.value) }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none ring-primary/30 focus:ring-2"
                />
              </label>

              <div className="space-y-2">
                <p className="text-sm font-medium">Variety</p>
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "reliable" }))}
                    className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                      form.noveltyMode === "reliable"
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground"
                    }`}
                  >
                    Reliable Favorites
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "balanced" }))}
                    className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                      form.noveltyMode === "balanced"
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground"
                    }`}
                  >
                    Balanced
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, noveltyMode: "adventurous" }))}
                    className={`rounded-xl px-2 py-2 text-xs font-medium transition ${
                      form.noveltyMode === "adventurous"
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground"
                    }`}
                  >
                    Try New Things
                  </button>
                </div>
              </div>

              <label className="space-y-1 text-sm">
                <span className="font-medium">Chef Instructions</span>
                <textarea
                  value={form.chefInstructions}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, chefInstructions: event.target.value }))
                  }
                  placeholder="Tell us about your cooking style (e.g., 'I love to cook and have a well-stocked kitchen' or 'Keep it simple, 30 minutes or less')"
                  rows={4}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none ring-primary/30 focus:ring-2"
                />
              </label>
            </section>

            <section className="w-full shrink-0 space-y-4 pl-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Quick Taste Check
                </p>
                <h1 className="text-3xl">Tell us what you love (and hate)</h1>
                <p className="text-sm text-muted-foreground">
                  We&apos;ll use this to personalize your first recommendations. Skip anything you&apos;re
                  unsure about.
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Dish chips</h2>
                {presetDishes.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
                    Pick one or more cuisines in Step 2 to unlock quick taste chips.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {presetDishes.map((dishName) => {
                      const state = dishReactions[dishName] ?? "neutral";

                      return (
                        <button
                          key={dishName}
                          type="button"
                          onClick={() => cycleDishReaction(dishName)}
                          className={`flex min-h-12 items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-medium transition ${getDishChipClasses(
                            state,
                          )}`}
                        >
                          {state === "liked" ? <ThumbsUp size={13} /> : null}
                          {state === "disliked" ? <ThumbsDown size={13} /> : null}
                          <span className="line-clamp-2">{dishName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Add your own dish</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customDishInput}
                    onChange={(event) => setCustomDishInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void addCustomDish();
                      }
                    }}
                    placeholder="Type a dish you love or hate (e.g., Mole Verde with Chicken Thighs)"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-primary/30 focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => void addCustomDish()}
                    disabled={classifyingDish || !customDishInput.trim()}
                    className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
                {classifyingDish ? (
                  <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 size={14} className="animate-spin" />
                    Classifying dish...
                  </div>
                ) : null}
              </div>

              {customDishes.length > 0 ? (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-foreground">Your additions</h2>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {customDishes.map((dish) => {
                      const state = dishReactions[dish.name] ?? "liked";

                      return (
                        <button
                          key={dish.name}
                          type="button"
                          onClick={() => cycleDishReaction(dish.name)}
                          className={`flex min-h-12 items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-medium transition ${getDishChipClasses(
                            state,
                          )}`}
                        >
                          {state === "liked" ? <ThumbsUp size={13} /> : null}
                          {state === "disliked" ? <ThumbsDown size={13} /> : null}
                          <span className="line-clamp-2">{dish.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>
          </div>
        </div>

        <footer className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={prevStep}
              disabled={step === 1 || saving}
              className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
            >
              Back
            </button>

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={nextStep}
                disabled={saving}
                className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-50"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void submit()}
                disabled={saving}
                className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Get Started"}
              </button>
            )}
          </div>

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              onClick={nextStep}
              disabled={saving}
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void submit({ skipCalibration: true })}
              disabled={saving}
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
            >
              Skip for now
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
