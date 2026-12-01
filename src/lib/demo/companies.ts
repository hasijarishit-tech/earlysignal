/**
 * FICTIONAL DEMO DATA. Every company, person, investor, event and figure below is invented
 * so the product can run without API keys. Any resemblance to real entities is coincidental.
 */
import type { Evidence, SignalType, Stage } from "@/types";

export interface DemoFounder {
  name: string;
  role: string;
  background?: string;
  years?: number;
  domains?: string[];
  tags?: string[];
}
export interface DemoRound {
  round: string;
  usd: number | null;
  ago: number;
  investors: string[];
}
export interface DemoSignal {
  type: Exclude<SignalType, "funding">;
  ago: number | null;
  title: string;
  detail: string;
  evidence?: Evidence;
  negative?: boolean;
}
export interface DemoCompany {
  name: string;
  subsectors: string[];
  models: string[];
  year: number | null;
  city: string | null;
  stage: Stage;
  description: string;
  product: string;
  customer: string | null;
  market: string;
  differentiators: string[];
  competition?: string;
  founders: DemoFounder[];
  rounds: DemoRound[];
  signals: DemoSignal[];
  questions: string[];
}

const BANYAN = "Banyan Seed Partners";
const MONSOON = "Monsoon Ventures";
const NEEM = "Neem Tree Capital";
const SAFFRON = "Saffron Angel Collective";
const DECCAN = "Deccan First Fund";
const KINDLE = "Kindle Peak Capital";

export const DEMO_COMPANIES: DemoCompany[] = [
  {
    name: "CredFlow Labs", subsectors: ["MSME lending", "Credit infrastructure"], models: ["B2B", "API"], year: 2023, city: "Bengaluru", stage: "Seed",
    description: "Cash-flow underwriting infrastructure for lenders that serve small businesses.",
    product: "An API that turns bank statements and GST filings into cash-flow based credit assessments for MSME lenders.",
    customer: "NBFCs and banks lending to MSMEs", market: "MSME credit underwriting",
    differentiators: ["Cash-flow models built for thin-file borrowers", "Lender-configurable policy engine with audit trail"],
    competition: "Competes with in-house scorecards and general-purpose bank statement analysers.",
    founders: [
      { name: "Ananya Rao", role: "Co-founder & CEO", background: "Led small-business credit policy at a private-sector bank", years: 7, domains: ["MSME lending", "Credit infrastructure"], tags: ["Banking"] },
      { name: "Vikram Sethi", role: "Co-founder & CTO", background: "Built data pipelines at a lending technology firm", years: 5, domains: ["Credit infrastructure"], tags: ["Technical"] },
    ],
    rounds: [{ round: "Seed", usd: 2_400_000, ago: 24, investors: [BANYAN, MONSOON, SAFFRON] }],
    signals: [
      { type: "hiring", ago: 12, title: "Hiring credit and risk engineers", detail: "Careers page lists six open roles in credit modelling and risk engineering." },
      { type: "partnership", ago: 38, title: "Enterprise partnership with an NBFC announced", detail: "A partnership with a mid-sized NBFC (unnamed in the release) to underwrite working-capital loans." },
      { type: "founder_activity", ago: 20, title: "Founder spoke on cash-flow lending", detail: "Ananya Rao spoke at a lending conference about cash-flow underwriting.", evidence: "weak" },
    ],
    questions: ["What share of lender decisions rely on the model in production?", "Revenue model and contract length"],
  },
  {
    name: "MSMEStack", subsectors: ["Credit infrastructure", "MSME lending"], models: ["B2B", "SaaS"], year: 2023, city: "Pune", stage: "Pre-seed",
    description: "Loan origination software for lenders serving micro and small enterprises.",
    product: "A configurable loan origination system with document collection, KYC and credit workflows.",
    customer: "Co-operative banks and small NBFCs", market: "Lending software",
    differentiators: ["Vernacular document collection over messaging apps"],
    founders: [
      { name: "Rohit Deshpande", role: "Founder & CEO", background: "Product manager for lending operations at an NBFC", years: 4, domains: ["MSME lending", "Credit infrastructure"], tags: ["Operator"] },
      { name: "Sneha Kulkarni", role: "Co-founder", background: "Backend engineer at a software services company", years: 6, domains: [], tags: ["Technical"] },
    ],
    rounds: [{ round: "Pre-seed", usd: 450_000, ago: 140, investors: [SAFFRON] }],
    signals: [
      { type: "customer", ago: 26, title: "Two co-operative banks live on the platform", detail: "Company blog states two co-operative banks (unnamed) are processing applications." },
      { type: "product_launch", ago: 55, title: "Launched vernacular document collection", detail: "New module collecting borrower documents in four Indian languages." },
    ],
    questions: ["Sales cycle with co-operative banks", "Concentration across the first two customers"],
  },
  {
    name: "FinBridge AI", subsectors: ["Credit infrastructure", "Fraud & risk"], models: ["B2B", "API"], year: 2024, city: "Gurugram", stage: "Seed",
    description: "Early-warning monitoring for small-business loan books.",
    product: "Models that flag likely stress in MSME loan portfolios from repayment, GST and account signals.",
    customer: "Risk teams at NBFCs", market: "Credit risk monitoring",
    differentiators: ["Portfolio-level early-warning alerts with explainable drivers", "Works on existing lender data without core system changes"],
    founders: [
      { name: "Karthik Iyer", role: "Co-founder & CEO", background: "Portfolio risk lead at a consumer and SME lender", years: 8, domains: ["Credit infrastructure", "Fraud & risk", "MSME lending"], tags: ["Operator"] },
      { name: "Meera Nair", role: "Co-founder & CTO", background: "Machine learning engineer at an analytics firm", years: 5, domains: ["Fraud & risk"], tags: ["Technical"] },
    ],
    rounds: [{ round: "Seed", usd: 1_800_000, ago: 61, investors: [MONSOON, DECCAN] }],
    signals: [
      { type: "senior_hire", ago: 18, title: "Hired a head of risk partnerships", detail: "A senior hire from the lending industry joined to lead lender partnerships." },
      { type: "hiring", ago: 33, title: "Open roles up across data science", detail: "Careers page shows four data science openings." },
      { type: "media", ago: 58, title: "Funding covered by trade press", detail: "A trade publication reported the seed round.", evidence: "weak" },
    ],
    questions: ["Measured lift over existing early-warning rules"],
  },
  {
    name: "LedgerLoop", subsectors: ["Accounting & finance ops"], models: ["B2B", "SaaS"], year: 2022, city: "Mumbai", stage: "Seed",
    description: "Reconciliation and bookkeeping automation for small businesses.",
    product: "Software that matches bank, payment and GST records and closes books automatically.",
    customer: "SMEs and accounting firms", market: "SME finance operations",
    differentiators: ["Accountant-first multi-client workspace"],
    founders: [{ name: "Priya Menon", role: "Founder & CEO", background: "Chartered accountant who ran an SME advisory practice", years: 9, domains: ["Accounting & finance ops"], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 1_200_000, ago: 290, investors: [NEEM] }],
    signals: [{ type: "product_launch", ago: 70, title: "Launched GST reconciliation module", detail: "Release notes announce automated GST input credit matching." }],
    questions: ["Churn among very small businesses"],
  },
  {
    name: "CreditMesh", subsectors: ["Credit infrastructure"], models: ["B2B", "API"], year: 2023, city: "Hyderabad", stage: "Pre-Series A",
    description: "Co-lending orchestration between banks and non-bank lenders.",
    product: "A rail for loan allocation, escrow instructions and reconciliation in co-lending arrangements.",
    customer: "Banks and NBFCs running co-lending programmes", market: "Co-lending infrastructure",
    differentiators: ["Real-time allocation and settlement ledger", "Pre-built regulatory reporting for co-lending"],
    competition: "Overlaps with loan management vendors adding co-lending modules.",
    founders: [
      { name: "Arjun Malhotra", role: "Co-founder & CEO", background: "Ran co-lending partnerships at an NBFC", years: 6, domains: ["Credit infrastructure", "MSME lending"], tags: ["Operator"] },
      { name: "Farah Siddiqui", role: "Co-founder & CTO", background: "Engineering lead on core banking integrations", years: 8, domains: ["Banking infrastructure", "Credit infrastructure"], tags: ["Technical"] },
    ],
    rounds: [
      { round: "Seed", usd: 1_500_000, ago: 410, investors: [BANYAN] },
      { round: "Pre-Series A", usd: 3_500_000, ago: 75, investors: [KINDLE, BANYAN] },
    ],
    signals: [
      { type: "partnership", ago: 21, title: "Co-lending programme with a bank announced", detail: "Announcement of a programme with a private bank (unnamed) and two NBFC partners." },
      { type: "expansion", ago: 44, title: "Expanded into agri co-lending", detail: "Company announced support for agriculture-linked co-lending." },
    ],
    questions: ["Volume processed through the rail", "Dependence on regulatory stance on co-lending"],
  },
  {
    name: "KiranaCredit", subsectors: ["MSME lending"], models: ["B2B2C"], year: 2023, city: "Jaipur", stage: "Seed",
    description: "Inventory credit for neighbourhood retailers through distributors.",
    product: "Short-tenure inventory credit offered to kirana stores at the point of ordering from distributors.",
    customer: "Kirana stores reached through distributors", market: "Retailer inventory finance",
    differentiators: ["Underwriting from distributor order history"],
    founders: [{ name: "Devika Shekhawat", role: "Founder & CEO", background: "Sales and distribution manager at a consumer goods company", years: 6, domains: ["Supply chain finance"], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 1_100_000, ago: 120, investors: [DECCAN, SAFFRON] }],
    signals: [
      { type: "expansion", ago: 15, title: "Expanded to two new cities", detail: "Company post announces launches in Indore and Kota." },
      { type: "customer", ago: 47, title: "Distributor network growing", detail: "Company states that more distributors joined this quarter; no count given.", evidence: "weak" },
    ],
    questions: ["Loss rates by vintage", "Which regulated lender holds the loan book?"],
  },
  {
    name: "InvoiceSetu", subsectors: ["Supply chain finance", "MSME lending"], models: ["B2B", "Marketplace"], year: 2022, city: "Ahmedabad", stage: "Series A",
    description: "Invoice discounting marketplace connecting small suppliers with financiers.",
    product: "A marketplace where verified invoices from small suppliers are discounted by institutional financiers.",
    customer: "MSME suppliers and financiers", market: "Invoice financing",
    differentiators: ["Anchor ERP integrations for invoice verification"],
    founders: [{ name: "Harsh Patel", role: "Co-founder & CEO", background: "Trade finance relationship manager at a bank", years: 8, domains: ["Supply chain finance", "MSME lending"], tags: ["Banking"] }],
    rounds: [
      { round: "Seed", usd: 2_000_000, ago: 700, investors: [NEEM] },
      { round: "Series A", usd: 9_000_000, ago: 160, investors: [KINDLE, NEEM] },
    ],
    signals: [{ type: "partnership", ago: 52, title: "Anchor integration with a manufacturer", detail: "Integration with an unnamed auto-components manufacturer announced." }],
    questions: ["Take rate and funding concentration"],
  },
  {
    name: "UdyamScore", subsectors: ["Credit infrastructure", "MSME lending"], models: ["B2B", "API"], year: 2025, city: "Chennai", stage: "Pre-seed",
    description: "Alternative-data credit scores for new-to-credit micro enterprises.",
    product: "A scoring API using utility, digital payment and registration data for new-to-credit businesses.",
    customer: "Microfinance institutions and fintech lenders", market: "Alternative credit scoring",
    differentiators: ["Consent-based data collection built around account aggregator flows"],
    founders: [
      { name: "Lakshmi Venkatesan", role: "Co-founder & CEO", background: "Credit analyst at a microfinance institution", years: 5, domains: ["MSME lending", "Credit infrastructure"], tags: ["Operator"] },
      { name: "Imran Shaikh", role: "Co-founder", background: "Data engineer at a payments company", years: 4, domains: ["Payments"], tags: ["Technical"] },
    ],
    rounds: [{ round: "Pre-seed", usd: 300_000, ago: 49, investors: [SAFFRON] }],
    signals: [
      { type: "product_launch", ago: 9, title: "Launched scoring API in beta", detail: "Beta release of the scoring API announced on the company site." },
      { type: "hiring", ago: 29, title: "First risk hires open", detail: "Two openings: credit risk analyst and integration engineer." },
    ],
    questions: ["Back-testing results versus bureau scores", "No named pilot lenders yet"],
  },
  {
    name: "TradeTrellis", subsectors: ["Supply chain finance"], models: ["B2B", "SaaS"], year: 2024, city: "Delhi", stage: "Seed",
    description: "Working-capital programmes for mid-market supply chains.",
    product: "Software for anchors to run dealer and vendor finance programmes with multiple lenders.",
    customer: "Mid-market manufacturers", market: "Supply chain finance software",
    differentiators: ["Multi-lender programme setup in one workflow"],
    founders: [{ name: "Nikhil Bansal", role: "Founder & CEO", background: "Consultant on working-capital programmes", years: 4, domains: ["Supply chain finance"], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 1_600_000, ago: 210, investors: [DECCAN] }],
    signals: [
      { type: "senior_hire", ago: 63, title: "Appointed a chief business officer", detail: "A chief business officer with trade finance experience joined." },
      { type: "risk", ago: 40, negative: true, title: "A previously announced pilot has not been updated", detail: "No public update on the pilot announced earlier in the year.", evidence: "weak" },
    ],
    questions: ["Status of the announced pilot"],
  },
  {
    name: "CashLattice", subsectors: ["Banking infrastructure", "Credit infrastructure"], models: ["B2B", "API"], year: 2023, city: "Bengaluru", stage: "Seed",
    description: "Account aggregator data pipes for lenders.",
    product: "APIs that fetch, normalise and categorise consented financial data for lending decisions.",
    customer: "Digital lenders", market: "Financial data infrastructure",
    differentiators: ["Categorisation tuned to business current accounts"],
    founders: [
      { name: "Siddharth Jain", role: "Co-founder & CTO", background: "Platform engineer at a banking API company", years: 6, domains: ["Banking infrastructure", "Credit infrastructure"], tags: ["Technical"] },
      { name: "Ritu Ghosh", role: "Co-founder & CEO", background: "Business development at a software company", years: 5, domains: [], tags: [] },
    ],
    rounds: [{ round: "Seed", usd: 2_000_000, ago: 330, investors: [MONSOON] }],
    signals: [
      { type: "product_launch", ago: 31, title: "Released business-account categorisation", detail: "New categorisation engine for current accounts announced." },
      { type: "hiring", ago: 66, title: "Hiring integration engineers", detail: "Three integration roles listed." },
    ],
    questions: ["Differentiation against larger data providers"],
  },
  {
    name: "VyaparLine", subsectors: ["MSME lending"], models: ["B2B2C", "API"], year: 2024, city: "Indore", stage: "Pre-seed",
    description: "Embedded credit lines for merchants inside business software.",
    product: "Embedded working-capital lines offered within billing and inventory software.",
    customer: "Merchants using partner software", market: "Embedded MSME credit",
    differentiators: ["Draw-down credit line embedded in billing workflows"],
    founders: [{ name: "Aman Tiwari", role: "Founder", years: undefined }],
    rounds: [],
    signals: [{ type: "partnership", ago: 82, title: "Billing software integration announced", detail: "Integration with an unnamed billing software vendor." }],
    questions: ["Founder background could not be verified", "Funding status unknown", "Lending partner not disclosed"],
  },
  {
    name: "CollectWise", subsectors: ["Credit infrastructure"], models: ["B2B", "SaaS"], year: 2022, city: "Noida", stage: "Seed",
    description: "Collections software for lenders with field and digital workflows.",
    product: "Collections management covering digital reminders, field visits and settlement tracking.",
    customer: "NBFCs and microfinance institutions", market: "Loan collections software",
    differentiators: ["Compliance guardrails on contact timing and scripts"],
    founders: [{ name: "Gaurav Chauhan", role: "Founder & CEO", background: "Headed collections operations at an NBFC", years: 10, domains: ["Credit infrastructure", "MSME lending"], tags: ["Operator", "Repeat founder"] }],
    rounds: [{ round: "Seed", usd: 900_000, ago: 520, investors: [NEEM] }],
    signals: [{ type: "revenue", ago: 140, title: "Company reports recurring revenue growth", detail: "A founder interview mentions revenue growth without figures.", evidence: "weak" }],
    questions: ["No recent funding disclosed", "Revenue figures not disclosed"],
  },
  {
    name: "RuralRail", subsectors: ["Agri finance", "MSME lending"], models: ["B2B2C"], year: 2023, city: "Nagpur", stage: "Seed",
    description: "Credit access for farmer producer organisations and rural enterprises.",
    product: "Underwriting and servicing for loans to farmer producer organisations, funded by partner lenders.",
    customer: "Farmer producer organisations", market: "Rural enterprise credit",
    differentiators: ["Crop-cycle aligned repayment schedules"],
    founders: [{ name: "Pooja Wankhede", role: "Co-founder & CEO", background: "Programme manager in agricultural lending", years: 7, domains: ["Agri finance", "MSME lending"], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 1_300_000, ago: 88, investors: [DECCAN] }],
    signals: [
      { type: "partnership", ago: 16, title: "Lending partnership with a small finance bank", detail: "Partnership with a small finance bank (unnamed) announced." },
      { type: "expansion", ago: 51, title: "Entered a second state", detail: "Operations announced in Madhya Pradesh." },
    ],
    questions: ["Seasonality of repayments", "Monsoon-linked portfolio risk"],
  },
  {
    name: "GSTSignal", subsectors: ["Regtech", "Credit infrastructure"], models: ["B2B", "API"], year: 2024, city: "Surat", stage: "Pre-seed",
    description: "GST-based business verification for lenders and procurement teams.",
    product: "Verification and filing-health checks on businesses using GST data.",
    customer: "Lenders and procurement teams", market: "Business verification",
    differentiators: ["Filing-health history in a single API response"],
    founders: [{ name: "Jinal Shah", role: "Founder & CEO", background: "Tax technology consultant", years: 3, domains: ["Regtech", "Accounting & finance ops"], tags: ["Operator", "Technical"] }],
    rounds: [],
    signals: [{ type: "product_launch", ago: 22, title: "Public API documentation released", detail: "Developer documentation for the verification API went live." }],
    questions: ["Paying customers not disclosed", "Durability of data access"],
  },
  {
    name: "LendLens", subsectors: ["Fraud & risk", "Credit infrastructure"], models: ["B2B"], year: null, city: "Kolkata", stage: "Unknown",
    description: "Document fraud checks for loan applications.",
    product: "Detects tampered bank statements and financial documents in loan applications.",
    customer: "Lending operations teams", market: "Application fraud detection",
    differentiators: [],
    founders: [],
    rounds: [],
    signals: [{ type: "media", ago: null, title: "Mentioned in a startup roundup", detail: "Listed in an undated roundup of risk startups.", evidence: "weak" }],
    questions: ["Founding year, founders and funding are not publicly available"],
  },
  {
    name: "PaisaPath", subsectors: ["Consumer lending"], models: ["B2C"], year: 2023, city: "Mumbai", stage: "Seed",
    description: "Small-ticket personal loans for salaried first-time borrowers.",
    product: "A mobile app offering small personal loans through a partner NBFC.",
    customer: "First-time salaried borrowers", market: "Consumer credit",
    differentiators: ["Employer-verified income checks"],
    founders: [{ name: "Tanvi Joshi", role: "Founder & CEO", background: "Growth lead at a consumer app", years: 5, domains: [], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 3_000_000, ago: 45, investors: [KINDLE] }],
    signals: [
      { type: "customer", ago: 28, title: "Company claims rapid user growth", detail: "App store description claims strong user growth; no audited figure.", evidence: "weak" },
      { type: "hiring", ago: 19, title: "Hiring across marketing and collections", detail: "Eight openings listed." },
      { type: "risk", ago: 35, negative: true, title: "Unsecured lending regulatory exposure", detail: "Trade press notes tighter rules for unsecured small-ticket loans.", evidence: "inference" },
    ],
    questions: ["Unit economics after credit losses"],
  },
  {
    name: "SureNest", subsectors: ["Insurtech"], models: ["B2B2C"], year: 2023, city: "Bengaluru", stage: "Seed",
    description: "Embedded insurance for small merchants and gig workers.",
    product: "APIs for platforms to offer shop, health and accident cover from partner insurers.",
    customer: "Digital platforms", market: "Embedded insurance",
    differentiators: ["Claims initiation inside partner apps"],
    founders: [{ name: "Neha Kapoor", role: "Co-founder & CEO", background: "Product lead at an insurer", years: 6, domains: ["Insurtech"], tags: ["Operator"] }],
    rounds: [{ round: "Seed", usd: 2_200_000, ago: 66, investors: [MONSOON, KINDLE] }],
    signals: [
      { type: "partnership", ago: 14, title: "Platform partnership announced", detail: "Partnership with an unnamed logistics platform." },
      { type: "hiring", ago: 31, title: "Hiring claims and integration roles", detail: "Five openings listed." },
    ],
    questions: ["Attach rates and claims ratio"],
  },
  {
    name: "NidhiGraph", subsectors: ["Wealthtech"], models: ["B2C", "SaaS"], year: 2024, city: "Pune", stage: "Pre-seed",
    description: "Portfolio insights for first-time investors.",
    product: "An app that consolidates holdings and explains portfolio risk in plain language.",
    customer: "Retail investors", market: "Retail wealth tools",
    differentiators: ["Plain-language risk explanations"],
    founders: [{ name: "Aditya Kale", role: "Founder", background: "Equity research associate", years: 3, domains: ["Wealthtech"], tags: [] }],
    rounds: [{ round: "Pre-seed", usd: 250_000, ago: 200, investors: [SAFFRON] }],
    signals: [{ type: "product_launch", ago: 60, title: "iOS app released", detail: "The iOS version was released." }],
    questions: ["Advisory registration status"],
  },
  {
    name: "SettleGrid", subsectors: ["Payments"], models: ["B2B", "API"], year: 2021, city: "Bengaluru", stage: "Series A",
    description: "Split settlement and payout orchestration for marketplaces.",
    product: "Payment splitting and vendor payout APIs for online marketplaces.",
    customer: "Marketplaces", market: "Payment orchestration",
    differentiators: ["Rules engine for multi-party settlement"],
    founders: [{ name: "Rahul Verma", role: "Co-founder & CEO", background: "Engineering manager at a payment gateway", years: 8, domains: ["Payments"], tags: ["Technical"] }],
    rounds: [{ round: "Series A", usd: 7_500_000, ago: 250, investors: [KINDLE, MONSOON] }],
    signals: [
      { type: "expansion", ago: 34, title: "Added cross-border payouts", detail: "Announced support for cross-border vendor payouts." },
      { type: "hiring", ago: 48, title: "Hiring compliance leads", detail: "Compliance openings listed." },
    ],
    questions: ["Pricing pressure from larger gateways"],
  },
  {
    name: "RemitHarbor", subsectors: ["Cross-border payments"], models: ["B2B"], year: 2024, city: "Kochi", stage: "Seed",
    description: "Export collections for small Indian businesses.",
    product: "Multi-currency collection accounts and compliance documents for small exporters, via licensed partners.",
    customer: "Small exporters and freelancers", market: "Export payments",
    differentiators: ["Automated export documentation"],
    founders: [{ name: "Joseph Mathew", role: "Founder & CEO", background: "Forex operations at a bank", years: 9, domains: ["Cross-border payments", "Banking infrastructure"], tags: ["Banking"] }],
    rounds: [{ round: "Seed", usd: 1_700_000, ago: 31, investors: [BANYAN, DECCAN] }],
    signals: [
      { type: "customer", ago: 11, title: "Exporter onboarding opened", detail: "Waitlist moved to open onboarding." },
      { type: "senior_hire", ago: 25, title: "Hired a compliance head", detail: "A compliance head joined from the banking sector." },
    ],
    questions: ["Licensing path and partner dependence"],
  },
  {
    name: "ComplyKosh", subsectors: ["Regtech"], models: ["B2B", "SaaS"], year: 2022, city: "Hyderabad", stage: "Pre-seed",
    description: "Regulatory change tracking for non-bank lenders.",
    product: "Tracks regulatory circulars and maps them to internal controls and tasks.",
    customer: "Compliance teams at NBFCs", market: "Compliance software",
    differentiators: ["Circular-to-control mapping library"],
    founders: [{ name: "Shreya Reddy", role: "Founder & CEO", background: "Compliance officer at an NBFC", years: 6, domains: ["Regtech", "Credit infrastructure"], tags: ["Operator"] }],
    rounds: [{ round: "Pre-seed", usd: null, ago: 380, investors: [SAFFRON] }],
    signals: [{ type: "regulatory", ago: 130, title: "Published an NBFC compliance guide", detail: "A guide to recent circulars was published.", evidence: "weak" }],
    questions: ["Round size not disclosed", "Customer count unknown"],
  },
  {
    name: "KhataPilot", subsectors: ["Accounting & finance ops", "MSME lending"], models: ["B2C", "SaaS"], year: 2021, city: "Lucknow", stage: "Seed",
    description: "Digital ledger for micro merchants with credit referrals.",
    product: "A bookkeeping app for micro merchants that refers eligible users to lenders.",
    customer: "Micro merchants", market: "Merchant bookkeeping",
    differentiators: ["Offline-first Hindi interface"],
    founders: [{ name: "Saurabh Mishra", role: "Founder", background: "Marketing manager at a telecom company", years: 7, domains: [], tags: [] }],
    rounds: [{ round: "Seed", usd: 800_000, ago: 640, investors: [NEEM] }],
    signals: [{ type: "risk", ago: 75, negative: true, title: "Leadership departure reported", detail: "A co-founder departure was reported by trade press." }],
    questions: ["Monetisation beyond referrals", "Impact of the reported leadership change"],
  },
];
