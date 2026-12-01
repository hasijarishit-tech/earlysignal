"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { PipelineStage } from "@/types";
import { api } from "./api-client";

export function SaveButton({ startupId, thesisId, initial }: { startupId: string; thesisId: string | null; initial: PipelineStage | null }) {
  const [stage, setStage] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (stage)
    return (
      <Button variant="secondary" size="sm" onClick={() => router.push("/pipeline")}>
        ✓ In pipeline · {stage}
      </Button>
    );
  return (
    <Button
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api("/api/pipeline", "PUT", { startupId, thesisId, stage: "Discovered" });
          setStage("Discovered");
          toast.success("Saved to pipeline");
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Saving…" : "Save to Pipeline"}
    </Button>
  );
}
