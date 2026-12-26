import {
  CATEGORIES,
  CURATED_FALLBACK_MODELS,
  DEFAULT_AGENTS,
  OUTLIER_BRANDS,
  SALON_EVENTS,
} from "@/lib/catalog-meta";
import {
  buildOrchestratorTrendDigest,
  evaluateMoroccanAuthenticity,
} from "@/lib/hunters/authenticity-gatekeeper";
import { runApifySocialHunter } from "@/lib/hunters/apify-social-hunter";
import { runBoutiqueHunter } from "@/lib/hunters/boutique-hunter";
import { runFirecrawlHunter } from "@/lib/hunters/firecrawl-hunter";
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
  RejectedItemAudit,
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

const MAX_MODELS_TOTAL = 104;
const MAX_PER_CATEGORY = 13;
const MIN_PER_CATEGORY_FOR_FALLBACK = 3;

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
  const cleanTitle = model.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return `${model.sourceDomain.toLowerCase()}::${cleanTitle}`;
}

function imageKey(model: CraftModel): string {
  return model.imageUrl.split("?")[0].toLowerCase().trim();
}

function filterModelsThroughGatekeeper(
  models: CraftModel[],
  nowIso: string,
): { passed: CraftModel[]; rejected: RejectedItemAudit[] } {
  const passed: CraftModel[] = [];
  const rejected: RejectedItemAudit[] = [];

  for (const model of models) {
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
      rejected.push({
        title: model.title,
        sourceName: model.sourceName,
        reason: auth.reason,
        rejectedAt: nowIso,
      });
      continue;
    }

    passed.push({
      ...model,
      authenticityScore: auth.score,
      authenticityReason: auth.reason,
    });
  }

  return { passed, rejected };
}

function dedupeRejectedAudit(entries: RejectedItemAudit[]): RejectedItemAudit[] {
  const seen = new Set<string>();
  const unique: RejectedItemAudit[] = [];

  for (const item of entries) {
    const key = `${item.sourceName.toLowerCase()}::${item.title.toLowerCase().trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= 30) break;
  }

  return unique;
}

function mergeAndBalanceModels(
  freshModels: CraftModel[],
  existingVerifiedModels: CraftModel[],
): { merged: CraftModel[]; newModelsFound: number } {
  const existingKeys = new Set<string>(existingVerifiedModels.map(dedupeKey));
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  const seenImages = new Set<string>();
  const combined: CraftModel[] = [];

  const pushUnique = (model: CraftModel) => {
    if (!model?.id || !model?.title || !model?.imageUrl) return;
    const key = dedupeKey(model);
    const img = imageKey(model);
    if (seenKeys.has(key) || seenIds.has(model.id) || seenImages.has(img)) return;
    seenKeys.add(key);
    seenIds.add(model.id);
    seenImages.add(img);
    combined.push(model);
  };

  // 1. Fresh live-verified Moroccan craft models take precedence
  for (const model of freshModels) {
    pushUnique(model);
  }

  // 2. Preserve previously verified authentic Moroccan discoveries not in this drop
  for (const model of existingVerifiedModels) {
    pushUnique(model);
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

  // 3. Only top up sparse categories (< 3 live models) with verified real-image Moroccan anchors
  for (const fallback of CURATED_FALLBACK_MODELS) {
    const bucket = buckets.get(fallback.category);
    if (!bucket || bucket.length >= MIN_PER_CATEGORY_FOR_FALLBACK) continue;
    const key = dedupeKey(fallback);
    const img = imageKey(fallback);
    if (seenKeys.has(key) || seenIds.has(fallback.id) || seenImages.has(img)) continue;
    seenKeys.add(key);
    seenIds.add(fallback.id);
    seenImages.add(img);
    bucket.push(fallback);
  }

  const balanced: CraftModel[] = [];
  for (const cat of CATEGORIES) {
    const items = buckets.get(cat.id) ?? [];
    items.sort((a, b) => {
      if (a.isLiveHunted !== b.isLiveHunted) return a.isLiveHunted ? -1 : 1;
      if (b.trendScore !== a.trendScore) return b.trendScore - a.trendScore;
      if ((b.authenticityScore ?? 90) !== (a.authenticityScore ?? 90)) {
        return (b.authenticityScore ?? 90) - (a.authenticityScore ?? 90);
      }
      return b.marginMultiplier - a.marginMultiplier;
    });

    // Interleave across ateliers within each category so no single boutique crowds out others
    const bySource = new Map<string, CraftModel[]>();
    for (const item of items) {
      const list = bySource.get(item.sourceName) ?? [];
      list.push(item);
      bySource.set(item.sourceName, list);
    }

    const queues = Array.from(bySource.values());
    const chosen: CraftModel[] = [];
    while (chosen.length < MAX_PER_CATEGORY && queues.some((q) => q.length > 0)) {
      for (const q of queues) {
        if (chosen.length >= MAX_PER_CATEGORY) break;
        const next = q.shift();
        if (next) chosen.push(next);
      }
    }

    balanced.push(...chosen);
  }

  // Final sort by trendScore + margin + recency and cap total payload at MAX_MODELS_TOTAL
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

  // Dispatch all 4 specialist hunter pipelines in parallel:
  // 1) 25 Pure Moroccan JSON feeds ($0)
  // 2) Trade Salon & Social RSS/LLM Radar ($0 or Gemini/OpenAI)
  // 3) Firecrawl Deep-Web & Protected Salon/Boutique Extractor (auto-activates with FIRECRAWL_API_KEY)
  // 4) Apify Live TikTok & Instagram Hashtag Scraper (auto-activates with APIFY_TOKEN)
  const [boutiqueRes, salonSocialRes, firecrawlRes, apifyRes] = await Promise.all([
    runBoutiqueHunter({
      focusQuery: options?.focusQuery,
      category: options?.category,
    }),
    runSalonAndSocialHunter({
      focusQuery: options?.focusQuery,
    }),
    runFirecrawlHunter({
      focusQuery: options?.focusQuery,
      category: options?.category,
    }),
    runApifySocialHunter({
      focusQuery: options?.focusQuery,
      category: options?.category,
    }),
  ]);

  const nowIso = new Date().toISOString();

  // Audit EVERY cached model and fresh salon/social model through Maâlem Authenticity Gatekeeper
  // so legacy non-Moroccan items (Murano, Tapenade, LRNCE art, Aztec, Unsplash) are automatically purged!
  const salonAudit = filterModelsThroughGatekeeper(salonSocialRes.models, nowIso);
  const existingAudit = filterModelsThroughGatekeeper(existingDataset.models, nowIso);

  const freshCombined = [
    ...firecrawlRes.models,
    ...apifyRes.models,
    ...boutiqueRes.models,
    ...salonAudit.passed,
  ];
  const { merged, newModelsFound } = mergeAndBalanceModels(
    freshCombined,
    existingAudit.passed,
  );

  const rejectedAudit = dedupeRejectedAudit([
    ...firecrawlRes.rejectedAudit,
    ...apifyRes.rejectedAudit,
    ...boutiqueRes.rejectedAudit,
    ...salonAudit.rejected,
    ...existingAudit.rejected,
    ...(existingDataset.rejectedAudit ?? []),
  ]);

  const trendDigest = buildOrchestratorTrendDigest(merged, rejectedAudit);

  const completedMs = Date.now();
  const completedAt = new Date(completedMs).toISOString();
  const durationMs = Math.max(1, completedMs - startedMs);

  const gatekeeperSummaryLog = makeLog(
    "authenticity-gatekeeper",
    "Maâlem Authenticity Gatekeeper",
    "success",
    `Purification complete: ${merged.length} authentic Moroccan craft pieces verified (${trendDigest.authenticityPassRate}% pass rate, ${rejectedAudit.length} off-topic/non-Moroccan items blocked${
      existingAudit.rejected.length > 0 ? `, ${existingAudit.rejected.length} legacy cached items purged` : ""
    }).`,
    "Authenticity Gatekeeper",
    merged.length,
  );

  const analystLog = makeLog(
    "craft-analyst",
    "Atelier Cost & Spec Analyst",
    "signal",
    `Normalized & enriched ${merged.length} pure Moroccan models across all 8 craft categories (${newModelsFound} newly discovered in this mission).`,
    "Atelier Cost Engine",
    merged.length,
  );

  const sourcesScanned =
    boutiqueRes.totalSources + 4 + firecrawlRes.totalSources + apifyRes.totalSources;
  const sourcesSucceeded =
    boutiqueRes.succeededSources + 4 + firecrawlRes.succeededSources + apifyRes.succeededSources;

  const activeEngines: string[] = [salonSocialRes.aiProvider];
  if (firecrawlRes.enabled) activeEngines.push("Firecrawl Deep-Web");
  if (apifyRes.enabled) activeEngines.push("Apify TikTok/IG");
  const combinedProviderLabel = activeEngines.join(" + ");

  const doneLog = makeLog(
    "orchestrator",
    "El-Maâlem Orchestrator",
    "success",
    `Mission complete in ${(durationMs / 1000).toFixed(1)}s — ${sourcesSucceeded}/${sourcesScanned} sources succeeded (${boutiqueRes.succeededSources}/${boutiqueRes.totalSources} pure Moroccan collections${
      firecrawlRes.enabled ? `, Firecrawl +${firecrawlRes.models.length}` : ""
    }${apifyRes.enabled ? `, Apify +${apifyRes.models.length}` : ""}), ${merged.length} 100% authentic pieces ready.`,
    "SoukPulse Cloud",
    merged.length,
  );

  const logs: AgentLogEntry[] = [
    startLog,
    ...boutiqueRes.logs,
    ...firecrawlRes.logs,
    ...apifyRes.logs,
    ...salonSocialRes.logs,
    gatekeeperSummaryLog,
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
    rejectedCount: rejectedAudit.length,
    aiSynthesisUsed: salonSocialRes.aiUsed || firecrawlRes.enabled || apifyRes.enabled,
    aiProvider: combinedProviderLabel,
    logs,
  };

  const recentRuns = [summary, ...existingDataset.recentRuns].slice(0, 15);
  const updatedBrands = hydrateBrandMetrics(OUTLIER_BRANDS, merged, completedAt);
  const updatedAgents = hydrateAgentMetrics(
    DEFAULT_AGENTS,
    merged,
    salonSocialRes.socialTrends.length,
    completedAt,
    rejectedAudit.length,
  );

  const draftDataset: SoukPulseDataset = {
    updatedAt: completedAt,
    storageMode: existingDataset.storageMode,
    models: merged,
    socialTrends: salonSocialRes.socialTrends,
    salons: SALON_EVENTS,
    outlierBrands: updatedBrands,
    agents: updatedAgents,
    recentRuns,
    rejectedAudit,
    trendDigest,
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
