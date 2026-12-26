import { evaluateMoroccanAuthenticity } from "@/lib/hunters/authenticity-gatekeeper";
import { classifyCategory, enrichCraftModel } from "@/lib/hunters/craft-analyst";
import type {
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  RejectedItemAudit,
  SocialTrendSignal,
} from "@/types/soukpulse";

export interface ApifySocialHunterResult {
  enabled: boolean;
  models: CraftModel[];
  socialSignals: SocialTrendSignal[];
  rejectedAudit: RejectedItemAudit[];
  logs: AgentLogEntry[];
  succeededSources: number;
  totalSources: number;
}

interface ApifyTikTokItem {
  id?: string;
  text?: string;
  webVideoUrl?: string;
  playCount?: number;
  diggCount?: number;
  authorMeta?: { name?: string };
  videoMeta?: { coverUrl?: string };
  covers?: { default?: string; origin?: string };
  hashtags?: Array<{ name?: string }>;
}

interface ApifyInstagramItem {
  id?: string;
  shortCode?: string;
  caption?: string;
  url?: string;
  displayUrl?: string;
  likesCount?: number;
  ownerUsername?: string;
  hashtags?: string[];
}

const APIFY_TIMEOUT_MS = 18_000;

function makeLog(
  level: AgentLogEntry["level"],
  message: string,
  source = "Apify TikTok & IG",
  itemsFound?: number,
): AgentLogEntry {
  return {
    id: `log-apify-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId: "social-hunter",
    agentName: "TikTok & IG Style Hunter",
    level,
    message,
    source,
    itemsFound,
  };
}

function formatCompactCount(count: number | undefined): string {
  if (!count || !Number.isFinite(count) || count <= 0) return "Trending";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return String(Math.round(count));
}

function pickHashtags(focusQuery?: string, category?: CraftCategoryId | "all"): string[] {
  if (focusQuery && focusQuery.trim().length > 0) {
    const cleanTag = focusQuery
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 24);
    if (cleanTag.length >= 4) {
      return [cleanTag, "moroccancrafts"];
    }
  }

  const map: Record<CraftCategoryId, string[]> = {
    "cuivre-lamps": ["moroccanbrass", "moroccanlamp"],
    "raffia-lamps": ["raffialamp", "suspensionraphia"],
    rugs: ["beniourain", "moroccanrug"],
    tabourets: ["moroccanstool", "moroccanpouf"],
    "leather-bags-belts": ["moroccanleather", "fesleather"],
    babouches: ["moroccanbabouche", "babouches"],
    ceramics: ["tamegroute", "moroccanceramics"],
    "home-decor": ["moroccandecor", "beldiglass"],
  };

  if (category && category !== "all") {
    return map[category];
  }

  return ["raffialamp", "moroccanbrass", "moroccanbabouche"];
}

export async function runApifySocialHunter(options?: {
  focusQuery?: string;
  category?: CraftCategoryId | "all";
}): Promise<ApifySocialHunterResult> {
  const token = (process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN)?.trim();

  if (!token) {
    return {
      enabled: false,
      models: [],
      socialSignals: [],
      rejectedAudit: [],
      logs: [
        makeLog(
          "info",
          "Apify Live TikTok/IG Video Scraper in standby — add APIFY_TOKEN in Vercel to pull live TikTok & Instagram video thumbnails, view counts, and creator handles automatically.",
        ),
      ],
      succeededSources: 0,
      totalSources: 0,
    };
  }

  const hashtags = pickHashtags(options?.focusQuery, options?.category);
  const logs: AgentLogEntry[] = [];
  const models: CraftModel[] = [];
  const socialSignals: SocialTrendSignal[] = [];
  const rejectedAudit: RejectedItemAudit[] = [];
  const nowIso = new Date().toISOString();
  let succeededSources = 0;

  logs.push(
    makeLog(
      "signal",
      `Apify Live Social Scraper active — hunting TikTok & Instagram hashtags: ${hashtags.map((h) => `#${h}`).join(", ")}.`,
    ),
  );

  // Run TikTok & Instagram scrapers concurrently with tight credit budgets (4 items each)
  const [ttResult, igResult] = await Promise.allSettled([
    fetch(
      `https://api.apify.com/v2/acts/clockworks~tiktok-hashtag-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=16&memory=512`,
      {
        method: "POST",
        signal: AbortSignal.timeout(APIFY_TIMEOUT_MS),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hashtags: hashtags.slice(0, 2),
          resultsPerPage: 4,
          shouldDownloadVideos: false,
          shouldDownloadCovers: false,
        }),
      },
    ),
    fetch(
      `https://api.apify.com/v2/acts/apify~instagram-hashtag-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=16&memory=512`,
      {
        method: "POST",
        signal: AbortSignal.timeout(APIFY_TIMEOUT_MS),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hashtags: hashtags.slice(0, 2),
          resultsLimit: 4,
        }),
      },
    ),
  ]);

  // 1. Process TikTok viral clips
  if (ttResult.status === "fulfilled" && ttResult.value.ok) {
    try {
      const items = (await ttResult.value.json()) as ApifyTikTokItem[];
      if (Array.isArray(items)) {
        succeededSources += 1;
        let verified = 0;

        for (const post of items.slice(0, 6)) {
          const caption = (post.text || "").replace(/\s+/g, " ").trim();
          const imageUrl = post.videoMeta?.coverUrl || post.covers?.origin || post.covers?.default;
          const url = post.webVideoUrl || `https://www.tiktok.com/tag/${hashtags[0]}`;
          if (!caption || !imageUrl) continue;

          const title = caption.replace(/#\S+/g, "").trim().slice(0, 72) || `Viral Moroccan Craft #${hashtags[0]}`;
          const tags = (post.hashtags || []).map((h) => h.name || "").filter(Boolean);
          const category =
            options?.category && options.category !== "all"
              ? options.category
              : classifyCategory(title, "", tags, caption);

          const auth = evaluateMoroccanAuthenticity({
            title: `Moroccan ${title}`,
            description: caption,
            sourceName: "TikTok Viral Radar",
            sourceDomain: "tiktok.com",
            category,
            tags,
            imageUrl,
          });

          if (!auth.accepted) {
            rejectedAudit.push({
              title,
              sourceName: "TikTok (Apify)",
              reason: auth.reason,
              rejectedAt: nowIso,
            });
            continue;
          }

          const handle = post.authorMeta?.name ? `@${post.authorMeta.name}` : undefined;
          const velocityLabel = `${formatCompactCount(post.playCount)} views · ${formatCompactCount(post.diggCount)} likes`;
          const primaryTag = tags[0] ? `#${tags[0]}` : `#${hashtags[0]}`;

          const enriched = enrichCraftModel({
            id: `apify-tt-${post.id || Math.random().toString(36).slice(2, 9)}`,
            title,
            description: caption,
            tags: tags.slice(0, 5),
            sourceName: handle ? `TikTok ${handle}` : "TikTok Viral Radar",
            sourceDomain: "tiktok.com",
            sourceChannel: "tiktok",
            sourceUrl: url,
            imageUrl,
            priceUsd: null,
            discoveredAt: nowIso,
            isLiveHunted: true,
            socialSignal: {
              platform: "TikTok",
              hashtag: primaryTag,
              handle,
              velocityLabel,
            },
            huntedBy: "social-hunter",
            categoryOverride: category,
          });

          models.push({
            ...enriched,
            authenticityScore: auth.score,
            authenticityReason: `${auth.reason} · Live TikTok viral clip (${velocityLabel})`,
          });
          verified += 1;
        }

        logs.push(
          makeLog(
            "success",
            `Apify TikTok Scraper harvested ${items.length} viral clips → ${verified} verified Moroccan craft models.`,
            "Apify TikTok",
            verified,
          ),
        );
      }
    } catch (err) {
      logs.push(
        makeLog(
          "warn",
          `Apify TikTok parse error (${err instanceof Error ? err.message : "unknown"}).`,
          "Apify TikTok",
        ),
      );
    }
  } else {
    logs.push(makeLog("warn", "Apify TikTok run timed out or returned non-200; skipped gracefully.", "Apify TikTok"));
  }

  // 2. Process Instagram hashtag posts
  if (igResult.status === "fulfilled" && igResult.value.ok) {
    try {
      const items = (await igResult.value.json()) as ApifyInstagramItem[];
      if (Array.isArray(items)) {
        succeededSources += 1;
        let verified = 0;

        for (const post of items.slice(0, 6)) {
          const caption = (post.caption || "").replace(/\s+/g, " ").trim();
          const imageUrl = post.displayUrl;
          const url = post.url || (post.shortCode ? `https://www.instagram.com/p/${post.shortCode}/` : `https://www.instagram.com/explore/tags/${hashtags[0]}/`);
          if (!caption || !imageUrl) continue;

          const title = caption.replace(/#\S+/g, "").trim().slice(0, 72) || `Instagram Moroccan Craft #${hashtags[0]}`;
          const tags = Array.isArray(post.hashtags) ? post.hashtags : [];
          const category =
            options?.category && options.category !== "all"
              ? options.category
              : classifyCategory(title, "", tags, caption);

          const auth = evaluateMoroccanAuthenticity({
            title: `Moroccan ${title}`,
            description: caption,
            sourceName: "Instagram Style Radar",
            sourceDomain: "instagram.com",
            category,
            tags,
            imageUrl,
          });

          if (!auth.accepted) {
            rejectedAudit.push({
              title,
              sourceName: "Instagram (Apify)",
              reason: auth.reason,
              rejectedAt: nowIso,
            });
            continue;
          }

          const handle = post.ownerUsername ? `@${post.ownerUsername}` : undefined;
          const velocityLabel = `${formatCompactCount(post.likesCount)} likes`;
          const primaryTag = tags[0] ? `#${tags[0]}` : `#${hashtags[0]}`;

          const enriched = enrichCraftModel({
            id: `apify-ig-${post.id || post.shortCode || Math.random().toString(36).slice(2, 9)}`,
            title,
            description: caption,
            tags: tags.slice(0, 5),
            sourceName: handle ? `Instagram ${handle}` : "Instagram Style Radar",
            sourceDomain: "instagram.com",
            sourceChannel: "instagram",
            sourceUrl: url,
            imageUrl,
            priceUsd: null,
            discoveredAt: nowIso,
            isLiveHunted: true,
            socialSignal: {
              platform: "Instagram",
              hashtag: primaryTag,
              handle,
              velocityLabel,
            },
            huntedBy: "social-hunter",
            categoryOverride: category,
          });

          models.push({
            ...enriched,
            authenticityScore: auth.score,
            authenticityReason: `${auth.reason} · Live Instagram post (${velocityLabel})`,
          });
          verified += 1;
        }

        logs.push(
          makeLog(
            "success",
            `Apify Instagram Scraper harvested ${items.length} posts → ${verified} verified Moroccan craft models.`,
            "Apify Instagram",
            verified,
          ),
        );
      }
    } catch (err) {
      logs.push(
        makeLog(
          "warn",
          `Apify Instagram parse error (${err instanceof Error ? err.message : "unknown"}).`,
          "Apify Instagram",
        ),
      );
    }
  } else {
    logs.push(makeLog("warn", "Apify Instagram run timed out or returned non-200; skipped gracefully.", "Apify Instagram"));
  }

  return {
    enabled: true,
    models,
    socialSignals,
    rejectedAudit,
    logs,
    succeededSources,
    totalSources: 2,
  };
}
