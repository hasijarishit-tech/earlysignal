"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">This page could not be loaded</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This is usually a database problem. Check that DATABASE_URL is correct, or that only one process is using the local database, then try again.
      </p>
      <Button className="mt-5" onClick={reset}>Try again</Button>
    </main>
  );
}
