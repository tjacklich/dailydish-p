"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, Settings, ShoppingCart } from "lucide-react";

const TABS = [
  { label: "Plan", href: "/plan", icon: CalendarDays },
  { label: "Recipes", href: "/recipes", icon: BookOpen },
  { label: "Shopping", href: "/shopping", icon: ShoppingCart },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const hideNav = pathname.startsWith("/onboarding") || pathname.startsWith("/plan/generate");

  if (hideNav) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-stone-200/70 bg-card/88 px-4 pb-[max(env(safe-area-inset-bottom),0.6rem)] shadow-[0_-1px_3px_rgba(0,0,0,0.05)] backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-around px-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-medium transition-all active:scale-95 ${isActive ? "bg-amber-100 text-amber-700" : "text-stone-500 hover:text-stone-700"}`}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className={isActive ? "text-amber-700" : "text-stone-500"} size={20} strokeWidth={2} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
