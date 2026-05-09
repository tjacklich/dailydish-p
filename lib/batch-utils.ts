export function getBatchSlots(
  batchSize: 2 | 3,
): Array<{ startDay: number; endDay: number; label: string }> {
  if (batchSize === 3) {
    return [
      { startDay: 0, endDay: 2, label: "Sun – Tue" },
      { startDay: 3, endDay: 5, label: "Wed – Fri" },
      { startDay: 6, endDay: 6, label: "Sat" },
    ];
  } else {
    return [
      { startDay: 0, endDay: 1, label: "Sun – Mon" },
      { startDay: 2, endDay: 3, label: "Tue – Wed" },
      { startDay: 4, endDay: 5, label: "Thu – Fri" },
      { startDay: 6, endDay: 6, label: "Sat" },
    ];
  }
}

// NOTE: Saturday is always a single-day slot (fresh cook, no leftovers).
// This is intentional — 7 doesn't divide evenly by 2 or 3, so Saturday
// gets its own recipe. The shopping list multiplier handles this correctly
// (1 day × servings instead of 2-3 days × servings).
