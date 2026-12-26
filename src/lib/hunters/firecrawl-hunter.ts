import { evaluateMoroccanAuthenticity } from "@/lib/hunters/authenticity-gatekeeper";
import { classifyCategory, enrichCraftModel } from "@/lib/hunters/craft-analyst";
import type {
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  RejectedItemAudit,
  SourceChannel,
} from "@/types/soukpulse";

export interface FirecrawlHunterResult {
  enabled: boolean;
  models: CraftModel[];
  rejectedAudit: RejectedItemAudit[];
  logs: AgentLogEntry[];
  succeededSources: number;
  totalSources: number;
}

interface FirecrawlSearchItem {
  url?: string;
  title?: string;
  description?: string;
  markdown?: string;
  metadata?: {
    title?: string;
    description?: string;
    ogImage?: string;
    image?: string;
    sourceURL?: string;
  };
}

interface FirecrawlSearchResponse {
  success?: boolean;
  data?:
    | FirecrawlSearchItem[]
    | {
        web?: FirecrawlSearchItem[];
        news?: FirecrawlSearchItem[];
      };
  error?: string;
}

const FIRECRAWL_TIMEOUT_MS = 18_000;

function makeLog(
  level: AgentLogEntry["level"],
  message: string,
  source = "Firecrawl Deep-Web",
  itemsFound?: number,
): AgentLogEntry {
  return {
    id: `log-firecrawl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId: "salon-hunter",
    agentName: "Trade Salon Scout",
    level,
    message,
    source,
    itemsFound,
  };
}

function makeGatekeeperLog(message: string, source: string): AgentLogEntry {
  return {
    id: `log-fc-gate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId: "authenticity-gatekeeper",
    agentName: "Maâlem Authenticity Gatekeeper",
    level: "warn",
    message,
    source,
  };
}

function isValidProductImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes("images.unsplash.com")) return false;
  if (/(logo|favicon|icon|sprite|avatar|banner-bg|placeholder|pixel|1x1)/i.test(lower)) return false;
  const cleanPath = lower.split("?")[0];
  if (cleanPath.endsWith(".heic") || cleanPath.endsWith(".svg") || cleanPath.endsWith(".gif")) {
    return false;
  }
  return /\.(jpe?g|png|webp)$/i.test(cleanPath) || lower.includes("/cdn/shop/") || lower.includes("/uploads/");
}

function extractImageFromItem(item: FirecrawlSearchItem): string | null {
  const candidates: Array<string | undefined> = [
    item.metadata?.ogImage,
    item.metadata?.image,
  ];

  if (item.markdown) {
    const mdImgRegex = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;
    let match: RegExpExecArray | null = mdImgRegex.exec(item.markdown);
    let count = 0;
    while (match && count < 6) {
      candidates.push(match[1]);
      count += 1;
      match = mdImgRegex.exec(item.markdown);
    }
  }

  for (const candidate of candidates) {
    if (isValidProductImageUrl(candidate)) {
      return candidate!.trim();
    }
  }

  return null;
}

function extractPriceUsd(text: string): number | null {
  // Match EUR, USD, GBP prices like €145, $220, £180, 145 €, 220 USD
  const eurMatch = text.match(/(?:€\s*|EUR\s*)(\d{2,4}(?:[.,]\d{2})?)|(\d{2,4}(?:[.,]\d{2})?)\s*(?:€|EUR)/i);
  if (eurMatch) {
    const raw = Number.parseFloat((eurMatch[1] || eurMatch[2]).replace(",", "."));
    if (Number.isFinite(raw) && raw >= 12 && raw <= 4000) return Math.round(raw * 1.08);
  }
  const usdMatch = text.match(/(?:\$\s*|USD\s*)(\d{2,4}(?:[.,]\d{2})?)/i);
  if (usdMatch) {
    const raw = Number.parseFloat(usdMatch[1].replace(",", "."));
    if (Number.isFinite(raw) && raw >= 12 && raw <= 4000) return Math.round(raw);
  }
  const gbpMatch = text.match(/(?:£\s*|GBP\s*)(\d{2,4}(?:[.,]\d{2})?)/i);
  if (gbpMatch) {
    const raw = Number.parseFloat(gbpMatch[1].replace(",", "."));
    if (Number.isFinite(raw) && raw >= 12 && raw <= 4000) return Math.round(raw * 1.27);
  }
  return null;
}

function inferChannelAndBadge(domain: string, text: string): {
  sourceChannel: SourceChannel;
  salonBadge?: string;
} {
  const lower = `${domain} ${text}`.toLowerCase();
  if (lower.includes("nynow") || lower.includes("ny now")) {
    return { sourceChannel: "trade-salon", salonBadge: "NY NOW Firecrawl" };
  }
  if (lower.includes("whosnext") || lower.includes("who's next")) {
    return { sourceChannel: "trade-salon", salonBadge: "Who's Next Paris" };
  }
  if (lower.includes("maison-objet") || lower.includes("maison&objet")) {
    return { sourceChannel: "trade-salon", salonBadge: "Maison&Objet Paris" };
  }
  if (lower.includes("faire.com") || lower.includes("ankorstore")) {
    return { sourceChannel: "faire-wholesale", salonBadge: "Wholesale Outlier" };
  }
  return { sourceChannel: "outlier-website", salonBadge: "Firecrawl Deep-Web" };
}

function domainToBrandName(domain: string): string {
  const clean = domain.replace(/^www\./i, "").split(".")[0] || "Moroccan Atelier";
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function buildSearchQueries(focusQuery?: string, category?: CraftCategoryId | "all"): Array<{ label: string; query: string }> {
  if (focusQuery && focusQuery.trim().length > 0) {
    return [
      {
        label: `Custom Firecrawl Mission: ${focusQuery.trim()}`,
        query: `handmade Moroccan ${focusQuery.trim()} craft artisanat (product OR collection OR "NY NOW" OR "Who's Next" OR Faire OR Ankorstore)`,
      },
    ];
  }

  if (category && category !== "all") {
    const categoryQueryMap: Record<CraftCategoryId, string> = {
      "cuivre-lamps": `handmade Moroccan brass pendant OR hammered copper wall sconce OR cuivre lamp (atelier OR Faire OR Ankorstore OR "Maison&Objet")`,
      "raffia-lamps": `handmade Moroccan raffia pendant OR fringed doum palm lamp OR "suspension raphia" (atelier OR Faire OR Ankorstore)`,
      rugs: `handmade Moroccan Beni Ourain OR Azilal OR Boujad wool rug ("NY NOW" OR "Maison&Objet" OR Marrakech atelier)`,
      tabourets: `handmade Moroccan beldi tabouret wood palm stool OR leather pouf ("Maison&Objet" OR Faire OR Ankorstore)`,
      "leather-bags-belts": `handmade Moroccan Fes leather belt OR braided leather bag OR maroquinerie ("Who's Next" OR Faire OR Ankorstore)`,
      babouches: `handmade Moroccan leather babouche slippers Marrakech Fes ("Who's Next" OR Kessy Beldi OR Faire)`,
      ceramics: `handmade Moroccan Tamegroute green pottery OR Fez Safi ceramic vase ("Maison&Objet" OR "NY NOW" OR Faire)`,
      "home-decor": `handmade Moroccan Beldi blown glass OR hammered brass mirror OR doum basket (Faire OR Ankorstore OR "NY NOW")`,
    };
    return [{ label: `Firecrawl Category Radar (${category})`, query: categoryQueryMap[category] }];
  }

  // Credit-smart default: 2 high-leverage queries covering salons + protected Moroccan outliers
  return [
    {
      label: "Salons & Lighting Outliers (NY NOW / Maison&Objet / Ankorstore)",
      query: `handmade Moroccan raffia lamp OR pierced brass pendant OR cuivre sconce ("NY NOW" OR "Maison&Objet" OR Ankorstore OR Faire OR "Arte Marruecos")`,
    },
    {
      label: "Paris Fashion & Beldi Outliers (Who's Next / Kessy Beldi)",
      query: `handmade Moroccan leather babouche OR braided leather belt OR beldi tabouret ("Who's Next" OR "Kessy Beldi" OR Ankorstore OR Faire)`,
    },
  ];
}

export async function runFirecrawlHunter(options?: {
  focusQuery?: string;
  category?: CraftCategoryId | "all";
}): Promise<FirecrawlHunterResult> {
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();

  if (!apiKey) {
    return {
      enabled: false,
      models: [],
      rejectedAudit: [],
      logs: [
        makeLog(
          "info",
          "Firecrawl Deep-Web & Salon Extractor in standby — 25 direct Moroccan JSON feeds remain 100% active at $0. Add FIRECRAWL_API_KEY in Vercel to unlock JS salon & protected boutique crawling.",
        ),
      ],
      succeededSources: 0,
      totalSources: 0,
    };
  }

  const queries = buildSearchQueries(options?.focusQuery, options?.category);
  const logs: AgentLogEntry[] = [];
  const models: CraftModel[] = [];
  const rejectedAudit: RejectedItemAudit[] = [];
  let succeededSources = 0;
  const nowIso = new Date().toISOString();

  logs.push(
    makeLog(
      "signal",
      `Firecrawl Deep-Web Hunter active — executing ${queries.length} JS-rendered salon & protected boutique search mission${queries.length > 1 ? "s" : ""}.`,
    ),
  );

  await Promise.all(
    queries.map(async (target) => {
      try {
        const res = await fetch("https://api.firecrawl.dev/v2/search", {
          method: "POST",
          signal: AbortSignal.timeout(FIRECRAWL_TIMEOUT_MS),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            query: target.query,
            limit: 5,
            scrapeOptions: {
              formats: ["markdown"],
              onlyMainContent: true,
            },
          }),
        });

        if (!res.ok) {
          logs.push(makeLog("warn", `Firecrawl v2 query "${target.label}" returned HTTP ${res.status}.`, target.label));
          return;
        }

        const payload = (await res.json()) as FirecrawlSearchResponse;
        const items = Array.isArray(payload.data)
          ? payload.data
          : [...(payload.data?.web ?? []), ...(payload.data?.news ?? [])];
        succeededSources += 1;

        let verifiedInQuery = 0;

        for (const item of items) {
          const rawUrl = item.url || item.metadata?.sourceURL;
          const url = rawUrl ? rawUrl.replace(/[?&]srsltid=[^&]+/i, "") : undefined;
          const title = (item.title || item.metadata?.title || "").replace(/\s*[|–—-]\s*[^|–—-]+$/, "").trim();
          if (!url || !title || title.length < 4) continue;

          const imageUrl = extractImageFromItem(item);
          if (!imageUrl) continue;

          let domain = "moroccan-outlier.com";
          try {
            domain = new URL(url).hostname.replace(/^www\./i, "");
          } catch {
            // keep default
          }

          const description = (item.description || item.metadata?.description || item.markdown || "").slice(0, 600);
          const sourceName = domainToBrandName(domain);
          const category =
            options?.category && options.category !== "all"
              ? options.category
              : classifyCategory(title, "", [], description);

          const auth = evaluateMoroccanAuthenticity({
            title,
            subtitle: description.slice(0, 140),
            description,
            sourceName,
            sourceDomain: domain,
            category,
            imageUrl,
          });

          if (!auth.accepted) {
            rejectedAudit.push({
              title,
              sourceName: `${sourceName} (Firecrawl)`,
              reason: auth.reason,
              rejectedAt: nowIso,
            });
            logs.push(
              makeGatekeeperLog(`Blocked Firecrawl result "${title}" (${sourceName}): ${auth.reason}`, sourceName),
            );
            continue;
          }

          const { sourceChannel, salonBadge } = inferChannelAndBadge(domain, `${title} ${description}`);
          const priceUsd = extractPriceUsd(`${title} ${description}`);
          const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);

          const enriched = enrichCraftModel({
            id: `firecrawl-${domain.replace(/[^a-z0-9]/g, "")}-${slug}`,
            title,
            description,
            sourceName,
            sourceDomain: domain,
            sourceChannel,
            sourceUrl: url,
            imageUrl,
            priceUsd,
            discoveredAt: nowIso,
            isLiveHunted: true,
            salonBadge,
            huntedBy: "salon-hunter",
            categoryOverride: category,
          });

          models.push({
            ...enriched,
            authenticityScore: auth.score,
            authenticityReason: `${auth.reason} · Extracted live via Firecrawl Deep-Web`,
          });
          verifiedInQuery += 1;
        }

        logs.push(
          makeLog(
            "success",
            `Firecrawl "${target.label}": scanned ${items.length} pages → ${verifiedInQuery} verified Moroccan craft pieces extracted.`,
            target.label,
            verifiedInQuery,
          ),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Firecrawl timeout";
        logs.push(makeLog("warn", `Firecrawl "${target.label}" skipped (${msg}).`, target.label));
      }
    }),
  );

  return {
    enabled: true,
    models,
    rejectedAudit,
    logs,
    succeededSources,
    totalSources: queries.length,
  };
}
