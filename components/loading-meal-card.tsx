export function LoadingMealCard() {
  return (
    <div className="h-36 animate-pulse rounded-2xl bg-card/80 p-4 shadow-[var(--shadow-soft)] lg:h-44">
      <div className="h-3 w-28 rounded-full bg-stone-200" />
      <div className="mt-6 h-5 w-2/3 rounded-full bg-stone-200" />
      <div className="mt-4 flex gap-2">
        <div className="h-6 w-20 rounded-full bg-stone-200" />
        <div className="h-6 w-24 rounded-full bg-stone-200" />
      </div>
    </div>
  );
}
