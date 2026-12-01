import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">That company, thesis or source does not exist.</p>
      <Button asChild className="mt-5"><Link href="/dashboard">Back to dashboard</Link></Button>
    </main>
  );
}
