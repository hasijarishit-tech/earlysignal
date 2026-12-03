"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "./api-client";

export function WatchButton({ startupId, thesisId, initial }: { startupId: string; thesisId: string | null; initial: boolean }) {
  const [watched, setWatched] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function toggle() {
    setBusy(true);
    try {
      if (watched) await api(`/api/watchlist/${encodeURIComponent(startupId)}`, "DELETE");
      else await api("/api/watchlist", "PUT", { startupId, thesisId });
      setWatched(!watched);
      toast.success(watched ? "Removed from watchlist" : "Added to watchlist");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button variant={watched ? "secondary" : "outline"} size="sm" disabled={busy} onClick={toggle} aria-pressed={watched}>
      {watched ? "★ Watching" : "☆ Watch"}
    </Button>
  );
}
