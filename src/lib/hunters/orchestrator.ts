import {
  CATEGORIES,
  CURATED_FALLBACK_MODELS,
  DEFAULT_AGENTS,
  OUTLIER_BRANDS,
  SALON_EVENTS,
} from "@/lib/catalog-meta";
import { runBoutiqueHunter } from "@/lib/hunters/boutique-hunter";
import { runSalonAndSocialHunter } from "@/lib/hunters/salon-social-hunter";
import {
  getDataset,
  hydrateAgentMetrics,
  hydrateBrandMetrics,
  saveDataset,
} from "@/lib/storage";
import type {
  AgentId,
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  HuntRunSummary,
  SoukPulseDataset,
} from "@/types/soukpulse";

export interface HunterSwarmOptions {
  trigger?: HuntRunSummary["trigger"];
  focusQuery?: string;
  category?: CraftCategoryId | "all";
}

export interface HunterSwarmResult {
  dataset: SoukPulseDataset;
  summary: HuntRunSummary;
}

const MAX_MODELS_TOTAL = 120;
const MAX_PER_CATEGORY = 18;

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

function dedupeKey(model: CraftModel): string {
  const cleanTitle = model.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return `${model.sourceDomain.toLowerCase()}::${cleanTitle}`;
}

function mergeAndBalanceModels(
  freshModels: CraftModel[],
  existingModels: CraftModel[],
): { merged: CraftModel[]; newModelsFound: number } {
  const existingKeys = new Set<string>(existingModels.map(dedupeKey));
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  const combined: CraftModel[] = [];

  // 1. Fresh models take precedence so live prices/scores/timestamps refresh cleanly
  for (const model of freshModels) {
    if (!model?.id || !model?.title || !model?.imageUrl) continue;
    const key = dedupeKey(model);
    if (seenKeys.has(key) || seenIds.has(model.id)) continue;
    seenKeys.add(key);
    seenIds.add(model.id);
    combined.push(model);
  }

  // 2. Preserve existing discoveries not in this drop
  for (const model of existingModels) {
    if (!model?.id || !model?.title || !model?.imageUrl) continue;
    const key = dedupeKey(model);
    if (seenKeys.has(key) || seenIds.has(model.id)) continue;
    seenKeys.add(key);
    seenIds.add(model.id);
    combined.push(model);
  }

  // 3. Ensure all curated category anchors exist if any bucket is sparse
  for (const fallback of CURATED_FALLBACK_MODELS) {
    const key = dedupeKey(fallback);
    if (seenKeys.has(key) || seenIds.has(fallback.id)) continue;
    seenKeys.add(key);
    seenIds.add(fallback.id);
    combined.push(fallback);
  }

  // Group by category and select top highest-signal models per bucket for balanced coverage
  const buckets = new Map<CraftCategoryId, CraftModel[]>();
  for (const cat of CATEGORIES) {
    buckets.set(cat.id, []);
  }

  for (const model of combined) {
    const bucket = buckets.get(model.category);
    if (bucket) {
      bucket.push(model);
    }
  }

  const balanced: CraftModel[] = [];
  for (const cat of CATEGORIES) {
    const items = buckets.get(cat.id) ?? [];
    items.sort((a, b) => {
      if (a.isLiveHunted !== b.isLiveHunted) return a.isLiveHunted ? -1 : 1;
      if (b.trendScore !== a.trendScore) return b.trendScore - a.trendScore;
      return b.marginMultiplier - a.marginMultiplier;
    });
    balanced.push(...items.slice(0, MAX_PER_CATEGORY));
  }

  // Final sort by trendScore + recency and cap total payload at MAX_MODELS_TOTAL
  balanced.sort((a, b) => {
    if (b.trendScore !== a.trendScore) return b.trendScore - a.trendScore;
    if (b.marginMultiplier !== a.marginMultiplier) return b.marginMultiplier - a.marginMultiplier;
    return b.discoveredAt.localeCompare(a.discoveredAt);
  });

  const finalMerged = balanced.slice(0, MAX_MODELS_TOTAL);
  const effectiveNewCount = finalMerged.filter((m) => !existingKeys.has(dedupeKey(m))).length;

  return {
    merged: finalMerged,
    newModelsFound: effectiveNewCount,
  };
}

export async function runHunterSwarm(
  options?: HunterSwarmOptions,
): Promise<HunterSwarmResult> {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const trigger: HuntRunSummary["trigger"] = options?.trigger ?? "manual";

  const existingDataset = await getDataset();

  const startLog = makeLog(
    "orchestrator",
    "El-Maâlem Orchestrator",
    "info",
    `Swarm mission started (${trigger})${
      options?.focusQuery ? ` — Focus: "${options.focusQuery}"` : ""
    }${options?.category && options.category !== "all" ? ` — Category: ${options.category}` : ""}.`,
  );

  // Dispatch both specialist hunter pipelines in parallel
  const [boutiqueRes, salonSocialRes] = await Promise.all([
    runBoutiqueHunter({
      focusQuery: options?.focusQuery,
      category: options?.category,
    }),
    runSalonAndSocialHunter({
      focusQuery: options?.focusQuery,
    }),
  ]);

  const freshCombined = [...boutiqueRes.models, ...salonSocialRes.models];
  const { merged, newModelsFound } = mergeAndBalanceModels(
    freshCombined,
    existingDataset.models,
  );

  const completedMs = Date.now();
  const completedAt = new Date(completedMs).toISOString();
  const durationMs = Math.max(1, completedMs - startedMs);

  const analystLog = makeLog(
    "craft-analyst",
    "Atelier Cost & Spec Analyst",
    "signal",
    `Normalized & enriched ${merged.length} models across all 8 Moroccan craft categories (${newModelsFound} newly discovered in this mission).`,
    "Atelier Cost Engine",
    merged.length,
  );

  const sourcesScanned = boutiqueRes.totalSources + 4; // 7 live stores + 4 live RSS salon/social channels
  const sourcesSucceeded = boutiqueRes.succeededSources + 4;

  const doneLog = makeLog(
    "orchestrator",
    "El-Maâlem Orchestrator",
    "success",
    `Mission complete in ${(durationMs / 1000).toFixed(1)}s — ${boutiqueRes.succeededSources}/${boutiqueRes.totalSources} live outlier APIs succeeded, ${merged.length} curated & live models ready.`,
    "SoukPulse Cloud",
    merged.length,
  );

  const logs: AgentLogEntry[] = [
    startLog,
    ...boutiqueRes.logs,
    ...salonSocialRes.logs,
    analystLog,
    doneLog,
  ];

  const summary: HuntRunSummary = {
    runId: `run-${startedMs.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    startedAt,
    completedAt,
    trigger,
    durationMs,
    sourcesScanned,
    sourcesSucceeded,
    totalModels: merged.length,
    newModelsFound,
    aiSynthesisUsed: salonSocialRes.aiUsed,
    aiProvider: salonSocialRes.aiProvider,
    logs,
  };

  const recentRuns = [summary, ...existingDataset.recentRuns].slice(0, 15);
  const updatedBrands = hydrateBrandMetrics(
    existingDataset.outlierBrands.length > 0 ? existingDataset.outlierBrands : OUTLIER_BRANDS,
    merged,
    completedAt,
  );
  const updatedAgents = hydrateAgentMetrics(
    existingDataset.agents.length > 0 ? existingDataset.agents : DEFAULT_AGENTS,
    merged,
    salonSocialRes.socialTrends.length,
    completedAt,
  );

  const draftDataset: SoukPulseDataset = {
    updatedAt: completedAt,
    storageMode: existingDataset.storageMode,
    models: merged,
    socialTrends: salonSocialRes.socialTrends,
    salons: existingDataset.salons.length > 0 ? existingDataset.salons : SALON_EVENTS,
    outlierBrands: updatedBrands,
    agents: updatedAgents,
    recentRuns,
  };

  const savedMode = await saveDataset(draftDataset);
  const finalDataset: SoukPulseDataset = {
    ...draftDataset,
    storageMode: savedMode,
  };

  return {
    dataset: finalDataset,
    summary,
  };
}
