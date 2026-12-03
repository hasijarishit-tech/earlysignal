"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP } from "@/config/app";
import { cn } from "@/lib/utils";

const LINKS = [
  ["/source", "Source"],
  ["/dashboard", "Dashboard"],
  ["/startups", "Companies"],
  ["/pipeline", "Pipeline"],
  ["/watchlist", "Watchlist"],
  ["/theses", "Theses"],
] as const;

export function Nav({ demo }: { demo: boolean }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-1 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <span aria-hidden className="flex h-5 items-end gap-0.5">
            <i className="h-2 w-1 rounded-sm bg-primary/40" />
            <i className="h-3.5 w-1 rounded-sm bg-primary/70" />
            <i className="h-5 w-1 rounded-sm bg-primary" />
          </span>
          {APP.name}
        </Link>
        <nav className="order-last flex no-scrollbar w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                path.startsWith(href) && "bg-secondary font-medium text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        {demo && (
          <span className="ml-auto rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
            Demo mode · fictional data
          </span>
        )}
      </div>
    </header>
  );
}
