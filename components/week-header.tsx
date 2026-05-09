import { Sparkles, SlidersHorizontal, SunMedium } from "lucide-react";

export function WeekHeader({
  weekRange,
  avgCalories,
  avgProtein,
  onGenerate,
  onAdjust,
}: {
  weekRange: string;
  avgCalories: number;
  avgProtein: number;
  onGenerate: () => void;
  onAdjust: () => void;
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 p-6 shadow-[var(--shadow-soft)] backdrop-blur sm:p-7">
      <svg className="absolute right-3 top-2 h-32 w-32 text-stone-900 opacity-[0.04]" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path d="M34 14v38M46 14v38M40 14v88M78 16c14 17 16 37 6 52-5 7-12 12-20 14 1-18 3-35 7-51 2-7 4-12 7-15Z" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="relative">
      <div className="flex items-center gap-3 text-primary">
        <SunMedium size={18} aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-[0.2em]">Weekly plan</span>
      </div>
      <h1 className="mt-2 font-['Playfair_Display'] text-5xl font-bold leading-none tracking-[-0.04em] text-stone-900 sm:text-6xl">Daily Dish</h1>
      <p className="mt-2 text-base text-muted-foreground">Your week of meals, planned around your taste.</p>
      <p className="mt-4 font-['Inter'] text-2xl font-medium tracking-[-0.02em] text-stone-800">{weekRange}</p>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-2xl bg-background/80 p-3 sm:col-span-1">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Avg calories</p>
          <p className="text-lg font-semibold">{Math.round(avgCalories)}</p>
        </div>
        <div className="rounded-2xl bg-background/80 p-3 sm:col-span-1">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Avg protein</p>
          <p className="text-lg font-semibold">{Math.round(avgProtein)}g</p>
        </div>
        <button onClick={onGenerate} type="button" className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-95 sm:col-span-1">
          <Sparkles size={15} /> Regenerate week
        </button>
        <button onClick={onAdjust} type="button" className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold transition hover:bg-muted/70 sm:col-span-1">
          <SlidersHorizontal size={15} /> Adjust preferences
        </button>
      </div>
      </div>
    </header>
  );
}
