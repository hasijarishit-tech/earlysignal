import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { getSource } from "@/lib/db/repo";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Demo source" };

export default async function DemoSource({ params }: PageProps<"/demo-sources/[id]">) {
  const source = await getSource(await getDb(), (await params).id);
  if (!source?.isDemo) notFound();
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        This is a fictional demo document, included so you can see how source citations work. It does not describe a real company or event.
      </p>
      <article className="mt-6 rounded-lg border bg-card p-6">
        <p className="text-xs text-muted-foreground">{source.publisher} · {source.publishedAt ? formatDate(source.publishedAt) : "Undated"}</p>
        <h1 className="mt-1 text-xl font-semibold">{source.title}</h1>
        <p className="mt-4 text-sm leading-relaxed">{source.content}</p>
      </article>
      <Link href={`/startups/${source.startupId}`} className="mt-4 inline-block text-sm text-primary hover:underline">← {source.companyName}</Link>
    </main>
  );
}
