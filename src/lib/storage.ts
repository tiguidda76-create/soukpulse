import { readFile } from "node:fs/promises";
import path from "node:path";
import { list, put } from "@vercel/blob";
import {
  CURATED_FALLBACK_MODELS,
  DEFAULT_AGENTS,
  DEFAULT_SOCIAL_TRENDS,
  OUTLIER_BRANDS,
  SALON_EVENTS,
} from "@/lib/catalog-meta";
import {
  buildOrchestratorTrendDigest,
  evaluateMoroccanAuthenticity,
} from "@/lib/hunters/authenticity-gatekeeper";
import type {
  AgentProfile,
  CraftModel,
  HuntRunSummary,
  OrchestratorTrendDigest,
  OutlierBrand,
  RejectedItemAudit,
  SoukPulseDataset,
} from "@/types/soukpulse";

const BLOB_PATHNAME = "soukpulse/dataset.json";

interface LiveSnapshotFile {
  updatedAt?: string;
  models?: CraftModel[];
  runSummary?: HuntRunSummary;
  rejectedAudit?: RejectedItemAudit[];
  trendDigest?: OrchestratorTrendDigest;
}

declare global {
  var __soukpulseCache: SoukPulseDataset | undefined;
}

function modelDedupeKey(model: CraftModel): string {
  const cleanTitle = model.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return `${model.sourceDomain.toLowerCase()}::${cleanTitle}`;
}

function modelImageKey(model: CraftModel): string {
  return model.imageUrl.split("?")[0].toLowerCase().trim();
}

export function auditAndPurifyModels(
  candidates: CraftModel[],
  existingAudit: RejectedItemAudit[] = [],
): { purified: CraftModel[]; rejectedAudit: RejectedItemAudit[] } {
  const nowIso = new Date().toISOString();
  const purified: CraftModel[] = [];
  const rejectedAudit: RejectedItemAudit[] = [...existingAudit];
  const seenRejected = new Set<string>(
    existingAudit.map((r) => `${r.sourceName.toLowerCase()}::${r.title.toLowerCase()}`),
  );

  for (const model of candidates) {
    if (!model?.id || !model?.title || !model?.imageUrl) continue;
    const auth = evaluateMoroccanAuthenticity({
      title: model.title,
      subtitle: model.subtitle,
      sourceName: model.sourceName,
      sourceDomain: model.sourceDomain,
      category: model.category,
      tags: model.tags,
      imageUrl: model.imageUrl,
    });

    if (!auth.accepted) {
      const rejKey = `${model.sourceName.toLowerCase()}::${model.title.toLowerCase()}`;
      if (!seenRejected.has(rejKey)) {
        seenRejected.add(rejKey);
        rejectedAudit.unshift({
          title: model.title,
          sourceName: model.sourceName,
          reason: auth.reason,
          rejectedAt: nowIso,
        });
      }
      continue;
    }

    purified.push({
      ...model,
      authenticityScore: model.authenticityScore ?? auth.score,
      authenticityReason: model.authenticityReason ?? auth.reason,
    });
  }

  return {
    purified,
    rejectedAudit: rejectedAudit.slice(0, 30),
  };
}

export function mergeWithCuratedFallbacks(primaryModels: CraftModel[]): CraftModel[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const seenImages = new Set<string>();
  const merged: CraftModel[] = [];

  for (const model of primaryModels) {
    if (!model?.id || !model?.title || !model?.imageUrl) continue;
    const key = modelDedupeKey(model);
    const imgKey = modelImageKey(model);
    if (seenIds.has(model.id) || seenKeys.has(key) || seenImages.has(imgKey)) continue;
    seenIds.add(model.id);
    seenKeys.add(key);
    seenImages.add(imgKey);
    merged.push(model);
  }

  // Only top up sparse categories (< 3 items) with curated Moroccan anchors
  const catCounts = new Map<string, number>();
  for (const m of merged) {
    catCounts.set(m.category, (catCounts.get(m.category) ?? 0) + 1);
  }

  for (const fallback of CURATED_FALLBACK_MODELS) {
    if ((catCounts.get(fallback.category) ?? 0) >= 3) continue;
    const key = modelDedupeKey(fallback);
    const imgKey = modelImageKey(fallback);
    if (seenIds.has(fallback.id) || seenKeys.has(key) || seenImages.has(imgKey)) continue;
    seenIds.add(fallback.id);
    seenKeys.add(key);
    seenImages.add(imgKey);
    merged.push(fallback);
    catCounts.set(fallback.category, (catCounts.get(fallback.category) ?? 0) + 1);
  }

  return merged;
}

export function hydrateBrandMetrics(
  brands: OutlierBrand[],
  models: CraftModel[],
  updatedAt: string,
): OutlierBrand[] {
  const counts = new Map<string, number>();
  for (const m of models) {
    const key = m.sourceName.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  // Always prefer our verified pure-Moroccan brand roster
  const baseBrands = brands.length > 0 ? brands : OUTLIER_BRANDS;

  return baseBrands.map((brand) => {
    const liveCount = counts.get(brand.name.toLowerCase()) ?? 0;
    return {
      ...brand,
      liveItemCount: liveCount,
      lastCrawledAt: brand.feedType === "web-radar" ? brand.lastCrawledAt ?? updatedAt : updatedAt,
    };
  });
}

export function hydrateAgentMetrics(
  agents: AgentProfile[],
  models: CraftModel[],
  socialTrendCount: number,
  updatedAt: string,
  rejectedCount = 0,
): AgentProfile[] {
  const boutiqueCount = models.filter((m) => m.sourceChannel === "outlier-website").length;
  const salonCount = models.filter(
    (m) => m.sourceChannel === "trade-salon" || m.sourceChannel === "faire-wholesale" || Boolean(m.salonBadge),
  ).length;

  // Ensure all 6 agents from DEFAULT_AGENTS exist even when hydrating older cached snapshots
  const existingById = new Map(agents.map((a) => [a.id, a]));
  const normalizedAgents = DEFAULT_AGENTS.map((def) => {
    const prev = existingById.get(def.id);
    return prev ? { ...def, lastRunAt: prev.lastRunAt, totalDiscovered: prev.totalDiscovered } : def;
  });

  return normalizedAgents.map((agent) => {
    switch (agent.id) {
      case "orchestrator":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: models.length };
      case "boutique-hunter":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: boutiqueCount };
      case "authenticity-gatekeeper":
        return {
          ...agent,
          status: "completed",
          lastRunAt: updatedAt,
          totalDiscovered: models.length + rejectedCount,
        };
      case "salon-hunter":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: salonCount };
      case "social-hunter":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: socialTrendCount };
      case "craft-analyst":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: models.length };
      default:
        return agent;
    }
  });
}

async function readLocalSnapshot(): Promise<LiveSnapshotFile | null> {
  try {
    const snapshotPath = path.join(process.cwd(), "src", "data", "live-snapshot.json");
    const raw = await readFile(snapshotPath, "utf-8");
    const parsed = JSON.parse(raw) as LiveSnapshotFile;
    if (parsed && Array.isArray(parsed.models) && parsed.models.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function readFromVercelBlob(): Promise<SoukPulseDataset | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return null;
  }

  try {
    const listing = await list({ prefix: BLOB_PATHNAME, limit: 5 });
    const match =
      listing.blobs.find((b) => b.pathname === BLOB_PATHNAME) ?? listing.blobs[0];
    if (!match?.url) return null;

    const response = await fetch(match.url, {
      method: "GET",
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });

    if (!response.ok) return null;
    const parsed = (await response.json()) as Partial<SoukPulseDataset>;
    if (!parsed || !Array.isArray(parsed.models) || parsed.models.length === 0) {
      return null;
    }

    const updatedAt = parsed.updatedAt ?? new Date().toISOString();
    const initialAudit = Array.isArray(parsed.rejectedAudit) ? parsed.rejectedAudit : [];
    const { purified, rejectedAudit } = auditAndPurifyModels(parsed.models, initialAudit);
    const models = mergeWithCuratedFallbacks(purified);
    const socialTrends =
      Array.isArray(parsed.socialTrends) && parsed.socialTrends.length > 0
        ? parsed.socialTrends
        : DEFAULT_SOCIAL_TRENDS;

    const trendDigest =
      parsed.trendDigest && purified.length === parsed.models.length
        ? parsed.trendDigest
        : buildOrchestratorTrendDigest(models, rejectedAudit);

    return {
      updatedAt,
      storageMode: "vercel-blob",
      models,
      socialTrends,
      salons: Array.isArray(parsed.salons) && parsed.salons.length > 0 ? parsed.salons : SALON_EVENTS,
      outlierBrands: hydrateBrandMetrics(OUTLIER_BRANDS, models, updatedAt),
      agents: hydrateAgentMetrics(
        Array.isArray(parsed.agents) && parsed.agents.length > 0 ? parsed.agents : DEFAULT_AGENTS,
        models,
        socialTrends.length,
        updatedAt,
        rejectedAudit.length,
      ),
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns : [],
      rejectedAudit,
      trendDigest,
    };
  } catch {
    return null;
  }
}

export async function getDataset(): Promise<SoukPulseDataset> {
  if (globalThis.__soukpulseCache && globalThis.__soukpulseCache.models.length > 0) {
    return globalThis.__soukpulseCache;
  }

  const blobDataset = await readFromVercelBlob();
  if (blobDataset) {
    globalThis.__soukpulseCache = blobDataset;
    return blobDataset;
  }

  const snapshot = await readLocalSnapshot();
  const updatedAt = snapshot?.updatedAt ?? new Date().toISOString();
  const snapshotAudit = Array.isArray(snapshot?.rejectedAudit) ? snapshot.rejectedAudit : [];
  const { purified, rejectedAudit } = auditAndPurifyModels(snapshot?.models ?? [], snapshotAudit);
  const models = mergeWithCuratedFallbacks(purified);
  const recentRuns: HuntRunSummary[] = snapshot?.runSummary ? [snapshot.runSummary] : [];
  const trendDigest =
    snapshot?.trendDigest && purified.length === (snapshot?.models?.length ?? 0)
      ? snapshot.trendDigest
      : buildOrchestratorTrendDigest(models, rejectedAudit);

  const dataset: SoukPulseDataset = {
    updatedAt,
    storageMode: snapshot ? "git-snapshot" : "runtime-cache",
    models,
    socialTrends: DEFAULT_SOCIAL_TRENDS,
    salons: SALON_EVENTS,
    outlierBrands: hydrateBrandMetrics(OUTLIER_BRANDS, models, updatedAt),
    agents: hydrateAgentMetrics(
      DEFAULT_AGENTS,
      models,
      DEFAULT_SOCIAL_TRENDS.length,
      updatedAt,
      rejectedAudit.length,
    ),
    recentRuns,
    rejectedAudit,
    trendDigest,
  };

  globalThis.__soukpulseCache = dataset;
  return dataset;
}

export async function saveDataset(
  dataset: SoukPulseDataset,
): Promise<"vercel-blob" | "runtime-cache"> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blobPayload: SoukPulseDataset = {
        ...dataset,
        storageMode: "vercel-blob",
      };
      await put(BLOB_PATHNAME, JSON.stringify(blobPayload), {
        access: "public",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      globalThis.__soukpulseCache = blobPayload;
      return "vercel-blob";
    } catch {
      // Gracefully fall back to runtime cache if Blob write fails transiently
    }
  }

  const cachedPayload: SoukPulseDataset = {
    ...dataset,
    storageMode: "runtime-cache",
  };
  globalThis.__soukpulseCache = cachedPayload;
  return "runtime-cache";
}
