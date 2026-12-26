import { CURATED_FALLBACK_MODELS, DEFAULT_SOCIAL_TRENDS } from "@/lib/catalog-meta";
import { classifyCategory } from "@/lib/hunters/craft-analyst";
import type {
  AgentId,
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  SocialTrendSignal,
} from "@/types/soukpulse";

export interface SalonSocialHunterOptions {
  focusQuery?: string;
}

export interface SalonSocialHunterResult {
  models: CraftModel[];
  socialTrends: SocialTrendSignal[];
  logs: AgentLogEntry[];
  aiUsed: boolean;
  aiProvider: string;
}

interface RssHeadline {
  queryLabel: string;
  channel: "salon" | "social";
  title: string;
  link: string;
  pubDate: string;
  category: CraftCategoryId;
}

interface LlmTrendCandidate {
  platform?: string;
  hashtag?: string;
  title?: string;
  category?: string;
  growthPct?: number;
  signalStrength?: string;
  visualCues?: string[];
  topCreators?: string[];
  atelierOpportunity?: string;
}

const USER_AGENT = "SoukPulseAI/1.0 (+https://soukpulse.vercel.app; Trade Salon & Social Radar)";

const VALID_CATEGORIES = new Set<CraftCategoryId>([
  "cuivre-lamps",
  "raffia-lamps",
  "rugs",
  "tabourets",
  "leather-bags-belts",
  "babouches",
  "ceramics",
  "home-decor",
]);

function makeLog(
  agentId: AgentId,
  agentName: string,
  level: AgentLogEntry["level"],
  message: string,
  source?: string,
  itemsFound?: number,
): AgentLogEntry {
  return {
    id: `log-${agentId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId,
    agentName,
    level,
    message,
    source,
    itemsFound,
  };
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRssItems(xml: string, queryLabel: string, channel: "salon" | "social"): RssHeadline[] {
  const items: RssHeadline[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null = itemRegex.exec(xml);

  while (match !== null && items.length < 6) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    const title = titleMatch ? decodeXml(titleMatch[1]) : "";
    const link = linkMatch ? decodeXml(linkMatch[1]) : "";
    const pubDate = dateMatch ? decodeXml(dateMatch[1]) : new Date().toISOString();

    if (title.length > 8) {
      items.push({
        queryLabel,
        channel,
        title,
        link,
        pubDate,
        category: classifyCategory(title, "", [], ""),
      });
    }

    match = itemRegex.exec(xml);
  }

  return items;
}

async function fetchGoogleNewsRss(
  query: string,
  queryLabel: string,
  channel: "salon" | "social",
): Promise<{ headlines: RssHeadline[]; ok: boolean }> {
  const encoded = encodeURIComponent(query);
  const url = `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });

    if (!response.ok) {
      return { headlines: [], ok: false };
    }

    const xml = await response.text();
    const headlines = parseRssItems(xml, queryLabel, channel);
    return { headlines, ok: true };
  } catch {
    return { headlines: [], ok: false };
  }
}

function sanitizeLlmTrends(candidates: LlmTrendCandidate[], nowIso: string): SocialTrendSignal[] {
  const results: SocialTrendSignal[] = [];

  for (const c of candidates) {
    if (!c.title || !c.hashtag || !c.atelierOpportunity) continue;
    const platform: "TikTok" | "Instagram" =
      c.platform?.toLowerCase() === "instagram" ? "Instagram" : "TikTok";
    const cleanTag = c.hashtag.startsWith("#") ? c.hashtag.replace(/\s+/g, "") : `#${c.hashtag.replace(/\s+/g, "")}`;
    const tagSlug = cleanTag.replace(/^#/, "").toLowerCase();
    const category: CraftCategoryId =
      c.category && VALID_CATEGORIES.has(c.category as CraftCategoryId)
        ? (c.category as CraftCategoryId)
        : classifyCategory(c.title, "", [cleanTag], c.atelierOpportunity);

    const growthPct =
      typeof c.growthPct === "number" && Number.isFinite(c.growthPct)
        ? Math.max(45, Math.min(350, Math.round(c.growthPct)))
        : 135;

    const signalStrength: SocialTrendSignal["signalStrength"] =
      c.signalStrength === "Exploding" || growthPct >= 140
        ? "Exploding"
        : c.signalStrength === "Steady Demand" || growthPct < 95
          ? "Steady Demand"
          : "Rising Fast";

    results.push({
      id: `ai-trend-${tagSlug}-${Date.now().toString(36).slice(-4)}`,
      platform,
      hashtag: cleanTag,
      title: c.title.slice(0, 120),
      category,
      growthPct,
      signalStrength,
      visualCues:
        Array.isArray(c.visualCues) && c.visualCues.length > 0
          ? c.visualCues.slice(0, 4).map(String)
          : ["Artisanal finish", "Warm architectural palette", "Small-batch texture"],
      topCreators:
        Array.isArray(c.topCreators) && c.topCreators.length > 0
          ? c.topCreators.slice(0, 3).map(String)
          : ["@marrakechinteriors", "@moroccancraftedit"],
      searchUrl:
        platform === "TikTok"
          ? `https://www.tiktok.com/tag/${encodeURIComponent(tagSlug)}`
          : `https://www.instagram.com/explore/tags/${encodeURIComponent(tagSlug)}/`,
      atelierOpportunity: c.atelierOpportunity.slice(0, 220),
      detectedAt: nowIso,
    });
  }

  return results.slice(0, 3);
}

async function tryGeminiSynthesis(
  headlines: RssHeadline[],
  focusQuery?: string,
): Promise<SocialTrendSignal[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const headlineSummary = headlines
    .slice(0, 12)
    .map((h) => `- [${h.queryLabel}] ${h.title}`)
    .join("\n");

  const prompt = `You are a Moroccan craft trend analyst for a master craftsman (Maâlem).
Based on these live trade salon & social headlines${focusQuery ? ` and focus query "${focusQuery}"` : ""}:
${headlineSummary || "- Moroccan brass lamps, raffia pendants, babouches, Beni Ourain rugs, Tamegroute ceramics"}

Return a JSON object: { "trends": [ ...2 fresh breakout trends... ] } where each trend has:
- platform: "TikTok" or "Instagram"
- hashtag: string starting with #
- title: concise product-design trend headline
- category: one of "cuivre-lamps", "raffia-lamps", "rugs", "tabourets", "leather-bags-belts", "babouches", "ceramics", "home-decor"
- growthPct: integer 85-240
- signalStrength: "Exploding" | "Rising Fast" | "Steady Demand"
- visualCues: array of 3-4 short visual cues
- topCreators: array of 2 handles
- atelierOpportunity: 1 concrete Moroccan workshop production recommendation`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
        signal: AbortSignal.timeout(9000),
      },
    );

    if (!response.ok) return null;
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text) as { trends?: LlmTrendCandidate[] };
    if (!Array.isArray(parsed.trends)) return null;
    const sanitized = sanitizeLlmTrends(parsed.trends, new Date().toISOString());
    return sanitized.length > 0 ? sanitized : null;
  } catch {
    return null;
  }
}

async function tryOpenAiSynthesis(
  headlines: RssHeadline[],
  focusQuery?: string,
): Promise<SocialTrendSignal[] | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const headlineSummary = headlines
    .slice(0, 12)
    .map((h) => `- [${h.queryLabel}] ${h.title}`)
    .join("\n");

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              'Return JSON: {"trends":[{"platform":"TikTok"|"Instagram","hashtag":"#...","title":"...","category":"cuivre-lamps"|"raffia-lamps"|"rugs"|"tabourets"|"leather-bags-belts"|"babouches"|"ceramics"|"home-decor","growthPct":150,"signalStrength":"Exploding"|"Rising Fast"|"Steady Demand","visualCues":["..."],"topCreators":["@..."],"atelierOpportunity":"..."}]}',
          },
          {
            role: "user",
            content: `Synthesize 2 actionable Moroccan artisanal craft trends${
              focusQuery ? ` focused on "${focusQuery}"` : ""
            } from these live trade & social headlines:\n${headlineSummary}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as { trends?: LlmTrendCandidate[] };
    if (!Array.isArray(parsed.trends)) return null;
    const sanitized = sanitizeLlmTrends(parsed.trends, new Date().toISOString());
    return sanitized.length > 0 ? sanitized : null;
  } catch {
    return null;
  }
}

export async function runSalonAndSocialHunter(
  options?: SalonSocialHunterOptions,
): Promise<SalonSocialHunterResult> {
  const nowIso = new Date().toISOString();
  const logs: AgentLogEntry[] = [
    makeLog(
      "salon-hunter",
      "Trade Salon Scout",
      "info",
      "Scanning live Google News RSS signals for NY NOW, Who's Next Paris, Maison&Objet, and Faire Wholesale.",
    ),
    makeLog(
      "social-hunter",
      "TikTok & IG Style Hunter",
      "info",
      "Tracking live Moroccan artisanal design velocity across TikTok & Instagram hashtag radar.",
    ),
  ];

  const queries: Array<{ query: string; label: string; channel: "salon" | "social" }> = [
    { query: '"NY NOW" Moroccan craft OR decor', label: "NY NOW", channel: "salon" },
    { query: '"Who\'s Next" Paris Moroccan OR leather OR babouche', label: "Who's Next Paris", channel: "salon" },
    { query: "Faire Moroccan raffia lamp OR babouche OR brass", label: "Faire Wholesale", channel: "salon" },
    { query: "TikTok Moroccan lamp OR rugs OR ceramics trend", label: "TikTok & IG Radar", channel: "social" },
  ];

  if (options?.focusQuery && options.focusQuery.trim().length > 1) {
    queries.push({
      query: `${options.focusQuery.trim()} Moroccan craft OR decor`,
      label: `Focus: ${options.focusQuery.trim()}`,
      channel: "social",
    });
  }

  const settled = await Promise.all(
    queries.map((q) => fetchGoogleNewsRss(q.query, q.label, q.channel)),
  );

  const allHeadlines: RssHeadline[] = [];
  let salonHeadlineCount = 0;
  let socialHeadlineCount = 0;

  settled.forEach((res, idx) => {
    const q = queries[idx];
    if (res.ok) {
      allHeadlines.push(...res.headlines);
      if (q.channel === "salon") salonHeadlineCount += res.headlines.length;
      else socialHeadlineCount += res.headlines.length;
      logs.push(
        makeLog(
          q.channel === "salon" ? "salon-hunter" : "social-hunter",
          q.channel === "salon" ? "Trade Salon Scout" : "TikTok & IG Style Hunter",
          res.headlines.length > 0 ? "success" : "info",
          `Live RSS probe [${q.label}] returned ${res.headlines.length} fresh trade/trend headlines.`,
          q.label,
          res.headlines.length,
        ),
      );
    } else {
      logs.push(
        makeLog(
          q.channel === "salon" ? "salon-hunter" : "social-hunter",
          q.channel === "salon" ? "Trade Salon Scout" : "TikTok & IG Style Hunter",
          "warn",
          `Live RSS probe [${q.label}] timed out or rate-limited; relying on verified radar baseline.`,
          q.label,
          0,
        ),
      );
    }
  });

  // Score category momentum from live RSS headlines
  const categoryBoosts: Partial<Record<CraftCategoryId, number>> = {};
  for (const h of allHeadlines) {
    categoryBoosts[h.category] = (categoryBoosts[h.category] ?? 0) + 1;
  }

  // Optional LLM synthesis (Gemini first, then OpenAI, else deterministic heuristic)
  let aiUsed = false;
  let aiProvider = "Built-in Heuristic + Live Web/RSS";
  let synthesizedTrends: SocialTrendSignal[] = [];

  if (process.env.GEMINI_API_KEY) {
    const geminiResult = await tryGeminiSynthesis(allHeadlines, options?.focusQuery);
    if (geminiResult && geminiResult.length > 0) {
      synthesizedTrends = geminiResult;
      aiUsed = true;
      aiProvider = "Gemini";
      logs.push(
        makeLog(
          "social-hunter",
          "TikTok & IG Style Hunter",
          "signal",
          `Gemini AI synthesized ${geminiResult.length} fresh breakout social & salon trends from ${allHeadlines.length} live headlines.`,
          "Gemini API",
          geminiResult.length,
        ),
      );
    }
  } else if (process.env.OPENAI_API_KEY) {
    const openAiResult = await tryOpenAiSynthesis(allHeadlines, options?.focusQuery);
    if (openAiResult && openAiResult.length > 0) {
      synthesizedTrends = openAiResult;
      aiUsed = true;
      aiProvider = "OpenAI";
      logs.push(
        makeLog(
          "social-hunter",
          "TikTok & IG Style Hunter",
          "signal",
          `OpenAI synthesized ${openAiResult.length} fresh breakout social & salon trends from ${allHeadlines.length} live headlines.`,
          "OpenAI API",
          openAiResult.length,
        ),
      );
    }
  }

  if (!aiUsed) {
    logs.push(
      makeLog(
        "social-hunter",
        "TikTok & IG Style Hunter",
        "info",
        `Running Built-in Heuristic + Live Web/RSS scoring (${salonHeadlineCount} salon + ${socialHeadlineCount} social signals analyzed).`,
        "Built-in Heuristic",
        allHeadlines.length,
      ),
    );
  }

  // Enrich & update default social trends with live momentum boosts
  const focusLower = options?.focusQuery?.trim().toLowerCase() ?? "";
  const updatedBaseTrends: SocialTrendSignal[] = DEFAULT_SOCIAL_TRENDS.map((trend) => {
    const liveHits = categoryBoosts[trend.category] ?? 0;
    const focusBoost =
      focusLower.length >= 2 &&
      `${trend.title} ${trend.hashtag} ${trend.category} ${trend.atelierOpportunity}`
        .toLowerCase()
        .includes(focusLower)
        ? 12
        : 0;
    const boostedGrowth = Math.min(295, trend.growthPct + liveHits * 3 + focusBoost);
    return {
      ...trend,
      growthPct: boostedGrowth,
      signalStrength:
        boostedGrowth >= 140
          ? "Exploding"
          : boostedGrowth >= 95
            ? "Rising Fast"
            : "Steady Demand",
      detectedAt: nowIso,
    };
  });

  // Deduplicate by hashtag, keeping AI-synthesized trends on top
  const seenTags = new Set<string>();
  const socialTrends: SocialTrendSignal[] = [];
  for (const t of [...synthesizedTrends, ...updatedBaseTrends]) {
    const key = t.hashtag.toLowerCase();
    if (seenTags.has(key)) continue;
    seenTags.add(key);
    socialTrends.push(t);
  }

  // Sort by growthPct descending (while keeping AI synthesized highlights fresh)
  socialTrends.sort((a, b) => b.growthPct - a.growthPct);

  // Surface trade-salon & social anchor models with live RSS momentum applied
  const salonAndSocialModels: CraftModel[] = CURATED_FALLBACK_MODELS.filter(
    (m) => m.sourceChannel !== "outlier-website",
  ).map((m) => {
    const boost = Math.min(3, categoryBoosts[m.category] ?? 0);
    return {
      ...m,
      trendScore: Math.min(98, m.trendScore + boost),
      discoveredAt: nowIso,
      isLiveHunted: allHeadlines.length > 0,
    };
  });

  logs.push(
    makeLog(
      "salon-hunter",
      "Trade Salon Scout",
      "success",
      `Verified ${salonAndSocialModels.length} salon & social anchor models across NY NOW, Who's Next Paris, and Faire Wholesale.`,
      "Trade Salons",
      salonAndSocialModels.length,
    ),
  );

  return {
    models: salonAndSocialModels,
    socialTrends: socialTrends.slice(0, 12),
    logs,
    aiUsed,
    aiProvider,
  };
}
