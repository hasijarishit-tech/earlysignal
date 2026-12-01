import type { Metadata } from "next";
import { connection } from "next/server";
import { Geist, Geist_Mono } from "next/font/google";
import { Nav } from "@/components/app/nav";
import { Toaster } from "@/components/ui/sonner";
import { APP } from "@/config/app";
import { resolveSearch } from "@/lib/search";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${APP.name}: AI startup sourcing`, template: `%s · ${APP.name}` },
  description: APP.subtext,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Read configuration at request time, not at build time.
  await connection();
  const { mode } = resolveSearch();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Nav demo={mode === "demo"} />
        <div className="flex-1">{children}</div>
        <footer className="border-t py-6 text-center text-xs text-muted-foreground">
          {APP.name} surfaces potential fits for further diligence. It does not provide investment advice.
          {mode === "demo" && " Demo startups, people, investors and events are fictional."}
        </footer>
        <Toaster position="bottom-right" theme="light" />
      </body>
    </html>
  );
}
