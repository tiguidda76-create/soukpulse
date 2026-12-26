"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Bot,
  CheckCircle2,
  Cloud,
  Compass,
  Copy,
  Flame,
  Loader2,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CATEGORIES } from "@/lib/catalog-meta";
import type {
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  HuntRunSummary,
  SoukPulseDataset,
} from "@/types/soukpulse";
import { ModelCatalogSection } from "./ModelCatalogSection";
import { ModelCard } from "./ModelCard";
import { AtelierSpecModal } from "./AtelierSpecModal";
import { AgentSwarmConsole } from "./AgentSwarmConsole";
import { SalonsOutliersView } from "./SalonsOutliersView";
import { SocialViralView } from "./SocialViralView";
import { CloudAutomationPanel } from "./CloudAutomationPanel";

type DashboardTab =
  | "new-models"
  | "ai-team"
  | "salons-outliers"
  | "social-radar"
  | "cloud-24-7"
  | "atelier-queue";

interface ToastState {
  type: "success" | "error";
  title: string;
  detail: string;
}

const STORAGE_KEY = "soukpulse:atelier-queue:v1";

function formatRelativeTime(iso: string, nowMs: number | null): string {
  if (!iso || nowMs === null) return "recently";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "recently";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function ZelligeStarEmblem() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-9 w-9 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill="#FBF8F2"
        stroke="#E2D6C3"
        strokeWidth="1.25"
      />
      {/* 8-point Khatam / Moroccan Zellige Star */}
      <polygon
        points="20,6.5 23.6,13.6 31.5,11.5 28.4,19 33.5,20 28.4,21 31.5,28.5 23.6,26.4 20,33.5 16.4,26.4 8.5,28.5 11.6,21 6.5,20 11.6,19 8.5,11.5 16.4,13.6"
        fill="#B84A27"
        fillOpacity="0.14"
        stroke="#B84A27"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <rect
        x="14.2"
        y="14.2"
        width="11.6"
        height="11.6"
        rx="1.5"
        stroke="#C58638"
        strokeWidth="1.35"
      />
      <rect
        x="14.2"
        y="14.2"
        width="11.6"
        height="11.6"
        rx="1.5"
        transform="rotate(45 20 20)"
        stroke="#0E4D45"
        strokeWidth="1.35"
      />
      <circle cx="20" cy="20" r="2.6" fill="#0E4D45" />
    </svg>
  );
}

export function DashboardShell({
  initialData,
}: {
  initialData: SoukPulseDataset;
}) {
  const [dataset, setDataset] = useState<SoukPulseDataset>(initialData);
  const [activeTab, setActiveTab] = useState<DashboardTab>("new-models");
  const [selectedModel, setSelectedModel] = useState<CraftModel | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [isHunting, setIsHunting] = useState(false);
  const [liveLogs, setLiveLogs] = useState<AgentLogEntry[]>(
    () => initialData.recentRuns[0]?.logs ?? []
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [copiedQueue, setCopiedQueue] = useState(false);

  const mainContentRef = useRef<HTMLDivElement | null>(null);

  // Hydrate saved Atelier Queue from localStorage and keep relative timestamps fresh
  useEffect(() => {
    const hydrateId = window.setTimeout(() => {
      setNowMs(Date.now());
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setSavedIds(
              parsed.filter((v): v is string => typeof v === "string")
            );
          }
        }
      } catch {
        // Ignore storage read errors in restricted contexts
      }
    }, 0);

    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);

    return () => {
      window.clearTimeout(hydrateId);
      window.clearInterval(timer);
    };
  }, []);

  // Auto-dismiss toast after 6.5s
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const handleToggleSave = useCallback((modelId: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(modelId)
        ? prev.filter((id) => id !== modelId)
        : [modelId, ...prev];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const handleClearQueue = useCallback(() => {
    setSavedIds([]);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleFilterBySource = useCallback((sourceName: string) => {
    setSourceFilter(sourceName);
    setActiveTab("new-models");
    window.setTimeout(() => {
      mainContentRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  }, []);

  const handleSelectModelById = useCallback(
    (modelId: string) => {
      const match = dataset.models.find((m) => m.id === modelId);
      if (match) {
        setSelectedModel(match);
      }
    },
    [dataset.models]
  );

  const handleRunHunt = useCallback(
    async (options?: {
      focusQuery?: string;
      category?: CraftCategoryId | "all";
    }) => {
      if (isHunting) return;
      setIsHunting(true);

      const startedIso = new Date().toISOString();
      const focusDesc = options?.focusQuery?.trim()
        ? ` focused on "${options.focusQuery.trim()}"`
        : "";
      const categoryDesc =
        options?.category && options.category !== "all"
          ? ` [${options.category}]`
          : "";

      const optimisticLogs: AgentLogEntry[] = [
        {
          id: `live-dispatch-${Date.now()}`,
          timestamp: startedIso,
          agentId: "orchestrator",
          agentName: "El-Maâlem Orchestrator",
          level: "info",
          message: `Dispatching 5 specialist Moroccan craft agents${focusDesc}${categoryDesc}…`,
        },
        {
          id: `live-boutique-${Date.now() + 1}`,
          timestamp: startedIso,
          agentId: "boutique-hunter",
          agentName: "Outlier Boutique Hunter",
          level: "info",
          message:
            "Querying live Moroccan atelier Shopify & WooCommerce feeds across Marrakech, Fes, Essaouira & global concept boutiques…",
        },
        {
          id: `live-social-${Date.now() + 2}`,
          timestamp: startedIso,
          agentId: "social-hunter",
          agentName: "TikTok & IG Style Hunter",
          level: "info",
          message:
            "Scanning NY NOW, Who's Next Paris, Faire & social hashtag velocity signals…",
        },
        {
          id: `live-gatekeeper-${Date.now() + 3}`,
          timestamp: startedIso,
          agentId: "authenticity-gatekeeper",
          agentName: "Maâlem Authenticity Gatekeeper",
          level: "signal",
          message:
            "Armed Moroccan craft authenticity filter — verifying origin, craft lineage & blocking off-topic clutter…",
        },
      ];
      setLiveLogs(optimisticLogs);

      try {
        const res = await fetch("/api/hunt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            focusQuery: options?.focusQuery?.trim() || undefined,
            category: options?.category || "all",
          }),
        });

        const payload = (await res.json()) as {
          ok?: boolean;
          error?: string;
          dataset?: SoukPulseDataset;
          summary?: HuntRunSummary;
        };

        if (!res.ok || !payload.ok || !payload.dataset) {
          throw new Error(payload.error || `Hunt failed (HTTP ${res.status})`);
        }

        setDataset(payload.dataset);
        setNowMs(Date.now());
        if (payload.summary?.logs && payload.summary.logs.length > 0) {
          setLiveLogs(payload.summary.logs);
        }

        const summary = payload.summary;
        const durationSec = summary
          ? (summary.durationMs / 1000).toFixed(1)
          : "—";

        setToast({
          type: "success",
          title: `AI Swarm Harvested ${summary?.totalModels ?? payload.dataset.models.length} Craft Models`,
          detail: `${summary?.newModelsFound ?? 0} fresh discoveries across ${summary?.sourcesSucceeded ?? 0}/${summary?.sourcesScanned ?? 7} live feeds in ${durationSec}s.`,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unable to reach hunter swarm";
        setLiveLogs((prev) => [
          ...prev,
          {
            id: `live-error-${Date.now()}`,
            timestamp: new Date().toISOString(),
            agentId: "orchestrator",
            agentName: "El-Maâlem Orchestrator",
            level: "warn",
            message: `Hunt interrupted: ${message}`,
          },
        ]);
        setToast({
          type: "error",
          title: "AI Hunter Dispatch Interrupted",
          detail: message,
        });
      } finally {
        setIsHunting(false);
      }
    },
    [isHunting]
  );

  // Derived KPIs
  const kpis = useMemo(() => {
    const total = dataset.models.length;
    const liveHunted = dataset.models.filter((m) => m.isLiveHunted).length;
    const avgMargin =
      total > 0
        ? dataset.models.reduce((acc, m) => acc + m.marginMultiplier, 0) / total
        : 0;
    const activeAgents = dataset.agents.length || 6;
    const authenticityRate =
      typeof dataset.trendDigest?.authenticityPassRate === "number"
        ? Math.round(dataset.trendDigest.authenticityPassRate)
        : 100;
    const blockedCount =
      dataset.trendDigest?.totalRejectedNoise ??
      dataset.rejectedAudit?.length ??
      0;
    return {
      total,
      liveHunted,
      authenticityRate,
      blockedCount,
      avgMargin: avgMargin.toFixed(1),
      activeAgents,
    };
  }, [dataset.models, dataset.agents, dataset.trendDigest, dataset.rejectedAudit]);

  const savedModels = useMemo(() => {
    const idSet = new Set(savedIds);
    return dataset.models.filter((m) => idSet.has(m.id));
  }, [dataset.models, savedIds]);

  const queueEconomics = useMemo(() => {
    const totalWorkshopMad = savedModels.reduce(
      (sum, m) => sum + m.estWorkshopCostMad,
      0
    );
    const totalRetailUsd = savedModels.reduce(
      (sum, m) => sum + (m.priceUsd ?? Math.round((m.estWorkshopCostMad * m.marginMultiplier) / 10)),
      0
    );
    const avgMargin =
      savedModels.length > 0
        ? savedModels.reduce((sum, m) => sum + m.marginMultiplier, 0) /
          savedModels.length
        : 0;
    return {
      totalWorkshopMad,
      totalRetailUsd,
      avgMargin: avgMargin.toFixed(1),
    };
  }, [savedModels]);

  const handleCopyProductionList = useCallback(async () => {
    if (savedModels.length === 0) return;
    const lines = savedModels.map(
      (m, i) =>
        `${i + 1}. ${m.title} (${m.category}) — Region: ${m.atelierSpec.craftRegion} | Est. Workshop: ${m.estWorkshopCostMad} MAD | Outlier Retail: ${m.priceUsd ? `$${m.priceUsd}` : "N/A"} (${m.marginMultiplier}x) | Technique: ${m.atelierSpec.technique}`
    );
    const text = `SoukPulse Atelier Production Queue (${savedModels.length} models)\n${"=".repeat(56)}\n${lines.join("\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQueue(true);
      window.setTimeout(() => setCopiedQueue(false), 2500);
    } catch {
      // Clipboard unavailable
    }
  }, [savedModels]);

  const updatedLabel = formatRelativeTime(dataset.updatedAt, nowMs);

  const tabs: Array<{
    id: DashboardTab;
    label: string;
    shortLabel: string;
    icon: typeof Sparkles;
    badge?: number;
    pulse?: boolean;
  }> = [
    {
      id: "new-models",
      label: "New Models",
      shortLabel: "Models",
      icon: Sparkles,
      badge: dataset.models.length,
    },
    {
      id: "ai-team",
      label: "AI Hunter Team",
      shortLabel: "Hunters",
      icon: Bot,
      pulse: isHunting,
    },
    {
      id: "salons-outliers",
      label: "Salons & Outliers",
      shortLabel: "Salons",
      icon: Compass,
      badge: dataset.salons.length,
    },
    {
      id: "social-radar",
      label: "TikTok & IG Radar",
      shortLabel: "Social",
      icon: Flame,
      badge: dataset.socialTrends.length,
    },
    {
      id: "cloud-24-7",
      label: "Cloud 24/7",
      shortLabel: "Cloud",
      icon: Cloud,
    },
    {
      id: "atelier-queue",
      label: "Atelier Queue",
      shortLabel: "Queue",
      icon: Bookmark,
      badge: savedModels.length,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F2E9] text-[#191512]">
      {/* Editorial Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#E2D6C3] bg-[#F7F2E9]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("new-models")}
            className="flex items-center gap-3 text-left transition-opacity hover:opacity-90"
          >
            <ZelligeStarEmblem />
            <div className="leading-none">
              <div className="flex items-baseline gap-2">
                <span className="font-editorial text-2xl font-semibold tracking-tight text-[#191512]">
                  SoukPulse
                </span>
                <span
                  className="text-sm font-medium text-[#B84A27]"
                  dir="rtl"
                >
                  سوق پالس
                </span>
              </div>
              <p className="mt-0.5 hidden text-[11px] font-medium uppercase tracking-[0.14em] text-[#6C6054] sm:block">
                Moroccan Artisanal Intelligence
              </p>
            </div>
          </button>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Cloud Status Pill */}
            <button
              type="button"
              onClick={() => setActiveTab("cloud-24-7")}
              className="hidden items-center gap-2 rounded-full border border-[#0E4D45]/25 bg-[#0E4D45]/8 px-3 py-1.5 text-xs font-medium text-[#0E4D45] transition-colors hover:bg-[#0E4D45]/14 md:inline-flex"
              title="Inspect 24/7 Cloud Automation"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isHunting
                    ? "animate-ping bg-[#B84A27]"
                    : "animate-pulse-soft bg-[#0E4D45]"
                }`}
              />
              <span>
                {isHunting
                  ? "Cloud Swarm Hunting…"
                  : `Cloud Swarm Active • Updated ${updatedLabel}`}
              </span>
            </button>

            {/* Saved Atelier Queue Counter */}
            <button
              type="button"
              onClick={() => setActiveTab("atelier-queue")}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "atelier-queue"
                  ? "border-[#191512] bg-[#191512] text-[#FBF8F2]"
                  : "border-[#E2D6C3] bg-[#FBF8F2] text-[#191512] hover:border-[#C58638]"
              }`}
              aria-label="Open Saved Atelier Queue"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#C58638]" />
              <span className="hidden sm:inline">Queue</span>
              <span className="rounded-full bg-[#EFE7D8] px-1.5 py-0.5 font-mono text-[11px] text-[#191512]">
                {savedModels.length}
              </span>
            </button>

            {/* Primary Terracotta CTA */}
            <button
              type="button"
              disabled={isHunting}
              onClick={() => void handleRunHunt()}
              className="inline-flex items-center gap-2 rounded-full bg-[#B84A27] px-4 py-2 text-xs font-semibold tracking-wide text-[#FBF8F2] shadow-sm transition-all hover:bg-[#9D3D1F] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-75 sm:px-5 sm:text-sm"
            >
              {isHunting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Hunting…</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Run AI Hunters</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-5 z-50 w-[calc(100vw-2rem)] max-w-md animate-in fade-in slide-in-from-bottom-3 duration-200 sm:right-6">
          <div
            className={`flex items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-md ${
              toast.type === "success"
                ? "border-[#0E4D45]/30 bg-[#FBF8F2]/98 text-[#191512]"
                : "border-[#B84A27]/40 bg-[#FBF8F2]/98 text-[#191512]"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0E4D45]" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B84A27]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#191512]">
                {toast.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#6C6054]">
                {toast.detail}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-[#6C6054] transition-colors hover:bg-[#EFE7D8] hover:text-[#191512]"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Editorial Hero Banner */}
      <section className="zellige-grid border-b border-[#E2D6C3] bg-[#F7F2E9]">
        <div className="mx-auto max-w-7xl px-4 pt-7 pb-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C58638]/35 bg-[#FBF8F2] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E5B1E]">
                <Radio className="h-3 w-3 text-[#B84A27]" />
                <span>
                  Marrakech · Fes · Essaouira · Global Outlier Radar
                </span>
              </div>
              <h1 className="font-editorial mt-3 text-3xl font-semibold tracking-tight text-[#191512] sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
                Moroccan Artisanal Trend Radar &amp; Autonomous AI Hunter Swarm
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6C6054] sm:text-[15px]">
                Live product intelligence across cuivre &amp; raffia lighting,
                Atlas rugs, doum tabourets, Fes leatherwork, and babouches —
                continuously harvested from outlier concept boutiques, NY NOW,
                Who&apos;s Next Paris, Faire, TikTok &amp; Instagram.
              </p>
            </div>

            {/* Mobile cloud status pill */}
            <div className="flex items-center gap-2 text-xs text-[#0E4D45] md:hidden">
              <span className="h-2 w-2 rounded-full bg-[#0E4D45] animate-pulse-soft" />
              <span className="font-medium">
                Cloud Swarm Active • Updated {updatedLabel}
              </span>
            </div>
          </div>

          {/* Live KPI Strip */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] px-4 py-3.5 shadow-[0_1px_2px_rgba(25,21,18,0.03)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                Live Moroccan Models
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#191512]">
                  {kpis.total}
                </span>
                <span className="rounded-full bg-[#0E4D45]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#0E4D45]">
                  {kpis.liveHunted} live
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#0E4D45]/25 bg-[#FBF8F2] px-4 py-3.5 shadow-[0_1px_2px_rgba(25,21,18,0.03)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                Authenticity Verified
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#0E4D45]">
                  {kpis.authenticityRate}%
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0E4D45]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#0E4D45]">
                  <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {kpis.blockedCount} blocked
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] px-4 py-3.5 shadow-[0_1px_2px_rgba(25,21,18,0.03)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                Avg Outlier Margin
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#0E4D45]">
                  {kpis.avgMargin}×
                </span>
                <span className="text-[11px] font-medium text-[#6C6054]">
                  vs atelier MAD
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] px-4 py-3.5 shadow-[0_1px_2px_rgba(25,21,18,0.03)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                Active AI Agents
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-[#1B4B8A]">
                  {kpis.activeAgents}
                </span>
                <span className="font-mono text-[11px] font-medium text-[#6C6054]">
                  6h · 24/7 cloud
                </span>
              </div>
            </div>
          </div>

          {/* Hairline Brass Divider */}
          <div className="brass-divider mt-6 h-px w-full" />

          {/* Clean Tab Navigation Bar */}
          <nav
            aria-label="SoukPulse workspace sections"
            className="mt-4 -mb-px flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    isActive
                      ? "border-[#191512] bg-[#191512] text-[#FBF8F2] shadow-sm"
                      : "border-transparent bg-transparent text-[#6C6054] hover:border-[#E2D6C3] hover:bg-[#FBF8F2] hover:text-[#191512]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-[#C58638]" : "text-[#8E7D6B]"
                    }`}
                  />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  {tab.pulse && (
                    <span className="h-2 w-2 rounded-full bg-[#B84A27] animate-ping" />
                  )}
                  {typeof tab.badge === "number" && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? "bg-[#FBF8F2]/16 text-[#FBF8F2]"
                          : "bg-[#EFE7D8] text-[#6C6054]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Active Section Viewport */}
      <main
        ref={mainContentRef}
        className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8"
      >
        {activeTab === "new-models" && (
          <div className="space-y-6">
            {/* Compact El-Maâlem AI Intelligence Brief Strip */}
            {dataset.trendDigest && (
              <section className="relative overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] px-5 py-4 shadow-[0_2px_10px_-4px_rgba(25,21,18,0.06)] sm:px-6">
                <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#B84A27] via-[#C58638] to-[#0E4D45]" />

                <div className="flex flex-col gap-3.5 pl-1.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B84A27]/30 bg-[#B84A27]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        El-Maâlem AI Intelligence Brief
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#0E4D45]/25 bg-[#0E4D45]/[0.08] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0E4D45]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        {Math.round(dataset.trendDigest.authenticityPassRate)}% Authentic
                      </span>
                    </div>

                    <h2 className="font-editorial text-xl font-semibold leading-snug text-[#191512] sm:text-2xl">
                      {dataset.trendDigest.headline}
                    </h2>

                    {dataset.trendDigest.topProductionPicks.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#6C6054]">
                          Top 3 Breakout Crafts to Produce This Week:
                        </span>
                        {dataset.trendDigest.topProductionPicks
                          .slice(0, 3)
                          .map((pick, idx) => (
                            <button
                              key={pick.modelId}
                              type="button"
                              onClick={() => handleSelectModelById(pick.modelId)}
                              className="group inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 text-xs font-medium text-[#191512] transition hover:border-[#B84A27]/70 hover:bg-[#EFE7D8]"
                              title={`Inspect atelier spec for ${pick.title}`}
                            >
                              <span className="font-mono text-[10px] font-bold text-[#B84A27]">
                                #{idx + 1}
                              </span>
                              <span className="max-w-[200px] truncate">{pick.title}</span>
                              <span className="rounded-full bg-[#0E4D45]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0E4D45]">
                                {pick.marginMultiplier.toFixed(1)}×
                              </span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab("ai-team")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#191512] bg-[#191512] px-4 py-2 text-xs font-semibold text-[#FBF8F2] transition hover:border-[#B84A27] hover:bg-[#B84A27]"
                    >
                      <span>Open Swarm Console</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            <ModelCatalogSection
              models={dataset.models}
              categories={CATEGORIES}
              outlierBrands={dataset.outlierBrands}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onSelectModel={setSelectedModel}
              initialSourceFilter={sourceFilter}
              onClearSourceFilter={() => setSourceFilter(null)}
            />
          </div>
        )}

        {activeTab === "ai-team" && (
          <AgentSwarmConsole
            agents={dataset.agents}
            recentRuns={dataset.recentRuns}
            isHunting={isHunting}
            liveLogs={liveLogs}
            onRunHunt={handleRunHunt}
            rejectedAudit={dataset.rejectedAudit}
            trendDigest={dataset.trendDigest}
            onSelectModelById={handleSelectModelById}
          />
        )}

        {activeTab === "salons-outliers" && (
          <SalonsOutliersView
            salons={dataset.salons}
            outlierBrands={dataset.outlierBrands}
            models={dataset.models}
            onFilterBySource={handleFilterBySource}
          />
        )}

        {activeTab === "social-radar" && (
          <SocialViralView
            trends={dataset.socialTrends}
            models={dataset.models}
            onSelectModel={setSelectedModel}
          />
        )}

        {activeTab === "cloud-24-7" && (
          <CloudAutomationPanel
            storageMode={dataset.storageMode}
            updatedAt={dataset.updatedAt}
            recentRuns={dataset.recentRuns}
            onRunHunt={() => handleRunHunt()}
            isHunting={isHunting}
          />
        )}

        {activeTab === "atelier-queue" && (
          <section className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
                  Maâlem Workshop Production List
                </p>
                <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#191512]">
                  Saved Atelier Queue ({savedModels.length})
                </h2>
                <p className="mt-1 text-sm text-[#6C6054]">
                  Bookmark high-margin trending models to build your next sample
                  run for Faire, NY NOW, or private boutique buyers. Saved
                  automatically in this browser.
                </p>
              </div>

              {savedModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyProductionList()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0E4D45]/30 bg-[#0E4D45] px-3.5 py-2 text-xs font-semibold text-[#FBF8F2] transition-colors hover:bg-[#0A3C36]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>
                      {copiedQueue ? "Brief Copied!" : "Copy Atelier Brief"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearQueue}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] px-3.5 py-2 text-xs font-semibold text-[#6C6054] transition-colors hover:border-[#B84A27]/40 hover:text-[#B84A27]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Queue</span>
                  </button>
                </div>
              )}
            </div>

            {savedModels.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                      Est. Sample Production Cost
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#191512]">
                      {queueEconomics.totalWorkshopMad.toLocaleString()} MAD
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                      Projected Outlier Retail Value
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#0E4D45]">
                      ${queueEconomics.totalRetailUsd.toLocaleString()} USD
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6C6054]">
                      Average Queue Margin
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#B84A27]">
                      {queueEconomics.avgMargin}×
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {savedModels.map((model) => (
                    <ModelCard
                      key={model.id}
                      model={model}
                      isSaved={true}
                      onToggleSave={handleToggleSave}
                      onSelect={setSelectedModel}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="rounded-3xl border border-dashed border-[#D6C5AC] bg-[#FBF8F2] px-6 py-14 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFE7D8] text-[#B84A27]">
                  <Bookmark className="h-5 w-5" />
                </div>
                <h3 className="font-editorial mt-4 text-2xl font-semibold text-[#191512]">
                  Your Atelier Production Queue is Empty
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#6C6054]">
                  Explore the live catalog of cuivre lamps, raffia pendants,
                  Atlas rugs, tabourets, leather bags &amp; babouches, then click
                  the bookmark icon on any model to plan your workshop samples.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("new-models")}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#B84A27] px-5 py-2.5 text-sm font-semibold text-[#FBF8F2] transition-colors hover:bg-[#9D3D1F]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Browse New Models</span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="mt-10 border-t border-[#E2D6C3] bg-[#FBF8F2]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-[#6C6054] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="font-editorial text-base font-semibold text-[#191512]">
              SoukPulse
            </span>
            <span>·</span>
            <span>Built for Moroccan Master Craftsmen (Maâlems)</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span>GitHub Actions 6h Harvest</span>
            <span>•</span>
            <span>Vercel Cron 07:00 UTC</span>
            <span>•</span>
            <span className="text-[#0E4D45]">
              Storage: {dataset.storageMode}
            </span>
          </div>
        </div>
      </footer>

      {/* Atelier Craft Spec & Margin Calculator Modal */}
      <AtelierSpecModal
        model={selectedModel}
        isSaved={selectedModel ? savedIds.includes(selectedModel.id) : false}
        onToggleSave={handleToggleSave}
        onClose={() => setSelectedModel(null)}
      />
    </div>
  );
}
