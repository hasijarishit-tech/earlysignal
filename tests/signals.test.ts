import { describe, expect, it } from "vitest";
import { findQuote, quoteSupportsText, supportsClaim } from "@/lib/ai/grounding";
import { diligenceQuestions } from "@/lib/insights/diligence";
import { whyNow } from "@/lib/insights/why-now";
import { momentumScore } from "@/lib/scoring/momentum";
import { scoreStartup } from "@/lib/scoring/score";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { analyzeSignals, sameEvent } from "@/lib/signals/engine";
import { classifySource, signalStrength, sourceStrength, verifySignal } from "@/lib/signals/source-quality";
import { diverseSignals, daysAgo, NOW, repeatedFunding, signal, source, startup } from "./helpers";

const criteria = parseThesisHeuristic("Indian fintech startups, seed, MSME lending, founded after 2022");

describe("signal deduplication", () => {
  it("treats repeated reports of one funding round as a single event", () => {
    const a = analyzeSignals(repeatedFunding(), NOW);
    expect(a.detected).toBe(4);
    expect(a.independent).toBe(1);
    expect(a.independentTypes).toBe(1);
    expect(a.clusters[0].members).toHaveLength(4);
    expect(a.clusters[0].publishers).toBe(4);
  });
  it("keeps different hires and unrelated events separate", () => {
    const x = signal("a", "hiring", "Acme hires head of credit risk", daysAgo(5), []);
    const y = signal("b", "hiring", "Acme opens 20 engineering roles in Bengaluru", daysAgo(4), []);
    expect(sameEvent(x, y)).toBe(false);
    expect(sameEvent(signal("c", "funding", "Seed round", daysAgo(5), []), signal("d", "partnership", "Seed round", daysAgo(5), []))).toBe(false);
  });
  it("counts an investor announcement and the funding it belongs to once", () => {
    const f = signal("f", "funding", "Acme raises seed", daysAgo(10), []);
    const i = signal("i", "investor", "Alpha Fund backs Acme", daysAgo(9), []);
    expect(sameEvent(f, i)).toBe(true);
  });
});

describe("momentum score", () => {
  it("ranks four different signal types above four copies of one announcement", () => {
    const repeated = momentumScore(repeatedFunding(), NOW);
    const diverse = momentumScore(diverseSignals(), NOW);
    expect(diverse.score).toBeGreaterThan(repeated.score + 20);
    expect(repeated.count).toBe(4);
    expect(repeated.independent).toBe(1);
    expect(diverse.independentTypes).toBe(4);
    expect(diverse.summary).toContain("4 signals detected");
    expect(diverse.summary).toContain("4 independent events across 4 signal types");
  });
  it("is stable between 0 and 100 and decays with age", () => {
    const fresh = momentumScore(diverseSignals(), NOW).score;
    const later = momentumScore(diverseSignals(), new Date(NOW.getTime() + 60 * 86_400_000)).score;
    expect(fresh).toBeLessThanOrEqual(100);
    expect(later).toBeLessThan(fresh);
    expect(momentumScore(diverseSignals(), new Date(NOW.getTime() + 400 * 86_400_000)).score).toBe(0);
  });
  it("weights evidence strength: a low-quality source adds less than an official one", () => {
    const strong = startup({ sources: [source("a")], signals: [signal("1", "partnership", "Acme partners with a bank", daysAgo(5), ["a"])] });
    const weak = startup({ sources: [source("a", { url: "https://random-directory.test/acme", publisher: "random-directory.test", type: "web" })], signals: [signal("1", "partnership", "Acme partners with a bank", daysAgo(5), ["a"])] });
    expect(momentumScore(strong, NOW).score).toBeGreaterThan(momentumScore(weak, NOW).score);
  });
  it("ignores negative, undated and stale signals and handles empty data", () => {
    const s = startup({
      sources: [source("a")],
      signals: [signal("1", "risk", "Regulatory notice", daysAgo(3), ["a"], { polarity: "negative" }), signal("2", "hiring", "Acme hires", null, ["a"]), signal("3", "hiring", "Acme hires", daysAgo(200), ["a"])],
    });
    expect(momentumScore(s, NOW).score).toBe(0);
    expect(momentumScore(startup(), NOW)).toMatchObject({ score: 0, count: 0, independent: 0 });
  });
  it("reports signal counts on the score", () => {
    const sc = scoreStartup(diverseSignals(), criteria, NOW);
    expect(sc.momentumSignalCount).toBe(4);
    expect(sc.independentTypes).toBe(4);
  });
});

describe("source strength", () => {
  it("rates official, reputable, database and unknown sources", () => {
    expect(classifySource("https://acme.test/blog/seed", "acme.test", "https://acme.test").strength).toBe("high");
    expect(classifySource("https://acme.test/", "acme.test", "https://acme.test").strength).toBe("medium");
    expect(classifySource("https://www.rbi.org.in/x", "rbi.org.in").strength).toBe("high");
    expect(classifySource("https://economictimes.indiatimes.com/a", "x").strength).toBe("high");
    expect(classifySource("https://www.linkedin.com/posts/x", "linkedin.com").strength).toBe("medium");
    expect(classifySource("https://www.crunchbase.com/organization/x", "crunchbase.com").strength).toBe("medium");
    expect(classifySource("https://best-startups-list.test/x", "best-startups-list.test").strength).toBe("low");
  });
  it("rates demo documents by declared type", () => {
    expect(sourceStrength({ url: "/demo-sources/x", type: "news", publisher: "p" })).toBe("high");
    expect(sourceStrength({ url: "/demo-sources/x", type: "careers", publisher: "p" })).toBe("medium");
  });
  it("downgrades weak and unknown evidence", () => {
    const sources = [source("a")];
    expect(signalStrength({ sourceIds: ["a"], evidence: "verified" }, sources)).toBe("high");
    expect(signalStrength({ sourceIds: ["a"], evidence: "weak" }, sources)).toBe("medium");
    expect(signalStrength({ sourceIds: ["a"], evidence: "unknown" }, sources)).toBe("low");
    expect(signalStrength({ sourceIds: ["missing"], evidence: "verified" }, sources)).toBe("low");
  });
});

describe("source validation and claim grounding", () => {
  const body = "Acme Credit raised $3 million in a seed round led by Alpha Fund on 12 March 2026.";
  const src = source("a", { content: body });
  it("verifies a claim only when the source exists, contains the quote, and the quote supports it", () => {
    const ok = signal("1", "funding", "Acme Credit raised a seed round", daysAgo(5), ["a"], { quote: "raised $3 million in a seed round" });
    const v = verifySignal(ok, [src], "https://acmecredit.test", "Acme Credit");
    expect(v).toMatchObject({ sourceExists: true, quoteFound: true, supportsClaim: true, dated: true, status: "verified", strength: "high" });
    expect(v.label).toBe("Verified · High confidence");
    expect(v.domain).toBe("economictimes.indiatimes.com");
  });
  it("flags a missing source, a missing quote and a quote that does not support the claim", () => {
    const noSource = signal("2", "funding", "Acme raised", daysAgo(5), ["zzz"], { quote: "raised $3 million" });
    expect(verifySignal(noSource, [src]).status).toBe("unverified");
    const noQuote = signal("3", "funding", "Acme raised", daysAgo(5), ["a"], { quote: "raised $30 million in a Series B" });
    expect(verifySignal(noQuote, [src]).quoteFound).toBe(false);
    const wrongKind = signal("4", "partnership", "Acme partners with a bank", daysAgo(5), ["a"], { quote: "raised $3 million in a seed round" });
    expect(verifySignal(wrongKind, [src]).supportsClaim).toBe(false);
    expect(verifySignal(wrongKind, [src]).status).toBe("partial");
  });
  it("checks quotes and claim wording", () => {
    expect(findQuote(body, "raised $3 million")).toBe(true);
    expect(supportsClaim("funding", "raised $3 million in a seed round")).toBe(true);
    expect(supportsClaim("partnership", "raised $3 million in a seed round")).toBe(false);
    expect(supportsClaim("hiring", "Acme is hiring a head of credit risk")).toBe(true);
    expect(supportsClaim("government", "won an empanelment with a public sector bank")).toBe(true);
    expect(quoteSupportsText("Acme raised a seed round", "Acme raised a seed round")).toBe(true);
    expect(quoteSupportsText("The office has a new coffee machine", "Acme signs enterprise bank partnership")).toBe(false);
  });
});

describe("Why now", () => {
  it("uses only verified, recent signals and caveats what is unknown", () => {
    const s = diverseSignals();
    s.sources.forEach((d, i) => (d.content = s.signals[i].detail));
    const w = whyNow(s, { strongFit: true, now: NOW });
    expect(w.basis).toBe("signals");
    expect(w.text).toContain("Acme Credit appears particularly interesting right now");
    expect(w.text).toContain("revenue scale is not publicly disclosed");
    expect(w.text).not.toMatch(/\$\d/);
  });
  it("says so when evidence is insufficient", () => {
    const strong = whyNow(startup(), { strongFit: true, now: NOW });
    expect(strong.basis).toBe("insufficient");
    expect(strong.text).toBe("Limited recent activity was found. The company fits the thesis, but there is not enough evidence yet to establish momentum.");
    expect(whyNow(startup(), { now: NOW }).text).not.toContain("fits the thesis");
  });
  it("does not build on weak or low-strength signals", () => {
    const s = startup({ sources: [source("a", { url: "https://random-directory.test/x", type: "web", publisher: "random-directory.test" })], signals: [signal("1", "partnership", "Acme partners with a bank", daysAgo(5), ["a"])] });
    expect(whyNow(s, { now: NOW }).basis).toBe("insufficient");
  });
});

describe("diligence questions", () => {
  it("asks 3-5 specific questions from missing information", () => {
    const qs = diligenceQuestions(startup(), null);
    expect(qs.length).toBeGreaterThanOrEqual(3);
    expect(qs.length).toBeLessThanOrEqual(5);
    expect(qs.some((q) => /revenue|disbursement/i.test(q.question))).toBe(true);
    expect(qs.every((q) => q.reason.length > 5)).toBe(true);
    expect(new Set(qs.map((q) => q.question)).size).toBe(qs.length);
  });
  it("does not ask about revenue when it is already known", () => {
    const s = diverseSignals();
    s.signals.push(signal("r", "revenue", "Acme crosses revenue milestone", daysAgo(5), ["d0"]));
    expect(diligenceQuestions(s, null).some((q) => /ARR|disbursement|current revenue/i.test(q.question))).toBe(false);
  });
});

describe("media coverage signal", () => {
  it("is derived only from coverage not already tied to another signal", () => {
    const outlets = [1, 2, 3].map((i) => source(`m${i}`, { url: `https://outlet${i}.test/a`, publisher: `outlet${i}.test`, publishedAt: daysAgo(5 + i) }));
    const s = startup({ sources: outlets });
    const a = analyzeSignals(s, NOW);
    expect(a.types).toEqual(["media"]);
    expect(a.all[0].title).toContain("3 outlets");
    // The same articles cited by a funding signal are one event, not extra coverage.
    expect(analyzeSignals(repeatedFunding(), NOW).types).toEqual(["funding"]);
  });
});
