"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getBatchSlots } from "@/lib/batch-utils";
import { getCurrentSundayIso, isSundayIsoDate } from "@/lib/week-utils";
import type { PreferenceScores, Recipe, RecipePreview, UserPreferences } from "@/lib/types";

type BatchSlot = ReturnType<typeof getBatchSlots>[number];

type LibraryOption = Recipe & { optionSource: "library"; libraryScore: number };
type AiOption = RecipePreview & { optionSource: "ai" };
type RecipeOption = LibraryOption | AiOption;

type PickedSlot = {
  slot: BatchSlot;
  recipe: RecipeOption;
};

type VarietyConstraints = {
  cuisines: string[];
  proteins: string[];
  cookingMethods: string[];
  mealFormats: string[];
};

type ScoredLibraryResponse = {
  recipes: Array<Recipe & { libraryScore: number }>;
  libraryCount: number;
};

type LearningResponse = {
  preferenceScores: PreferenceScores;
  learnedPreferences: string;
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

const LOADING_MESSAGES = [
  "Browsing the cookbook...",
  "Checking the pantry...",
  "Taste-testing...",
] as const;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter((value) => value.trim().length > 0)));
}

function getCuisineGradient(cuisine: string): string {
  const normalized = normalize(cuisine);

  if (normalized in CUISINE_GRADIENTS) {
    return CUISINE_GRADIENTS[normalized];
  }

  return CUISINE_GRADIENTS.other;
}

function randomLoadingMessage(): string {
  return LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)];
}

function formatSlotLabel(label: string): string {
  return label.replace(/\s*–\s*/g, "–");
}

function isLibraryOption(option: RecipeOption): option is LibraryOption {
  return option.optionSource === "library";
}

function normalizeRecipeNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildAiPreviewGroups(
  previews: RecipePreview[],
  totalSlots: number,
  optionsPerSlot = 3,
): Record<number, AiOption[]> {
  if (totalSlots <= 0 || optionsPerSlot <= 0) {
    return {};
  }

  const dedupedPreviews: RecipePreview[] = [];
  const seenNames = new Set<string>();

  for (const preview of previews) {
    const normalizedName = normalizeRecipeNameForMatch(preview.name);
    if (!normalizedName || seenNames.has(normalizedName)) {
      continue;
    }
    seenNames.add(normalizedName);
    dedupedPreviews.push(preview);
  }

  const remaining = [...dedupedPreviews];
  const groups: Record<number, AiOption[]> = {};

  for (let slotIndex = 0; slotIndex < totalSlots; slotIndex += 1) {
    const usedCuisines = new Set<string>();
    const usedProteins = new Set<string>();
    const group: AiOption[] = [];

    while (group.length < optionsPerSlot && remaining.length > 0) {
      const uniqueCandidateIndex = remaining.findIndex((preview) => {
        const cuisine = normalize(preview.cuisine);
        const protein = normalize(preview.proteinType);

        const cuisineOk = !cuisine || !usedCuisines.has(cuisine);
        const proteinOk = !protein || !usedProteins.has(protein);

        return cuisineOk && proteinOk;
      });

      if (uniqueCandidateIndex < 0) {
        break;
      }

      const [chosen] = remaining.splice(uniqueCandidateIndex, 1);
      group.push({ ...chosen, optionSource: "ai" });

      const cuisine = normalize(chosen.cuisine);
      const protein = normalize(chosen.proteinType);
      if (cuisine) {
        usedCuisines.add(cuisine);
      }
      if (protein) {
        usedProteins.add(protein);
      }
    }

    while (group.length < optionsPerSlot && remaining.length > 0) {
      const chosen = remaining.shift();
      if (!chosen) {
        break;
      }
      group.push({ ...chosen, optionSource: "ai" });
    }

    groups[slotIndex] = group;
  }

  return groups;
}

function GenerateMealsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [preferenceScores, setPreferenceScores] =
    useState<PreferenceScores>(EMPTY_PREFERENCE_SCORES);
  const [learnedPreferences, setLearnedPreferences] = useState("");
  const [batchSlots, setBatchSlots] = useState<BatchSlot[]>([]);

  const [currentSlotIndex, setCurrentSlotIndex] = useState(0);
  const [slotOptions, setSlotOptions] = useState<Record<number, RecipeOption[]>>({});
  const [picks, setPicks] = useState<Array<PickedSlot | null>>([]);
  const [excludedNames, setExcludedNames] = useState<string[]>([]);

  const [disableLibrary, setDisableLibrary] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingCurrentSlot, setLoadingCurrentSlot] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string>(
    LOADING_MESSAGES[0],
  );
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slotGenerationErrors, setSlotGenerationErrors] = useState<Record<number, string>>(
    {},
  );
  const [slotGenerationLoading, setSlotGenerationLoading] = useState<Record<number, boolean>>(
    {},
  );
  const [resolvedAiRecipesBySlot, setResolvedAiRecipesBySlot] = useState<Record<number, Recipe>>(
    {},
  );

  const slotGenerationPromises = useRef(new Map<number, Promise<RecipeOption[]>>());
  const prefetchedAiGroupsRef = useRef<Record<number, AiOption[]>>({});
  const picksRef = useRef<Array<PickedSlot | null>>([]);
  const excludedNamesRef = useRef<string[]>([]);
  const isLoadingSlotRef = useRef(false);

  const totalSlots = batchSlots.length;
  const currentSlot = batchSlots[currentSlotIndex];
  const currentOptions = slotOptions[currentSlotIndex] ?? [];
  const requestedWeek = searchParams.get("week");
  const targetWeekStart = useMemo(() => {
    if (requestedWeek && isSundayIsoDate(requestedWeek)) {
      return requestedWeek;
    }

    return getCurrentSundayIso();
  }, [requestedWeek]);

  const pickedPills = useMemo(
    () =>
      picks
        .map((pick, index) => ({ pick, index }))
        .filter((item): item is { pick: PickedSlot; index: number } => Boolean(item.pick)),
    [picks],
  );

  function getWorkingPicks(picksSnapshot?: Array<PickedSlot | null>) {
    return picksSnapshot ?? picksRef.current;
  }

  function getWorkingExcluded(excludedSnapshot?: string[]) {
    return excludedSnapshot ?? excludedNamesRef.current;
  }

  function getAlreadyPickedTraits(
    skipIndex?: number,
    picksSnapshot?: Array<PickedSlot | null>,
  ): Array<{
    cuisine: string;
    proteinType: string;
    cookingMethod: string;
  }> {
    return getWorkingPicks(picksSnapshot)
      .map((pick, index) => ({ pick, index }))
      .filter(
        (item): item is { pick: PickedSlot; index: number } =>
          Boolean(item.pick) && item.index !== skipIndex,
      )
      .map(({ pick }) => ({
        cuisine: pick.recipe.cuisine,
        proteinType: pick.recipe.proteinType,
        cookingMethod: pick.recipe.cookingMethod,
      }));
  }

  function getVarietyConstraints(
    skipIndex?: number,
    picksSnapshot?: Array<PickedSlot | null>,
  ): VarietyConstraints {
    const workingPicks = getWorkingPicks(picksSnapshot);
    const traits = getAlreadyPickedTraits(skipIndex, workingPicks);

    return {
      cuisines: unique(traits.map((item) => item.cuisine)),
      proteins: unique(traits.map((item) => item.proteinType)),
      cookingMethods: unique(traits.map((item) => item.cookingMethod)),
      mealFormats: unique(
        workingPicks
          .map((pick, index) => ({ pick, index }))
          .filter(
            (item): item is { pick: PickedSlot; index: number } =>
              Boolean(item.pick) && item.index !== skipIndex,
          )
          .map((item) => item.pick.recipe.mealFormat),
      ),
    };
  }

  function getAlreadySelectedNames(
    skipIndex?: number,
    picksSnapshot?: Array<PickedSlot | null>,
  ): string[] {
    return unique(
      getWorkingPicks(picksSnapshot)
        .map((pick, index) => ({ pick, index }))
        .filter(
          (item): item is { pick: PickedSlot; index: number } =>
            Boolean(item.pick) && item.index !== skipIndex,
        )
        .map((item) => item.pick.recipe.name),
    );
  }

  async function requestFullRecipeForSlot(
    slotIndex: number,
    preview: RecipePreview,
    generationBasePayload: {
      mode: "full";
      preferences: UserPreferences;
      learnedPreferences: string;
      alreadySelected: string[];
      excluded: string[];
      varietyConstraints: VarietyConstraints;
    },
  ): Promise<Recipe> {
    const requestSingle = async (): Promise<Recipe> => {
      const response = await fetch("/api/generate-recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...generationBasePayload,
          count: 1,
          previewRecipes: [preview],
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `Full generation failed for "${preview.name}" (${response.status} ${response.statusText}): ${errorBody}`,
        );
      }

      const recipes = (await response.json()) as Recipe[];
      const singleRecipe = recipes[0];

      if (!singleRecipe) {
        throw new Error(`No full recipe returned for "${preview.name}".`);
      }

      return singleRecipe;
    };

    try {
      return await requestSingle();
    } catch (firstError) {
      console.warn(
        "[plan/generate] Single full generation first attempt failed, retrying",
        {
          slotIndex,
          previewName: preview.name,
          message: firstError instanceof Error ? firstError.message : String(firstError),
        },
      );
      return requestSingle();
    }
  }

  async function prefetchInitialAiOptions(
    loadedPreferences: UserPreferences,
    loadedLearnedPreferences: string,
    slotCount: number,
  ): Promise<void> {
    const previewCount = Math.max(0, slotCount * 3);
    if (previewCount <= 0) {
      prefetchedAiGroupsRef.current = {};
      return;
    }

    const basePayload = {
      mode: "preview" as const,
      preferences: loadedPreferences,
      learnedPreferences: loadedLearnedPreferences,
      alreadySelected: [] as string[],
      excluded: [] as string[],
      varietyConstraints: {
        cuisines: [] as string[],
        proteins: [] as string[],
        cookingMethods: [] as string[],
        mealFormats: [] as string[],
      },
    };

    const response = await fetch("/api/generate-recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...basePayload,
        count: previewCount,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("[plan/generate] Initial preview pool failed", {
        status: response.status,
        statusText: response.statusText,
        errorBody,
      });
      throw new Error("Failed to prefetch initial recipe options.");
    }

    let previews = (await response.json()) as RecipePreview[];

    if (previews.length < previewCount) {
      const missing = previewCount - previews.length;
      console.warn("[plan/generate] Initial preview pool incomplete, topping up", {
        requested: previewCount,
        received: previews.length,
        missing,
      });

      const topUpResponse = await fetch("/api/generate-recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          count: missing,
          excluded: unique(previews.map((item) => item.name)),
        }),
      });

      if (topUpResponse.ok) {
        const topUp = (await topUpResponse.json()) as RecipePreview[];
        previews = [...previews, ...topUp];
      }
    }

    const grouped = buildAiPreviewGroups(previews, slotCount, 3);
    prefetchedAiGroupsRef.current = grouped;
  }

  async function fetchAiPreviewOptions(
    count: number,
    opts?: {
      slotIndex?: number;
      picksSnapshot?: Array<PickedSlot | null>;
      excludedSnapshot?: string[];
      additionalExcluded?: string[];
      logReason?: string;
      allowPrefetched?: boolean;
    },
  ): Promise<AiOption[]> {
    if (!preferences || count <= 0) {
      return [];
    }

    const slotIndex = opts?.slotIndex;
    const picksSnapshot = opts?.picksSnapshot;
    const additionalExcluded = opts?.additionalExcluded ?? [];
    const allowPrefetched = opts?.allowPrefetched ?? true;
    const excluded = unique([
      ...getWorkingExcluded(opts?.excludedSnapshot),
      ...additionalExcluded,
    ]);
    const alreadySelected = getAlreadySelectedNames(slotIndex, picksSnapshot);
    const varietyConstraints = getVarietyConstraints(slotIndex, picksSnapshot);
    const excludedByName = new Set(
      [...excluded, ...alreadySelected].map((name) => normalizeRecipeNameForMatch(name)),
    );

    const prefetchedForSlot =
      allowPrefetched && typeof slotIndex === "number"
        ? prefetchedAiGroupsRef.current[slotIndex] ?? []
        : [];

    const prefetchedOptions = prefetchedForSlot
      .filter(
        (recipe) =>
          !excludedByName.has(normalizeRecipeNameForMatch(recipe.name)),
      )
      .slice(0, count);

    if (prefetchedOptions.length >= count) {
      return prefetchedOptions;
    }

    const remainingCount = count - prefetchedOptions.length;
    const requestExcluded = unique([
      ...excluded,
      ...prefetchedOptions.map((item) => item.name),
    ]);

    const body = {
      count: remainingCount,
      mode: "preview" as const,
      preferences,
      learnedPreferences,
      alreadySelected,
      excluded: requestExcluded,
      varietyConstraints,
    };

    const response = await fetch("/api/generate-recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("[plan/generate] AI options request failed", {
        slotIndex,
        status: response.status,
        statusText: response.statusText,
        errorBody,
      });
      throw new Error("Failed to generate recipe options.");
    }

    const generated = (await response.json()) as RecipePreview[];

    const generatedOptions = generated.map((recipe) => ({
      ...recipe,
      optionSource: "ai" as const,
    }));

    return [...prefetchedOptions, ...generatedOptions].slice(0, count);
  }

  async function fetchLibraryOptions(
    opts?: {
      slotIndex?: number;
      picksSnapshot?: Array<PickedSlot | null>;
      logReason?: string;
    },
  ): Promise<LibraryOption[]> {
    if (!preferences || disableLibrary) {
      return [];
    }

    const alreadyPicked = getAlreadyPickedTraits(opts?.slotIndex, opts?.picksSnapshot);

    const response = await fetch("/api/recipes/scored", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        alreadyPicked,
        preferenceScores,
        noveltyMode: preferences.noveltyMode,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.warn("[plan/generate] Library scoring failed; continuing with AI options", {
        slotIndex: opts?.slotIndex,
        status: response.status,
        statusText: response.statusText,
        errorBody,
      });
      setDisableLibrary(true);
      return [];
    }

    const payload = (await response.json()) as ScoredLibraryResponse;

    if (payload.libraryCount === 0) {
      setDisableLibrary(true);
      return [];
    }

    return payload.recipes.map((recipe) => ({
      ...recipe,
      optionSource: "library" as const,
    }));
  }

  async function generateOptionsForSlot(
    slotIndex: number,
    opts?: {
      forceAi?: boolean;
      extraExcluded?: string[];
      picksSnapshot?: Array<PickedSlot | null>;
      excludedSnapshot?: string[];
      logReason?: string;
      allowPrefetchedAi?: boolean;
    },
  ): Promise<RecipeOption[]> {
    const extraExcluded = opts?.extraExcluded ?? [];
    const forceAi = opts?.forceAi ?? false;
    const allowPrefetchedAi = opts?.allowPrefetchedAi ?? true;

    const libraryOptions = forceAi
      ? []
      : await fetchLibraryOptions({
          slotIndex,
          picksSnapshot: opts?.picksSnapshot,
          logReason: opts?.logReason,
        });
    const aiNeeded = Math.max(0, 3 - libraryOptions.length);

    let aiOptions = await fetchAiPreviewOptions(aiNeeded, {
      slotIndex,
      picksSnapshot: opts?.picksSnapshot,
      excludedSnapshot: opts?.excludedSnapshot,
      additionalExcluded: extraExcluded,
      logReason: opts?.logReason,
      allowPrefetched: allowPrefetchedAi,
    });

    if (aiOptions.length < aiNeeded) {
      const topUp = await fetchAiPreviewOptions(
        aiNeeded - aiOptions.length,
        {
          slotIndex,
          picksSnapshot: opts?.picksSnapshot,
          excludedSnapshot: opts?.excludedSnapshot,
          additionalExcluded: unique([...extraExcluded, ...aiOptions.map((item) => item.name)]),
          logReason: `${opts?.logReason ?? "unknown"}-topup`,
          allowPrefetched: false,
        },
      );
      aiOptions = [...aiOptions, ...topUp];
    }

    const result = [...libraryOptions, ...aiOptions].slice(0, 3);

    return result;
  }

  async function loadSlotOptions(
    slotIndex: number,
    opts?: {
      forceRefresh?: boolean;
      forceAi?: boolean;
      extraExcluded?: string[];
      picksSnapshot?: Array<PickedSlot | null>;
      excludedSnapshot?: string[];
      logReason?: string;
      allowPrefetchedAi?: boolean;
    },
  ) {
    const forceRefresh = opts?.forceRefresh ?? false;

    if (!forceRefresh && slotOptions[slotIndex]?.length) {
      return;
    }

    if (isLoadingSlotRef.current) {
      return;
    }

    isLoadingSlotRef.current = true;
    setLoadingCurrentSlot(true);
    setLoadingMessage(randomLoadingMessage());
    setError(null);

    try {
      const existingPromise = slotGenerationPromises.current.get(slotIndex);
      const promise =
        !forceRefresh && existingPromise
          ? existingPromise
          : generateOptionsForSlot(slotIndex, {
              forceAi: opts?.forceAi,
              extraExcluded: opts?.extraExcluded,
              picksSnapshot: opts?.picksSnapshot,
              excludedSnapshot: opts?.excludedSnapshot,
              logReason: opts?.logReason,
              allowPrefetchedAi: opts?.allowPrefetchedAi,
            });

      slotGenerationPromises.current.set(slotIndex, promise);

      const options = await promise;

      if (options.length === 0) {
        throw new Error("Couldn't load recipes — tap to retry.");
      }

      setSlotOptions((prev) => ({
        ...prev,
        [slotIndex]: options,
      }));
    } catch (loadError) {
      const message =
        loadError instanceof Error ? loadError.message : "Failed to load options.";
      console.error("[plan/generate] loadSlotOptions failed", {
        slotIndex,
        message,
        stack: loadError instanceof Error ? loadError.stack : undefined,
      });
      setError(message);
    } finally {
      slotGenerationPromises.current.delete(slotIndex);
      isLoadingSlotRef.current = false;
      setLoadingCurrentSlot(false);
    }
  }

  async function handlePick(option: RecipeOption, recordFeedback: boolean) {
    if (!currentSlot) {
      return;
    }

    const updatedPicks = [...picks];
    updatedPicks[currentSlotIndex] = {
      slot: currentSlot,
      recipe: option,
    };
    picksRef.current = updatedPicks;
    setPicks(updatedPicks);
    setSlotGenerationErrors((current) => {
      const next = { ...current };
      delete next[currentSlotIndex];
      return next;
    });
    setResolvedAiRecipesBySlot((current) => {
      const next = { ...current };
      delete next[currentSlotIndex];
      return next;
    });

    if (recordFeedback) {
      try {
        await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipeId: isLibraryOption(option) ? option.id : undefined,
            recipeName: option.name,
            cuisine: option.cuisine,
            proteinType: option.proteinType,
            signal: "selected",
          }),
        });
      } catch {
        // Non-blocking analytics signal.
      }
    }

    const allPicked = updatedPicks.every(Boolean);

    if (allPicked) {
      setShowConfirmation(true);
      return;
    }

    const nextIndex = Math.min(currentSlotIndex + 1, totalSlots - 1);
    setCurrentSlotIndex(nextIndex);
    await loadSlotOptions(nextIndex, {
      picksSnapshot: updatedPicks,
      excludedSnapshot: excludedNamesRef.current,
      logReason: "user-arrived-next-slot",
    });
  }

  async function handleSurpriseMe() {
    if (currentOptions.length === 0) {
      return;
    }

    const randomIndex = Math.floor(Math.random() * currentOptions.length);
    const randomOption = currentOptions[randomIndex];
    await handlePick(randomOption, false);
  }

  async function handleMoreOptions() {
    const newExcluded = unique([...excludedNames, ...currentOptions.map((item) => item.name)]);
    excludedNamesRef.current = newExcluded;
    setExcludedNames(newExcluded);

    await loadSlotOptions(currentSlotIndex, {
      forceRefresh: true,
      forceAi: true,
      extraExcluded: newExcluded,
      picksSnapshot: picksRef.current,
      excludedSnapshot: newExcluded,
      logReason: "more-options",
      allowPrefetchedAi: false,
    });
  }

  async function handleRedoSlot(slotIndex: number) {
    setShowConfirmation(false);
    setCurrentSlotIndex(slotIndex);
    setSlotGenerationErrors((current) => {
      const next = { ...current };
      delete next[slotIndex];
      return next;
    });
    setResolvedAiRecipesBySlot((current) => {
      const next = { ...current };
      delete next[slotIndex];
      return next;
    });

    await loadSlotOptions(slotIndex, {
      forceRefresh: true,
      extraExcluded: [picks[slotIndex]?.recipe.name ?? ""],
      picksSnapshot: picksRef.current,
      excludedSnapshot: excludedNamesRef.current,
      logReason: "redo-slot",
      allowPrefetchedAi: false,
    });
  }

  async function handleRetrySlotFullGeneration(slotIndex: number) {
    if (!preferences) {
      return;
    }

    const slotPick = picks[slotIndex];
    if (!slotPick || isLibraryOption(slotPick.recipe)) {
      return;
    }

    setSubmitting(true);
    setError(null);
    setSlotGenerationLoading((current) => ({ ...current, [slotIndex]: true }));

    const preview: RecipePreview = {
      name: slotPick.recipe.name,
      description: slotPick.recipe.description,
      cuisine: slotPick.recipe.cuisine,
      proteinType: slotPick.recipe.proteinType,
      calories: slotPick.recipe.calories,
      protein: slotPick.recipe.protein,
      carbs: slotPick.recipe.carbs,
      fat: slotPick.recipe.fat,
      cookingMethod: slotPick.recipe.cookingMethod,
      texture: slotPick.recipe.texture,
      flavorProfile: slotPick.recipe.flavorProfile,
      mealFormat: slotPick.recipe.mealFormat,
      effortLevel: slotPick.recipe.effortLevel,
    };

    try {
      const fullRecipe = await requestFullRecipeForSlot(slotIndex, preview, {
        mode: "full",
        preferences,
        learnedPreferences,
        alreadySelected: getAlreadySelectedNames(),
        excluded: excludedNamesRef.current,
        varietyConstraints: getVarietyConstraints(),
      });

      setResolvedAiRecipesBySlot((current) => ({ ...current, [slotIndex]: fullRecipe }));
      setSlotGenerationErrors((current) => {
        const next = { ...current };
        delete next[slotIndex];
        return next;
      });
    } catch (slotError) {
      setSlotGenerationErrors((current) => ({
        ...current,
        [slotIndex]:
          slotError instanceof Error
            ? slotError.message
            : "Failed to retry full generation for this slot.",
      }));
      setError("Retry failed for one slot. You can retry again or redo that meal.");
    } finally {
      setSlotGenerationLoading((current) => ({ ...current, [slotIndex]: false }));
      setSubmitting(false);
    }
  }

  async function handleConfirmPlan() {
    if (!preferences) {
      return;
    }

    const finalPicks = picks.filter((pick): pick is PickedSlot => Boolean(pick));

    if (finalPicks.length !== totalSlots) {
      setError("Please complete all slots before confirming.");
      setShowConfirmation(false);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSlotGenerationErrors({});

    try {
      const generationBasePayload = {
        mode: "full" as const,
        preferences,
        learnedPreferences,
        alreadySelected: unique(finalPicks.map((pick) => pick.recipe.name)),
        excluded: excludedNames,
        varietyConstraints: getVarietyConstraints(),
      };

      const aiSlots = finalPicks
        .map((pick, index) => ({ pick, index }))
        .filter((entry) => !isLibraryOption(entry.pick.recipe));

      const nextResolvedBySlot: Record<number, Recipe> = { ...resolvedAiRecipesBySlot };
      const slotErrors: Record<number, string> = {};

      for (const { pick, index } of aiSlots) {
        if (nextResolvedBySlot[index]) {
          continue;
        }

        setSlotGenerationLoading((current) => ({ ...current, [index]: true }));

        const preview: RecipePreview = {
          name: pick.recipe.name,
          description: pick.recipe.description,
          cuisine: pick.recipe.cuisine,
          proteinType: pick.recipe.proteinType,
          calories: pick.recipe.calories,
          protein: pick.recipe.protein,
          carbs: pick.recipe.carbs,
          fat: pick.recipe.fat,
          cookingMethod: pick.recipe.cookingMethod,
          texture: pick.recipe.texture,
          flavorProfile: pick.recipe.flavorProfile,
          mealFormat: pick.recipe.mealFormat,
          effortLevel: pick.recipe.effortLevel,
        };

        try {
          nextResolvedBySlot[index] = await requestFullRecipeForSlot(
            index,
            preview,
            generationBasePayload,
          );
        } catch (slotError) {
          slotErrors[index] =
            slotError instanceof Error
              ? slotError.message
              : `Failed to generate full recipe for "${preview.name}".`;
        } finally {
          setSlotGenerationLoading((current) => ({ ...current, [index]: false }));
        }
      }

      setResolvedAiRecipesBySlot(nextResolvedBySlot);

      if (Object.keys(slotErrors).length > 0) {
        setSlotGenerationErrors(slotErrors);
        setError("Some meals could not be finalized. Retry only the failed slots below.");
        setSubmitting(false);
        return;
      }

      const completedRecipes: Recipe[] = finalPicks.map((pick, index) => {
        if (isLibraryOption(pick.recipe)) {
          return pick.recipe;
        }

        const fullRecipe = nextResolvedBySlot[index];
        if (fullRecipe) {
          return fullRecipe;
        }

        throw new Error(
          `Missing full recipe for slot ${index + 1}. Please retry that slot.`,
        );
      });

      const savedRecipes = await Promise.all(
        completedRecipes.map(async (recipe) => {
          const response = await fetch("/api/recipes/upsert", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ recipe }),
          });

          if (!response.ok) {
            throw new Error(`Failed to save recipe: ${recipe.name}`);
          }

          return (await response.json()) as Recipe;
        }),
      );

      const slots = finalPicks.map((pick, index) => ({
        recipeId: savedRecipes[index].id,
        startDay: pick.slot.startDay,
        endDay: pick.slot.endDay,
        slotOrder: index,
      }));
      const generatedWeekStart = targetWeekStart;

      const mealPlanResponse = await fetch("/api/meal-plans/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart: generatedWeekStart,
          slots,
        }),
      });

      if (!mealPlanResponse.ok) {
        throw new Error("Failed to create meal plan.");
      }

      router.push(`/plan?week=${encodeURIComponent(generatedWeekStart)}`);
      router.refresh();
    } catch (confirmError) {
      const message =
        confirmError instanceof Error ? confirmError.message : "Failed to save meal plan.";
      setError(message);
      setSubmitting(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        setLoadingInitial(true);
        prefetchedAiGroupsRef.current = {};

        const [preferencesResponse, learningResponse] = await Promise.all([
          fetch("/api/preferences", { cache: "no-store" }),
          fetch("/api/preferences/learning", { cache: "no-store" }),
        ]);

        if (!preferencesResponse.ok) {
          throw new Error("Could not load preferences.");
        }

        const loadedPreferences = (await preferencesResponse.json()) as UserPreferences;

        if (!loadedPreferences.onboardingComplete) {
          router.replace("/onboarding");
          return;
        }

        const loadedLearning = learningResponse.ok
          ? ((await learningResponse.json()) as LearningResponse)
          : {
              preferenceScores: EMPTY_PREFERENCE_SCORES,
              learnedPreferences: "",
            };

        if (!active) {
          return;
        }

        const slots = getBatchSlots(loadedPreferences.batchSize);

        setPreferences(loadedPreferences);
        setPreferenceScores(loadedLearning.preferenceScores ?? EMPTY_PREFERENCE_SCORES);
        setLearnedPreferences(loadedLearning.learnedPreferences ?? "");
        setBatchSlots(slots);
        const initialPicks = Array(slots.length).fill(null) as Array<PickedSlot | null>;
        setPicks(initialPicks);
        picksRef.current = initialPicks;
        setExcludedNames([]);
        excludedNamesRef.current = [];
        setCurrentSlotIndex(0);

        try {
          await prefetchInitialAiOptions(
            loadedPreferences,
            loadedLearning.learnedPreferences ?? "",
            slots.length,
          );
        } catch (prefetchError) {
          console.error("[plan/generate] Initial preview prefetch failed, falling back to per-slot calls", {
            message:
              prefetchError instanceof Error
                ? prefetchError.message
                : String(prefetchError),
          });
          prefetchedAiGroupsRef.current = {};
        }
      } catch (bootstrapError) {
        const message =
          bootstrapError instanceof Error
            ? bootstrapError.message
            : "Failed to load meal generation flow.";
        if (active) {
          setError(message);
        }
      } finally {
        if (active) {
          setLoadingInitial(false);
        }
      }
    }

    void bootstrap();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!preferences || loadingInitial || totalSlots === 0) {
      return;
    }

    if (slotOptions[0]?.length) {
      return;
    }

    void loadSlotOptions(0, {
      forceRefresh: true,
      picksSnapshot: picksRef.current,
      excludedSnapshot: excludedNamesRef.current,
      logReason: "initial-slot-load",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences, loadingInitial, totalSlots, slotOptions]);

  useEffect(() => {
    picksRef.current = picks;
  }, [picks]);

  useEffect(() => {
    excludedNamesRef.current = excludedNames;
  }, [excludedNames]);

  if (loadingInitial) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff7e9] to-[#ffefd6] px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-2xl space-y-4">
          <div className="h-8 w-44 animate-pulse rounded-lg bg-muted" />
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-44 animate-pulse rounded-3xl border border-border bg-card"
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff7e9] to-[#ffefd6] px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        {error ? (
          <p className="rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {error}
          </p>
        ) : null}

        {!showConfirmation && currentSlot ? (
          <>
            <header className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Meal {currentSlotIndex + 1} of {totalSlots}
              </p>
              <h1 className="text-4xl">{currentSlot.label}</h1>

              {pickedPills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {pickedPills.map(({ pick, index }) => (
                    <span
                      key={`${pick.recipe.name}-${index}`}
                      className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800"
                    >
                      ✓ {pick.recipe.name} ({formatSlotLabel(pick.slot.label)})
                    </span>
                  ))}
                </div>
              ) : null}
            </header>

            {currentSlotIndex === 0 ? (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Pick the meals that sound best to you. The app learns your taste over time.
              </p>
            ) : null}

            {loadingCurrentSlot ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-56 animate-pulse rounded-3xl border border-border bg-card"
                  />
                ))}
                <p className="text-center text-sm text-muted-foreground">{loadingMessage}</p>
              </div>
            ) : currentOptions.length === 0 ? (
              <div className="space-y-3 rounded-3xl border border-border bg-card p-6 text-center">
                <p className="text-sm text-muted-foreground">Couldn&apos;t load recipes — tap to retry.</p>
                <button
                  type="button"
                  onClick={() =>
                    void loadSlotOptions(currentSlotIndex, {
                      forceRefresh: true,
                      picksSnapshot: picksRef.current,
                      excludedSnapshot: excludedNamesRef.current,
                      logReason: "empty-state-retry",
                    })
                  }
                  className="mx-auto rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-95"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {currentOptions.map((option) => (
                    <article
                      key={`${option.optionSource}-${option.name}`}
                      className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
                    >
                      <div
                        className={`h-10 bg-gradient-to-r ${getCuisineGradient(option.cuisine)}`}
                      />
                      <div className="space-y-3 p-4">
                        <div className="space-y-1">
                          <h2 className="text-2xl leading-tight">{option.name}</h2>
                          <p className="line-clamp-2 text-sm text-muted-foreground">
                            {option.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                            {option.cuisine || "Other"}
                          </span>
                          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                            {option.cookingMethod || "Method"}
                          </span>
                          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                            {option.texture || "Texture"}
                          </span>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {Math.round(option.calories)} cal · {Math.round(option.protein)}g protein · {Math.round(option.carbs)}g carbs · {Math.round(option.fat)}g fat
                        </p>

                        {isLibraryOption(option) ? (
                          <span className="inline-flex rounded-full bg-secondary/25 px-3 py-1 text-xs font-medium text-secondary-foreground">
                            From your library
                          </span>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => void handlePick(option, true)}
                          className="w-full rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-95"
                        >
                          Pick This One
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="space-y-2 pb-4 pt-1 text-center text-sm">
                  <button
                    type="button"
                    onClick={() => void handleSurpriseMe()}
                    className="text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    Surprise Me
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMoreOptions()}
                    className="block w-full text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    More Options
                  </button>
                </div>
              </>
            )}
          </>
        ) : null}

        {showConfirmation ? (
          <section className="space-y-4">
            <header className="space-y-1">
              <h1 className="text-4xl">Review Your Week</h1>
              <p className="text-sm text-muted-foreground">
                Tap any meal to redo that slot before saving.
              </p>
            </header>

            <div className="space-y-3">
              {picks.map((pick, index) => {
                if (!pick) {
                  return null;
                }

                const slotError = slotGenerationErrors[index];
                const slotLoading = Boolean(slotGenerationLoading[index]);
                const canRetry = !isLibraryOption(pick.recipe);

                return (
                  <div
                    key={`${pick.recipe.name}-${index}`}
                    className="rounded-3xl border border-border bg-card p-4 text-left shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => void handleRedoSlot(index)}
                      className="block w-full text-left transition hover:opacity-90"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {pick.slot.label}
                      </p>
                      <h2 className="mt-1 text-2xl">{pick.recipe.name}</h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {Math.round(pick.recipe.calories)} cal · {Math.round(pick.recipe.protein)}g protein · {Math.round(pick.recipe.carbs)}g carbs · {Math.round(pick.recipe.fat)}g fat
                      </p>
                    </button>

                    {slotError ? (
                      <div className="mt-3 space-y-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
                        <p className="text-xs text-destructive">{slotError}</p>
                        {canRetry ? (
                          <button
                            type="button"
                            onClick={() => void handleRetrySlotFullGeneration(index)}
                            disabled={slotLoading || submitting}
                            className="rounded-xl bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground transition hover:brightness-95 disabled:opacity-60"
                          >
                            {slotLoading ? "Retrying..." : "Retry this slot"}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void handleConfirmPlan()}
              disabled={submitting}
              className="w-full rounded-2xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition hover:brightness-95 disabled:opacity-60"
            >
              {submitting ? "Saving your plan..." : "Looks Good"}
            </button>
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default function GenerateMealsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-gradient-to-b from-[#fffaf0] via-[#fff7e9] to-[#ffefd6] px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-2xl space-y-4">
            <div className="h-8 w-44 animate-pulse rounded-lg bg-muted" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-44 animate-pulse rounded-3xl border border-border bg-card"
                />
              ))}
            </div>
          </div>
        </main>
      }
    >
      <GenerateMealsPageContent />
    </Suspense>
  );
}
