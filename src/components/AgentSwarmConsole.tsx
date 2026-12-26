"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Cpu,
  Flame,
  Hammer,
  Layers,
  Loader2,
  Play,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
} from "lucide-react";
import type {
  AgentId,
  AgentLogEntry,
  AgentProfile,
  CraftCategoryId,
  HuntRunSummary,
  OrchestratorTrendDigest,
  RejectedItemAudit,
} from "@/types/soukpulse";

const CATEGORY_OPTIONS: Array<{ value: CraftCategoryId | "all"; label: string }> = [
  { value: "all", label: "All 8 Craft Categories" },
  { value: "cuivre-lamps", label: "Cuivre & Brass Lamps" },
  { value: "raffia-lamps", label: "Raffia Lamps & Lighting" },
  { value: "rugs", label: "Rugs & Textiles" },
  { value: "tabourets", label: "Tabourets & Woodcraft" },
  { value: "leather-bags-belts", label: "Leather Bags & Belts" },
  { value: "babouches", label: "Babouches & Footwear" },
  { value: "ceramics", label: "Ceramics & Tadelakt" },
  { value: "home-decor", label: "Home Decor & Baskets" },
];

const CATEGORY_SHORT_LABELS: Record<CraftCategoryId, string> = {
  "cuivre-lamps": "Cuivre Lamps",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Rugs & Textiles",
  tabourets: "Tabourets",
  "leather-bags-belts": "Leatherwork",
  babouches: "Babouches",
  ceramics: "Ceramics",
  "home-decor": "Home Decor",
};

const QUICK_MISSIONS: Array<{ label: string; query: string; category: CraftCategoryId | "all" }> = [
  { label: "Hammered cuivre sconces", query: "hammered cuivre sconces", category: "cuivre-lamps" },
  { label: "Fringed raffia pendant", query: "fringed raffia pendant", category: "raffia-lamps" },
  { label: "Square toe babouches", query: "square toe babouches", category: "babouches" },
  { label: "Checkerboard Beni Ourain", query: "checkerboard beni ourain", category: "rugs" },
  { label: "Braided leather belts", query: "braided leather belt", category: "leather-bags-belts" },
];

const HUNT_PIPELINE_STAGES = [
  {
    step: 1,
    title: "Dispatching Orchestrator",
    detail: "Allocating mission targets across 6 agents",
    icon: Cpu,
  },
  {
    step: 2,
    title: "Crawling 24 Moroccan Atelier Feeds",
    detail: "Harvesting Shopify & WooCommerce boutiques",
    icon: Store,
  },
  {
    step: 3,
    title: "Scouting Salons & TikTok/IG",
    detail: "Scoring NY NOW, Maison&Objet & social velocity",
    icon: Compass,
  },
  {
    step: 4,
    title: "Running Maâlem Authenticity Gatekeeper",
    detail: "Blocking off-topic & non-Moroccan noise",
    icon: ShieldCheck,
  },
  {
    step: 5,
    title: "Synthesizing Atelier Margins & Brief",
    detail: "Computing MAD workshop yields & top picks",
    icon: Sparkles,
  },
] as const;

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function formatLogClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toISOString().slice(11, 19);
}

function formatRunDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function getAgentBadgeStyles(agentId: AgentId): string {
  switch (agentId) {
    case "orchestrator":
      return "bg-[#B84A27]/25 text-[#F4A286] border-[#B84A27]/50";
    case "boutique-hunter":
      return "bg-[#0E4D45]/35 text-[#6ED4C4] border-[#0E4D45]/60";
    case "salon-hunter":
      return "bg-[#C58638]/25 text-[#F2CB88] border-[#C58638]/50";
    case "social-hunter":
      return "bg-[#9E3B5A]/30 text-[#F39BB7] border-[#9E3B5A]/50";
    case "authenticity-gatekeeper":
      return "bg-[#0E4D45]/50 text-[#7EE5C5] border-[#26A688]/65";
    case "craft-analyst":
      return "bg-[#1B4B8A]/35 text-[#8FB9F5] border-[#1B4B8A]/60";
  }
}

function getAgentIcon(agentId: AgentId) {
  switch (agentId) {
    case "orchestrator":
      return Cpu;
    case "boutique-hunter":
      return Store;
    case "salon-hunter":
      return Compass;
    case "social-hunter":
      return Flame;
    case "authenticity-gatekeeper":
      return ShieldCheck;
    case "craft-analyst":
      return Hammer;
  }
}

function getTriggerBadge(trigger: HuntRunSummary["trigger"]): { label: string; className: string } {
  switch (trigger) {
    case "vercel-cron":
      return {
        label: "vercel-cron",
        className: "bg-[#1B4B8A]/10 text-[#1B4B8A] border-[#1B4B8A]/25",
      };
    case "github-actions":
      return {
        label: "github-actions",
        className: "bg-[#0E4D45]/10 text-[#0E4D45] border-[#0E4D45]/25",
      };
    case "manual":
      return {
        label: "manual",
        className: "bg-[#B84A27]/10 text-[#B84A27] border-[#B84A27]/25",
      };
    case "seed-live":
      return {
        label: "seed-live",
        className: "bg-[#C58638]/15 text-[#8A5A1A] border-[#C58638]/35",
      };
  }
}

function getLevelStyles(level: AgentLogEntry["level"]): string {
  switch (level) {
    case "success":
      return "text-[#6ED4C4]";
    case "signal":
      return "text-[#F2CB88]";
    case "warn":
      return "text-[#F49373]";
    case "info":
    default:
      return "text-[#E7DDD0]";
  }
}

function LiveHuntPipeline() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveIndex((prev) =>
        prev < HUNT_PIPELINE_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 1800);

    return () => window.clearInterval(interval);
  }, []);

  const progressPct = Math.round(((activeIndex + 1) / HUNT_PIPELINE_STAGES.length) * 100);

  return (
    <section
      aria-live="polite"
      aria-label="Live Multi-Stage AI Hunt Pipeline"
      className="relative overflow-hidden rounded-2xl border border-[#C58638]/50 bg-[#1D1916] p-5 text-[#F4ECE1] shadow-lg sm:p-6"
    >
      {/* Top animated progress hairline */}
      <div className="absolute inset-x-0 top-0 h-1 bg-[#2E2621]">
        <div
          className="h-full bg-gradient-to-r from-[#B84A27] via-[#C58638] to-[#26A688] transition-all duration-700 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B84A27] opacity-80" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#E06840]" />
          </span>
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#F7DFB3]">
            Live Multi-Stage Hunt Pipeline Executing
          </h3>
        </div>
        <span className="font-mono text-xs text-[#7EE5C5]">
          Stage {activeIndex + 1}/{HUNT_PIPELINE_STAGES.length} •{" "}
          {HUNT_PIPELINE_STAGES[activeIndex].title}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-5">
        {HUNT_PIPELINE_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isCompleted = idx < activeIndex;
          const isActive = idx === activeIndex;

          return (
            <div
              key={stage.step}
              className={`relative flex flex-col justify-between rounded-xl border p-3.5 transition-all duration-500 ${
                isActive
                  ? "border-[#C58638] bg-gradient-to-b from-[#2E241E] to-[#241C17] shadow-[0_0_24px_-6px_rgba(197,134,56,0.45)]"
                  : isCompleted
                    ? "border-[#0E4D45]/70 bg-[#0E4D45]/20"
                    : "border-[#322A24] bg-[#241E1A]/60 opacity-65"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                    isActive
                      ? "border-[#C58638]/70 bg-[#B84A27]/25 text-[#F7DFB3]"
                      : isCompleted
                        ? "border-[#26A688]/50 bg-[#0E4D45]/50 text-[#7EE5C5]"
                        : "border-[#3D332C] bg-[#1B1714] text-[#8E8173]"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 text-[#7EE5C5]" aria-hidden="true" />
                  ) : isActive ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#F4A286]" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>

                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    isActive
                      ? "animate-pulse bg-[#B84A27]/30 text-[#F4A286]"
                      : isCompleted
                        ? "bg-[#0E4D45]/45 text-[#7EE5C5]"
                        : "bg-[#2C241F] text-[#9B8F82]"
                  }`}
                >
                  {isCompleted ? "Done" : isActive ? "Active" : `0${stage.step}`}
                </span>
              </div>

              <div className="mt-3">
                <p
                  className={`text-xs font-semibold leading-snug ${
                    isActive
                      ? "text-[#FBF8F2]"
                      : isCompleted
                        ? "text-[#DDF5EE]"
                        : "text-[#B6A99B]"
                  }`}
                >
                  {stage.step}. {stage.title}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[#9B8F82]">
                  {stage.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AgentSwarmConsole({
  agents,
  recentRuns,
  isHunting,
  liveLogs,
  onRunHunt,
  rejectedAudit,
  trendDigest,
  onSelectModelById,
}: {
  agents: AgentProfile[];
  recentRuns: HuntRunSummary[];
  isHunting: boolean;
  liveLogs: AgentLogEntry[];
  onRunHunt: (options?: {
    focusQuery?: string;
    category?: CraftCategoryId | "all";
  }) => Promise<void>;
  rejectedAudit?: RejectedItemAudit[];
  trendDigest?: OrchestratorTrendDigest;
  onSelectModelById?: (modelId: string) => void;
}) {
  const [focusQuery, setFocusQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CraftCategoryId | "all">("all");
  const [logAgentFilter, setLogAgentFilter] = useState<AgentId | "all">("all");
  const [isAuditExpanded, setIsAuditExpanded] = useState(true);

  const orchestrator = useMemo(
    () => agents.find((a) => a.id === "orchestrator") ?? agents[0],
    [agents]
  );

  const specialists = useMemo(
    () => agents.filter((a) => a.id !== orchestrator?.id),
    [agents, orchestrator]
  );

  const displayedLogs = useMemo(() => {
    const base = liveLogs.length > 0 ? liveLogs : (recentRuns[0]?.logs ?? []);
    if (logAgentFilter === "all") return base;
    return base.filter((entry) => entry.agentId === logAgentFilter);
  }, [liveLogs, recentRuns, logAgentFilter]);

  const auditEntries = useMemo(() => rejectedAudit ?? [], [rejectedAudit]);

  const connectorDropPositions = useMemo(() => {
    const count = Math.max(1, specialists.length);
    if (count === 1) return ["50%"];
    return Array.from({ length: count }, (_, idx) => `${(idx / (count - 1)) * 100}%`);
  }, [specialists.length]);

  const handleDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isHunting) return;
    await onRunHunt({
      focusQuery: focusQuery.trim() || undefined,
      category: selectedCategory,
    });
  };

  return (
    <div className="space-y-8">
      {/* Top Hero Mission Dispatch Bar */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm sm:p-7">
        <div className="brass-divider absolute inset-x-0 top-0 h-[3px]" />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 text-xs font-medium text-[#6C6054]">
              <Radio
                className={`h-3.5 w-3.5 ${
                  isHunting ? "animate-pulse text-[#B84A27]" : "text-[#0E4D45]"
                }`}
              />
              <span className="font-mono uppercase tracking-wider">
                {isHunting ? "Live Mission In Progress" : "Swarm Command Deck"}
              </span>
            </div>
            <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#191512] sm:text-4xl">
              Dispatch the AI Hunter Swarm
            </h2>
            <p className="text-sm leading-relaxed text-[#6C6054]">
              Direct <strong className="font-semibold text-[#191512]">El-Maâlem Orchestrator</strong>{" "}
              and its {specialists.length} specialist agents — including the{" "}
              <strong className="font-semibold text-[#0E4D45]">
                Maâlem Authenticity Gatekeeper
              </strong>{" "}
              — toward a specific craft silhouette, material, or category.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] px-4 py-2.5 text-xs lg:self-auto">
            <Bot className="h-4 w-4 text-[#B84A27]" />
            <div>
              <p className="font-semibold text-[#191512]">{agents.length} Autonomous Agents</p>
              <p className="font-mono text-[11px] text-[#6C6054]">
                {recentRuns.length} logged {recentRuns.length === 1 ? "run" : "runs"} • 24/7 Cloud Ready
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleDeploy} className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6054]" />
            <input
              type="text"
              value={focusQuery}
              onChange={(e) => setFocusQuery(e.target.value)}
              placeholder='Custom mission focus: e.g. "hammered cuivre sconces", "fringed raffia pendant"...'
              className="w-full rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] py-3 pl-10 pr-4 text-sm text-[#191512] placeholder:text-[#8E8173] focus:border-[#B84A27] focus:bg-[#FBF8F2] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/15"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Target craft category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as CraftCategoryId | "all")}
              className="w-full rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] px-3.5 py-3 text-sm font-medium text-[#191512] focus:border-[#B84A27] focus:bg-[#FBF8F2] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/15"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={isHunting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#B84A27] px-5 py-3 text-sm font-semibold text-[#FBF8F2] shadow-sm transition hover:bg-[#9E3D1E] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isHunting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Swarm Hunting Live…</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Deploy AI Hunter Swarm</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Quick Mission Focus Presets */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#6C6054]">
            Quick Missions:
          </span>
          {QUICK_MISSIONS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setFocusQuery(preset.query);
                setSelectedCategory(preset.category);
              }}
              className="cursor-pointer rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 text-xs text-[#4A4037] transition hover:border-[#C58638] hover:bg-[#EFE7D8] hover:text-[#191512]"
            >
              “{preset.label}”
            </button>
          ))}
        </div>
      </section>

      {/* Live Multi-Stage Animated Hunt Pipeline */}
      {isHunting && <LiveHuntPipeline />}

      {/* AI Craft Intelligence Brief Card (when trendDigest is present) */}
      {trendDigest && (
        <section className="relative overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm sm:p-7">
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#0E4D45] via-[#C58638] to-[#B84A27]" />

          <div className="pl-2 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-3xl space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B84A27]/30 bg-[#B84A27]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B84A27]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    AI Craft Intelligence Brief
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#0E4D45]/30 bg-[#0E4D45]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0E4D45]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {Math.round(trendDigest.authenticityPassRate)}% Authentic
                  </span>
                  {trendDigest.totalRejectedNoise > 0 && (
                    <span className="rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 font-mono text-[10px] text-[#6C6054]">
                      {trendDigest.totalRejectedNoise} off-topic blocked
                    </span>
                  )}
                </div>

                <h3 className="font-editorial text-2xl font-semibold leading-tight text-[#191512] sm:text-[28px]">
                  {trendDigest.headline}
                </h3>
                <p className="text-sm leading-relaxed text-[#4A4037]">
                  {trendDigest.executiveSummary}
                </p>
              </div>

              <span className="shrink-0 font-mono text-[11px] text-[#6C6054]">
                Synthesized {formatRelativeTime(trendDigest.generatedAt)}
              </span>
            </div>

            {/* Trending Materials Pills */}
            {trendDigest.trendingMaterials.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6C6054]">
                  Hot Materials:
                </span>
                {trendDigest.trendingMaterials.map((mat) => (
                  <span
                    key={mat.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-1 text-xs font-medium text-[#191512]"
                  >
                    <span>{mat.name}</span>
                    <span className="rounded-full bg-[#EFE7D8] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#8E5B1E]">
                      {mat.count}
                    </span>
                  </span>
                ))}
              </div>
            )}

            {/* Top Production Picks */}
            {trendDigest.topProductionPicks.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6C6054]">
                    Top Production Picks — Click to Open Maâlem Spec Dossier
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {trendDigest.topProductionPicks.map((pick, index) => (
                    <button
                      key={pick.modelId}
                      type="button"
                      onClick={() => onSelectModelById?.(pick.modelId)}
                      className="group flex cursor-pointer flex-col justify-between rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#B84A27]/70 hover:bg-[#FBF8F2] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B84A27]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#B84A27]">
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#B84A27] font-mono text-[9px] text-[#FBF8F2]">
                              {index + 1}
                            </span>
                            {CATEGORY_SHORT_LABELS[pick.category] ?? pick.category}
                          </span>
                          <span className="rounded-md bg-[#0E4D45]/12 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0E4D45]">
                            {pick.marginMultiplier.toFixed(1)}×
                          </span>
                        </div>

                        <h4 className="font-editorial mt-2 text-lg font-semibold leading-snug text-[#191512] transition-colors group-hover:text-[#B84A27] line-clamp-2">
                          {pick.title}
                        </h4>

                        <p className="mt-1.5 text-xs leading-relaxed text-[#5A4F45] line-clamp-2">
                          {pick.whyProduceNow}
                        </p>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between border-t border-[#E2D6C3] pt-2.5 font-mono text-[11px]">
                        <span className="text-[#6C6054]">
                          {pick.estWorkshopCostMad.toLocaleString("en-US")} MAD
                          {pick.retailUsd !== null ? ` → $${Math.round(pick.retailUsd)}` : ""}
                        </span>
                        <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-[#B84A27]">
                          Spec
                          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Visual Orchestrator + Specialist Hunter Agents Hierarchy */}
      <section className="space-y-0">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#191512]">
              Orchestrator &amp; Specialist Swarm Architecture
            </h3>
            <p className="text-xs text-[#6C6054]">
              Parallel multi-agent dispatch from El-Maâlem Orchestrator to {specialists.length}{" "}
              specialized craft intelligence &amp; authenticity agents
            </p>
          </div>
          <span className="hidden rounded-full border border-[#E2D6C3] bg-[#FBF8F2] px-3 py-1 font-mono text-[11px] text-[#6C6054] sm:inline-flex sm:items-center sm:gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#C58638]" />
            1 Orchestrator → {specialists.length} Specialists
          </span>
        </div>

        {/* Top Tier: El-Maâlem Orchestrator */}
        {orchestrator && (
          <div className="mx-auto max-w-3xl">
            <div className="relative rounded-2xl border-2 border-[#C58638]/60 bg-[#FBF8F2] p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#B84A27]/30 bg-[#B84A27]/10 text-[#B84A27]">
                    <Cpu className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-editorial text-2xl font-semibold text-[#191512]">
                        {orchestrator.name}
                      </h4>
                      <span className="rounded-md bg-[#EFE7D8] px-2 py-0.5 text-xs font-medium text-[#6C6054]">
                        {orchestrator.arabicTitle}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#B84A27]">
                      {orchestrator.role}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full animate-pulse-soft ${
                      isHunting || orchestrator.status === "hunting"
                        ? "bg-[#B84A27]"
                        : orchestrator.status === "error"
                          ? "bg-red-600"
                          : "bg-[#0E4D45]"
                    }`}
                  />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#191512]">
                    {isHunting
                      ? "Dispatching Swarm"
                      : orchestrator.status === "completed"
                        ? "Online • Ready"
                        : orchestrator.status}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#4A4037]">{orchestrator.mission}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2D6C3] pt-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {orchestrator.targets.map((target) => (
                    <span
                      key={target}
                      className="rounded-md border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 text-[11px] font-medium text-[#5A4F45]"
                    >
                      {target}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-4 font-mono text-[11px] text-[#6C6054]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#C58638]" />
                    {orchestrator.cadence}
                  </span>
                  <span>Last: {formatRelativeTime(orchestrator.lastRunAt)}</span>
                  <span className="font-semibold text-[#0E4D45]">
                    {orchestrator.totalDiscovered} orchestrated
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Visual Dispatch Connector Lines */}
        <div className="hidden xl:block" aria-hidden="true">
          <div className="mx-auto flex flex-col items-center">
            <div
              className={`h-7 w-[2px] transition-colors ${
                isHunting ? "bg-[#B84A27]" : "bg-[#C58638]/60"
              }`}
            />
            <div
              className={`relative h-7 ${
                specialists.length >= 5 ? "w-[80%]" : "w-[76%]"
              }`}
            >
              <div
                className={`absolute inset-x-0 top-0 h-[2px] transition-colors ${
                  isHunting ? "bg-[#B84A27]" : "bg-[#C58638]/60"
                }`}
              />
              {connectorDropPositions.map((leftPos, idx) => (
                <div
                  key={idx}
                  style={{ left: leftPos }}
                  className={`absolute top-0 h-7 w-[2px] -translate-x-1/2 ${
                    isHunting ? "bg-[#B84A27]" : "bg-[#C58638]/60"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Compact connector for smaller viewports */}
        <div className="flex justify-center py-2 xl:hidden" aria-hidden="true">
          <div className={`h-6 w-[2px] ${isHunting ? "bg-[#B84A27]" : "bg-[#C58638]/60"}`} />
        </div>

        {/* Bottom Tier: 5 Specialist Hunter & Gatekeeper Cards */}
        <div
          className={`grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 ${
            specialists.length >= 5 ? "xl:grid-cols-5" : "xl:grid-cols-4"
          }`}
        >
          {specialists.map((agent) => {
            const Icon = getAgentIcon(agent.id);
            const activeStatus = isHunting ? "hunting" : agent.status;
            const isGatekeeper = agent.id === "authenticity-gatekeeper";

            return (
              <article
                key={agent.id}
                className={`flex flex-col justify-between rounded-2xl border bg-[#FBF8F2] p-4 shadow-sm transition sm:p-5 xl:p-4 ${
                  isGatekeeper
                    ? "border-[#0E4D45]/45 ring-1 ring-[#0E4D45]/10 hover:border-[#0E4D45]"
                    : "border-[#E2D6C3] hover:border-[#C58638]/80"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                        isGatekeeper
                          ? "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]"
                          : "border-[#E2D6C3] bg-[#F7F2E9]"
                      }`}
                      style={isGatekeeper ? undefined : { color: agent.accentColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                        activeStatus === "hunting" || activeStatus === "analyzing"
                          ? "border-[#B84A27]/35 bg-[#B84A27]/10 text-[#B84A27]"
                          : activeStatus === "error"
                            ? "border-red-300 bg-red-50 text-red-700"
                            : "border-[#0E4D45]/25 bg-[#0E4D45]/10 text-[#0E4D45]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activeStatus === "hunting" || activeStatus === "analyzing"
                            ? "animate-ping bg-[#B84A27]"
                            : "bg-[#0E4D45]"
                        }`}
                      />
                      {activeStatus}
                    </span>
                  </div>

                  <div className="mt-3.5">
                    <h4 className="font-editorial text-xl font-semibold leading-snug text-[#191512]">
                      {agent.name}
                    </h4>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#6C6054]">
                      <span>{agent.arabicTitle}</span>
                      <span>•</span>
                      <span
                        className={`truncate font-medium ${
                          isGatekeeper ? "text-[#0E4D45]" : ""
                        }`}
                      >
                        {agent.role}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#5A4F45]">{agent.mission}</p>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {agent.targets.slice(0, 3).map((target) => (
                      <span
                        key={target}
                        className={`rounded-md border px-2 py-0.5 text-[10.5px] ${
                          isGatekeeper
                            ? "border-[#0E4D45]/20 bg-[#0E4D45]/[0.06] text-[#0E4D45]"
                            : "border-[#E2D6C3] bg-[#F7F2E9] text-[#4A4037]"
                        }`}
                      >
                        {target}
                      </span>
                    ))}
                    {agent.targets.length > 3 && (
                      <span className="rounded-md bg-[#EFE7D8] px-2 py-0.5 font-mono text-[10px] text-[#6C6054]">
                        +{agent.targets.length - 3}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-[#E2D6C3] pt-3 font-mono text-[11px] text-[#6C6054]">
                  <div className="flex items-center justify-between gap-2">
                    <span>Cadence</span>
                    <span className="truncate font-medium text-[#191512]">{agent.cadence}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Last Sweep</span>
                    <span>{formatRelativeTime(agent.lastRunAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>{isGatekeeper ? "Verified" : "Discovered"}</span>
                    <span className="font-semibold text-[#0E4D45]">
                      {agent.totalDiscovered} items
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live Mission Telemetry Log — Espresso #1D1916 Console */}
      <section className="overflow-hidden rounded-2xl border border-[#382F29] bg-[#1D1916] text-[#F4ECE1] shadow-md">
        <div className="flex flex-col gap-3 border-b border-[#332B25] bg-[#171310] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-[#C58638]" />
            <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-[#F4ECE1]">
              Live Mission Telemetry Log
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase ${
                isHunting
                  ? "border-[#B84A27]/60 bg-[#B84A27]/20 text-[#F4A286]"
                  : "border-[#0E4D45]/60 bg-[#0E4D45]/25 text-[#6ED4C4]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isHunting ? "animate-ping bg-[#F4A286]" : "bg-[#6ED4C4]"
                }`}
              />
              {isHunting ? "Streaming Live" : `${displayedLogs.length} Events`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All Agents" },
                { id: "orchestrator", label: "Orchestrator" },
                { id: "boutique-hunter", label: "Boutiques" },
                { id: "salon-hunter", label: "Salons" },
                { id: "social-hunter", label: "Social" },
                { id: "authenticity-gatekeeper", label: "Gatekeeper" },
                { id: "craft-analyst", label: "Analyst" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLogAgentFilter(tab.id)}
                className={`cursor-pointer rounded-md px-2 py-1 font-mono text-[10px] transition ${
                  logAgentFilter === tab.id
                    ? "bg-[#C58638]/25 text-[#F2CB88]"
                    : "text-[#A79B8E] hover:bg-[#2A231E] hover:text-[#F4ECE1]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[340px] space-y-2 overflow-y-auto p-4 font-mono text-xs sm:p-5">
          {displayedLogs.length === 0 ? (
            <div className="flex items-center gap-2 py-6 text-[#9B8F82]">
              <Activity className="h-4 w-4 text-[#C58638]" />
              <span>
                No telemetry entries match this filter yet. Deploy the AI Hunter Swarm above to
                stream live harvest logs.
              </span>
            </div>
          ) : (
            displayedLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1.5 rounded-lg border border-[#2C2520] bg-[#241E1A]/75 px-3 py-2 sm:flex-row sm:items-center sm:gap-3"
              >
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] text-[#9B8F82]">{formatLogClock(log.timestamp)}</span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${getAgentBadgeStyles(
                      log.agentId
                    )}`}
                  >
                    {log.agentName}
                  </span>
                </div>

                <p className={`flex-1 leading-relaxed ${getLevelStyles(log.level)}`}>{log.message}</p>

                <div className="flex shrink-0 items-center gap-2">
                  {log.source && (
                    <span className="rounded bg-[#312923] px-2 py-0.5 text-[10px] text-[#CFC3B5]">
                      {log.source}
                    </span>
                  )}
                  {typeof log.itemsFound === "number" && log.itemsFound > 0 && (
                    <span className="rounded bg-[#0E4D45]/40 px-2 py-0.5 text-[10px] font-semibold text-[#6ED4C4]">
                      +{log.itemsFound} found
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Maâlem Gatekeeper Rejection Audit Panel */}
      <section className="overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] shadow-sm">
        <button
          type="button"
          onClick={() => setIsAuditExpanded((prev) => !prev)}
          aria-expanded={isAuditExpanded}
          className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-[#E2D6C3] bg-[#F7F2E9]/70 px-5 py-4 text-left transition hover:bg-[#EFE7D8]/60 sm:px-6"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-editorial text-xl font-semibold text-[#191512] sm:text-2xl">
                  Gatekeeper Noise Filter — Blocked Non-Moroccan Items
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    auditEntries.length > 0
                      ? "border-[#B84A27]/35 bg-[#B84A27]/10 text-[#B84A27]"
                      : "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]"
                  }`}
                >
                  {auditEntries.length > 0 ? (
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  )}
                  {auditEntries.length} blocked
                </span>
              </div>
              <p className="text-xs text-[#6C6054]">
                Real-time authenticity audit proving European vintage, food jars, canvas art, and
                non-Moroccan clutter are intercepted before entering the catalog
              </p>
            </div>
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2D6C3] bg-[#FBF8F2] text-[#6C6054]">
            {isAuditExpanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {isAuditExpanded && (
          <div className="max-h-[300px] overflow-y-auto p-4 sm:p-5">
            {auditEntries.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-[#0E4D45]/25 bg-[#0E4D45]/[0.06] px-4 py-4 text-sm text-[#0E4D45]">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="font-medium">
                  100% pure Moroccan craft stream — 0 off-topic items passed the gate.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {auditEntries.map((item, idx) => (
                  <div
                    key={`${item.sourceName}-${item.title}-${idx}`}
                    className="flex flex-col gap-2 rounded-xl border border-[#E2D6C3] bg-[#F7F2E9]/85 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-[#191512] line-through decoration-[#B84A27]/55">
                          {item.title}
                        </span>
                        <span className="rounded-md border border-[#E2D6C3] bg-[#FBF8F2] px-2 py-0.5 font-mono text-[10px] text-[#6C6054]">
                          {item.sourceName}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#B84A27]/35 bg-[#B84A27]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#9E3516]">
                        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {item.reason}
                      </span>
                      <span className="font-mono text-[10px] text-[#8E8173]">
                        {formatRelativeTime(item.rejectedAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Recent Cloud & On-Demand Hunt History Table */}
      <section className="overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] shadow-sm">
        <div className="flex flex-col gap-2 border-b border-[#E2D6C3] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#191512]">
              Recent Cloud &amp; On-Demand Hunt History
            </h3>
            <p className="text-xs text-[#6C6054]">
              Verified ledger of scheduled cloud sweeps and manual craftsman dispatches
            </p>
          </div>
          <span className="font-mono text-xs text-[#6C6054]">
            Showing latest {recentRuns.length} runs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2D6C3] bg-[#F7F2E9] text-[11px] font-semibold uppercase tracking-wider text-[#6C6054]">
                <th className="px-6 py-3">Completed</th>
                <th className="px-4 py-3">Trigger Source</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Sources Succeeded</th>
                <th className="px-4 py-3">New Models</th>
                <th className="px-6 py-3">AI Engine Used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2D6C3]/80">
              {recentRuns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-sm text-[#6C6054]">
                    No hunt runs recorded yet. Click “Deploy AI Hunter Swarm” to launch your first
                    live sweep.
                  </td>
                </tr>
              ) : (
                recentRuns.map((run) => {
                  const triggerMeta = getTriggerBadge(run.trigger);
                  const successRatio =
                    run.sourcesScanned > 0
                      ? Math.round((run.sourcesSucceeded / run.sourcesScanned) * 100)
                      : 100;

                  return (
                    <tr key={run.runId} className="transition hover:bg-[#F7F2E9]/70">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-[#191512]">
                          {formatRunDate(run.completedAt)}
                        </div>
                        <div className="font-mono text-[11px] text-[#6C6054]">{run.runId}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${triggerMeta.className}`}
                        >
                          {triggerMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#191512]">
                        {(run.durationMs / 1000).toFixed(1)}s
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-[#191512]">
                            {run.sourcesSucceeded}/{run.sourcesScanned}
                          </span>
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#E2D6C3]">
                            <div
                              className="h-full rounded-full bg-[#0E4D45]"
                              style={{ width: `${Math.min(100, successRatio)}%` }}
                            />
                          </div>
                          {run.sourcesSucceeded === run.sourcesScanned ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#0E4D45]" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 text-[#C58638]" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-md bg-[#0E4D45]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#0E4D45]">
                            +{run.newModelsFound} new
                          </span>
                          <span className="font-mono text-[11px] text-[#6C6054]">
                            ({run.totalModels} total)
                          </span>
                          {typeof run.rejectedCount === "number" && run.rejectedCount > 0 && (
                            <span className="rounded-md bg-[#B84A27]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B84A27]">
                              {run.rejectedCount} blocked
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#191512]">
                          <Sparkles
                            className={`h-3.5 w-3.5 ${
                              run.aiSynthesisUsed ? "text-[#B84A27]" : "text-[#C58638]"
                            }`}
                          />
                          <span>{run.aiProvider}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
