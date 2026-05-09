export function NutritionChip({ label, tone = "default" }: { label: string; tone?: "default" | "cook" | "leftover" | "highlight" }) {
  const toneClass =
    tone === "cook"
      ? "bg-primary/90 text-primary-foreground"
      : tone === "leftover"
        ? "bg-[#e6efe2] text-[#30412f]"
        : tone === "highlight"
          ? "bg-accent/90 text-accent-foreground"
          : "bg-muted text-foreground";

  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${toneClass}`}>{label}</span>;
}
