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
import type {
  AgentProfile,
  CraftModel,
  HuntRunSummary,
  OutlierBrand,
  SoukPulseDataset,
} from "@/types/soukpulse";

const BLOB_PATHNAME = "soukpulse/dataset.json";

interface LiveSnapshotFile {
  updatedAt?: string;
  models?: CraftModel[];
  runSummary?: HuntRunSummary;
}

declare global {
  var __soukpulseCache: SoukPulseDataset | undefined;
}

function modelDedupeKey(model: CraftModel): string {
  const cleanTitle = model.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${model.sourceDomain.toLowerCase()}::${cleanTitle}`;
}

export function mergeWithCuratedFallbacks(primaryModels: CraftModel[]): CraftModel[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const merged: CraftModel[] = [];

  for (const model of primaryModels) {
    if (!model?.id || !model?.title || !model?.imageUrl) continue;
    const key = modelDedupeKey(model);
    if (seenIds.has(model.id) || seenKeys.has(key)) continue;
    seenIds.add(model.id);
    seenKeys.add(key);
    merged.push(model);
  }

  for (const fallback of CURATED_FALLBACK_MODELS) {
    const key = modelDedupeKey(fallback);
    if (seenIds.has(fallback.id) || seenKeys.has(key)) continue;
    seenIds.add(fallback.id);
    seenKeys.add(key);
    merged.push(fallback);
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

  return brands.map((brand) => {
    const liveCount = counts.get(brand.name.toLowerCase()) ?? brand.liveItemCount ?? 0;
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
): AgentProfile[] {
  const boutiqueCount = models.filter((m) => m.sourceChannel === "outlier-website").length;
  const salonCount = models.filter(
    (m) => m.sourceChannel === "trade-salon" || m.sourceChannel === "faire-wholesale" || Boolean(m.salonBadge),
  ).length;

  return agents.map((agent) => {
    switch (agent.id) {
      case "orchestrator":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: models.length };
      case "boutique-hunter":
        return { ...agent, status: "completed", lastRunAt: updatedAt, totalDiscovered: boutiqueCount };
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
    const models = mergeWithCuratedFallbacks(parsed.models);
    const socialTrends =
      Array.isArray(parsed.socialTrends) && parsed.socialTrends.length > 0
        ? parsed.socialTrends
        : DEFAULT_SOCIAL_TRENDS;

    return {
      updatedAt,
      storageMode: "vercel-blob",
      models,
      socialTrends,
      salons: Array.isArray(parsed.salons) && parsed.salons.length > 0 ? parsed.salons : SALON_EVENTS,
      outlierBrands: hydrateBrandMetrics(
        Array.isArray(parsed.outlierBrands) && parsed.outlierBrands.length > 0
          ? parsed.outlierBrands
          : OUTLIER_BRANDS,
        models,
        updatedAt,
      ),
      agents: hydrateAgentMetrics(
        Array.isArray(parsed.agents) && parsed.agents.length > 0 ? parsed.agents : DEFAULT_AGENTS,
        models,
        socialTrends.length,
        updatedAt,
      ),
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns : [],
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
  const models = mergeWithCuratedFallbacks(snapshot?.models ?? []);
  const recentRuns: HuntRunSummary[] = snapshot?.runSummary ? [snapshot.runSummary] : [];

  const dataset: SoukPulseDataset = {
    updatedAt,
    storageMode: snapshot ? "git-snapshot" : "runtime-cache",
    models,
    socialTrends: DEFAULT_SOCIAL_TRENDS,
    salons: SALON_EVENTS,
    outlierBrands: hydrateBrandMetrics(OUTLIER_BRANDS, models, updatedAt),
    agents: hydrateAgentMetrics(DEFAULT_AGENTS, models, DEFAULT_SOCIAL_TRENDS.length, updatedAt),
    recentRuns,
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
