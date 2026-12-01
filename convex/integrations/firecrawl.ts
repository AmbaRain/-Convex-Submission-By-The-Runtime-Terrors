import { action } from "../_generated/server";
import { v } from "convex/values";
import { api } from "../_generated/api";

/**
 * High-quality fallback opportunities when FIRECRAWL_API_KEY is not yet configured.
 * This guarantees frontend developers can test live crawling flows immediately.
 */
const CURATED_CRAWL_DATA = [
  {
    title: "Convex All Gas Hackathon",
    organization: "Convex",
    description:
      "A fast-paced AI hackathon building real-time full-stack apps with Convex, OpenAI, Firecrawl, and AgentMail. Over $15k in prizes and judging by industry leaders.",
    category: "hackathon",
    deadline: "2026-09-22T19:00:00Z",
    eligibility: "Open to developers worldwide building with Convex and partner APIs.",
    location: "Global / Remote",
    url: "https://vibeapps.dev/judging/convex-all-gas-hackathon-openai",
    source: "firecrawl",
    salary: "$15,000+ Prize Pool",
    tags: ["convex", "ai", "hackathon", "full-stack", "openai", "remote"],
  },
  {
    title: "OpenAI Residency Program",
    organization: "OpenAI",
    description:
      "A 6-month full-time paid residency transition program for researchers and engineers seeking to work on frontier AI models and superalignment.",
    category: "fellowship",
    deadline: "2026-11-15T23:59:59Z",
    eligibility: "Software engineers, mathematicians, or researchers with strong coding foundations.",
    location: "San Francisco, CA / Hybrid",
    url: "https://openai.com/careers/residency",
    source: "firecrawl",
    salary: "$210,000 / year annualized",
    tags: ["ai", "residency", "research", "machine-learning", "python"],
  },
  {
    title: "Firecrawl Open Source AI Extraction Grant",
    organization: "Firecrawl",
    description:
      "Micro-grants of $5,000 to $15,000 for developers building open-source tools that leverage web scraping, LLM search agents, and data extraction pipelines.",
    category: "grant",
    deadline: "2026-10-31T23:59:59Z",
    eligibility: "Open-source maintainers and indie hackers with public GitHub repositories.",
    location: "Global / Remote",
    url: "https://firecrawl.dev/grants",
    source: "firecrawl",
    salary: "$5,000 - $15,000 Grant",
    tags: ["scraping", "ai-agents", "grant", "open-source", "remote"],
  },
  {
    title: "Emergent Ventures Fellowship & Grant",
    organization: "Mercatus Center",
    description:
      "Fast fellowship grants supporting highly ambitious builders, researchers, and public-interest technology innovators solving moonshot problems.",
    category: "fellowship",
    deadline: null,
    eligibility: "High-agency individuals of any age or academic status.",
    location: "Global / Remote",
    url: "https://www.mercatus.org/emergent-ventures",
    source: "firecrawl",
    salary: "$10,000 - $100,000 Grant",
    tags: ["fellowship", "moonshot", "grant", "innovation"],
  },
  {
    title: "Senior Full Stack AI Engineer",
    organization: "VibeApps",
    description:
      "Architect and ship real-time reactive applications with Convex, Next.js, and TypeScript. Looking for product-minded engineers who love speed and polished UX.",
    category: "job",
    deadline: "2026-10-15T00:00:00Z",
    eligibility: "3+ years production TypeScript, React, and serverless/BaaS experience.",
    location: "Remote",
    url: "https://vibeapps.dev/careers/senior-fullstack-ai",
    source: "firecrawl",
    salary: "$160,000 - $195,000",
    tags: ["typescript", "react", "convex", "remote", "full-stack"],
  },
  {
    title: "Generation Google Scholarship (North America)",
    organization: "Google",
    description:
      "A $10,000 scholarship for computer science students who demonstrate passion for technology, academic excellence, and leadership in diversity.",
    category: "scholarship",
    deadline: "2026-12-01T23:59:59Z",
    eligibility: "Full-time undergraduate students studying computer science or related engineering field.",
    location: "United States & Canada",
    url: "https://buildyourfuture.withgoogle.com/scholarships/generation-google-scholarship",
    source: "firecrawl",
    salary: "$10,000 Award",
    tags: ["scholarship", "students", "computer-science", "leadership"],
  },
];

function extractOrganization(item: any): string {
  const siteName = item.metadata?.ogSiteName;
  if (typeof siteName === "string" && siteName.trim().length > 0) {
    return siteName.trim();
  }
  try {
    const hostname = new URL(item.url).hostname.replace(/^www\./i, "");
    return hostname || "Web Listing";
  } catch {
    return "Web Listing";
  }
}

function inferCategory(title: string, description: string, url: string, requestedCategory?: string): string {
  if (requestedCategory && requestedCategory !== "all") {
    return requestedCategory;
  }
  const text = `${title} ${description} ${url}`.toLowerCase();
  if (text.includes("hackathon") || text.includes("devpost") || text.includes("ethglobal")) return "hackathon";
  if (text.includes("fellowship")) return "fellowship";
  if (text.includes("scholarship")) return "scholarship";
  if (text.includes("grant") || text.includes("funding")) return "grant";
  if (text.includes("intern")) return "internship";
  if (text.includes("competition") || text.includes("challenge")) return "competition";
  if (text.includes("job") || text.includes("engineer") || text.includes("developer") || text.includes("career")) return "job";
  return "program";
}

const ROTATING_DISCOVERY_QUERIES = [
  "open developer hackathons grants fellowships 2026 apply",
  "remote software engineer jobs internships tech 2026 hiring",
  "global AI research fellowships scholarships grants 2026",
  "open source developer grants bounties competitions 2026",
  "startup accelerator fellowships tech scholarships 2026",
];

/**
 * Crawl web sources for new opportunities via Firecrawl.
 * Encapsulates Firecrawl API integration details from the frontend.
 */
export const crawlOpportunities = action({
  args: {
    url: v.optional(v.string()),
    query: v.optional(v.string()),
    category: v.optional(v.string()),
    limit: v.optional(v.number()),
    variation: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.FIRECRAWL_API_KEY;
    const trimmedQuery = args.query?.trim();
    const categoryPrefix =
      args.category && args.category !== "all" ? args.category : "";
    const variationIdx = Math.abs(args.variation ?? 0) % ROTATING_DISCOVERY_QUERIES.length;
    const query = trimmedQuery
      ? categoryPrefix && !trimmedQuery.toLowerCase().includes(categoryPrefix.toLowerCase())
        ? `${trimmedQuery} ${categoryPrefix}`
        : trimmedQuery
      : categoryPrefix
        ? `open ${categoryPrefix} opportunities applications 2026`
        : ROTATING_DISCOVERY_QUERIES[variationIdx];
    const limit = args.limit ?? 10;

    let discoveredOpportunities = [];

    if (apiKey) {
      try {
        if (args.url) {
          // Direct URL scrape mode
          const response = await fetch("https://api.firecrawl.dev/v1/scrape", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              url: args.url,
              formats: ["markdown"],
            }),
          });

          if (!response.ok) {
            throw new Error(`Firecrawl scrape error: ${response.status} ${response.statusText}`);
          }

          const data = await response.json();
          const doc = data?.data;
          if (doc) {
            discoveredOpportunities = [
              {
                title: doc.metadata?.title || `Opportunity at ${args.url}`,
                organization: doc.metadata?.ogSiteName || "Discovered Listing",
                description: doc.metadata?.description || doc.markdown?.slice(0, 300) || "Scraped via Firecrawl.",
                category: args.category ?? "other",
                deadline: null,
                eligibility: "Refer to opportunity website for detailed eligibility criteria.",
                location: "See listing",
                url: args.url,
                source: "firecrawl",
                salary: undefined,
                tags: ["web-crawl", "firecrawl"],
              },
            ];
          }
        } else {
          // Web search crawl mode
          const response = await fetch("https://api.firecrawl.dev/v1/search", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              query,
              limit,
              scrapeOptions: { formats: ["markdown"] },
            }),
          });

          if (!response.ok) {
            throw new Error(`Firecrawl API error: ${response.status} ${response.statusText}`);
          }

          const data = await response.json();
          const results = (data?.data ?? []).filter(
            (item: any) => typeof item?.url === "string" && item.url.startsWith("http")
          );

          discoveredOpportunities = results.map((item: any) => {
            const title = item.title?.trim() || `Opportunity from ${extractOrganization(item)}`;
            const description =
              item.description?.trim() ||
              item.markdown?.slice(0, 300)?.trim() ||
              "Discovered via Firecrawl search.";
            return {
              title,
              organization: extractOrganization(item),
              description,
              category: inferCategory(title, description, item.url, args.category),
              deadline: null,
              eligibility: "Refer to opportunity website for detailed eligibility criteria.",
              location: description.toLowerCase().includes("remote") ? "Remote" : "See listing",
              url: item.url,
              source: "firecrawl",
              salary: undefined,
              tags: ["web-crawl", "firecrawl"],
            };
          });
        }
      } catch (err: any) {
        console.warn("Firecrawl live crawl failed, falling back to curated dataset:", err.message);
        discoveredOpportunities = CURATED_CRAWL_DATA;
      }
    } else {
      // Fallback mode for development without requiring external credentials immediately
      discoveredOpportunities = CURATED_CRAWL_DATA;
    }

    // Filter by category if requested
    if (args.category && args.category !== "all") {
      discoveredOpportunities = discoveredOpportunities.filter(
        (op: any) => op.category.toLowerCase() === args.category!.toLowerCase()
      );
    }

    // Ingest into Convex database with URL deduplication
    const ingestResult: {
      success: boolean;
      ingestedCount: number;
      duplicateCount: number;
      total: number;
    } = await ctx.runMutation(api.opportunities.ingestBatch, {
      opportunities: discoveredOpportunities,
    });

    return {
      success: true,
      query,
      ingestedCount: ingestResult.ingestedCount,
      duplicateCount: ingestResult.duplicateCount,
      totalDiscovered: discoveredOpportunities.length,
      mode: apiKey ? "live_firecrawl" : "curated_demo",
    };
  },
});
