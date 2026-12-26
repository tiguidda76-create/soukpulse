"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { HuntRunSummary, SoukPulseDataset } from "@/types/soukpulse";

interface HealthPayload {
  blobConfigured?: boolean;
  cronSecretConfigured?: boolean;
  geminiConfigured?: boolean;
  openaiConfigured?: boolean;
  apifyConfigured?: boolean;
  firecrawlConfigured?: boolean;
  updatedAt?: string;
  totalModels?: number;
  storageMode?: SoukPulseDataset["storageMode"];
}

function getStorageLabel(mode: SoukPulseDataset["storageMode"]): {
  title: string;
  detail: string;
  badgeClass: string;
} {
  switch (mode) {
    case "vercel-blob":
      return {
        title: "Vercel Blob Persistence",
        detail: "Live dataset persisted across serverless cold starts in cloud Blob storage",
        badgeClass: "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]",
      };
    case "git-snapshot":
      return {
        title: "Git Auto-Commit Snapshot",
        detail: "GitHub Actions commits fresh harvests every 6h and auto-deploys to Vercel",
        badgeClass: "border-[#1B4B8A]/30 bg-[#1B4B8A]/10 text-[#1B4B8A]",
      };
    case "runtime-cache":
      return {
        title: "Runtime Cloud Cache + Snapshot",
        detail: "Loaded from live snapshot with instant warm-instance hunt updates",
        badgeClass: "border-[#C58638]/40 bg-[#C58638]/15 text-[#8A5A1A]",
      };
  }
}

export function CloudAutomationPanel({
  storageMode,
  updatedAt,
  recentRuns,
  onRunHunt,
  isHunting,
}: {
  storageMode: SoukPulseDataset["storageMode"];
  updatedAt: string;
  recentRuns: HuntRunSummary[];
  onRunHunt: () => Promise<void>;
  isHunting: boolean;
}) {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const handleRefreshHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Health check returned ${res.status}`);
      }
      const data = (await res.json()) as HealthPayload;
      setHealth(data);
    } catch (err) {
      setHealthError(err instanceof Error ? err.message : "Could not reach /api/health");
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Health check returned ${res.status}`);
        }
        const data = (await res.json()) as HealthPayload;
        if (!cancelled) {
          setHealth(data);
          setHealthError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setHealthError(err instanceof Error ? err.message : "Could not reach /api/health");
        }
      } finally {
        if (!cancelled) {
          setHealthLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveStorageMode = health?.storageMode ?? storageMode;
  const storageMeta = getStorageLabel(effectiveStorageMode);
  const latestRun = recentRuns[0];
  const lastUpdatedDisplay = new Date(health?.updatedAt ?? updatedAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  });

  const optionalKeys = [
    {
      envVar: "GEMINI_API_KEY",
      label: "Google Gemini Synthesis",
      configured: Boolean(health?.geminiConfigured),
      benefit: "Synthesizes fresh Maâlem workshop briefings & breakout salon/social insights",
    },
    {
      envVar: "OPENAI_API_KEY",
      label: "OpenAI Synthesis Fallback",
      configured: Boolean(health?.openaiConfigured),
      benefit: "Alternative LLM reasoning engine for trend scoring & craft spec enrichment",
    },
    {
      envVar: "CRON_SECRET",
      label: "Vercel Cron Bearer Guard",
      configured: Boolean(health?.cronSecretConfigured),
      benefit: "Protects /api/cron/hunt so only authorized Vercel Cron jobs trigger sweeps",
    },
    {
      envVar: "APIFY_TOKEN",
      label: "Apify Deep Social Scraper",
      configured: Boolean(health?.apifyConfigured),
      benefit: "Unlocks deeper TikTok & Instagram hashtag video/post velocity extraction",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Control Room Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm sm:p-7">
        <div className="brass-divider absolute inset-x-0 top-0 h-[3px]" />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 text-xs font-medium text-[#6C6054]">
              <Cloud className="h-3.5 w-3.5 text-[#1B4B8A]" />
              <span className="font-mono uppercase tracking-wider">Zero-Laptop 24/7 Cloud Control Room</span>
            </div>
            <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#191512]">
              Autonomous Cloud Automation
            </h2>
            <p className="max-w-2xl text-sm text-[#6C6054]">
              Your AI hunters run in the cloud every 6 hours via GitHub Actions and daily at{" "}
              <span className="font-mono text-xs text-[#191512]">07:00 UTC</span> via Vercel Cron — harvesting new
              Moroccan craft models even when your laptop is closed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleRefreshHealth()}
              disabled={healthLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] px-3.5 py-2.5 text-xs font-semibold text-[#4A4037] transition hover:border-[#C58638] hover:text-[#191512] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
              <span>Check Cloud Health</span>
            </button>

            <button
              type="button"
              onClick={() => void onRunHunt()}
              disabled={isHunting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B84A27] px-5 py-2.5 text-xs font-semibold text-[#FBF8F2] shadow-sm transition hover:bg-[#9E3D1E] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isHunting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running Cloud Hunt…</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Trigger Cloud Hunt Now</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status Meta Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#E2D6C3] pt-4 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${storageMeta.badgeClass}`}
          >
            <Database className="h-3.5 w-3.5" />
            {storageMeta.title}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 font-mono text-[11px] text-[#5A4F45]">
            <Clock className="h-3.5 w-3.5 text-[#C58638]" />
            Updated: {lastUpdatedDisplay}
          </span>
          {typeof health?.totalModels === "number" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 font-mono text-[11px] text-[#0E4D45]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {health.totalModels} Live Models Indexed
            </span>
          )}
          {healthError && (
            <span className="rounded-full border border-[#B84A27]/30 bg-[#B84A27]/10 px-3 py-1 font-mono text-[11px] text-[#B84A27]">
              Health check warning: {healthError}
            </span>
          )}
        </div>
      </section>

      {/* Visual Zero-Laptop Cloud Pipeline Diagram */}
      <section className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#191512]">
              Zero-Laptop Cloud Pipeline
            </h3>
            <p className="text-xs text-[#6C6054]">
              End-to-end automated harvest loop from scheduled triggers to live global dashboard
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#0E4D45]">
            ● Always-On Architecture
          </span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
          {/* Stage 1 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#1B4B8A]/30 bg-[#F7F2E9] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#1B4B8A]">
                  01 • Schedulers
                </span>
                <Clock className="h-4 w-4 text-[#1B4B8A]" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-[#191512]">
                GitHub Actions + Vercel Cron
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#5A4F45]">
                Dual autonomous triggers keep trends fresh around the clock without touching a computer.
              </p>
            </div>
            <div className="mt-3 space-y-1 border-t border-[#E2D6C3] pt-2.5 font-mono text-[10px] text-[#4A4037]">
              <div>GH Actions: 0 */6 * * * (6h)</div>
              <div>Vercel Cron: 0 7 * * * (07:00 UTC)</div>
            </div>
          </div>

          <div className="flex items-center justify-center text-[#C58638]">
            <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
          </div>

          {/* Stage 2 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#B84A27]/35 bg-[#F7F2E9] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B84A27]">
                  02 • AI Swarm
                </span>
                <Bot className="h-4 w-4 text-[#B84A27]" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-[#191512]">
                El-Maâlem Orchestrator &amp; 4 Live Hunters
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#5A4F45]">
                Crawls outlier Shopify/WooCommerce APIs, salon &amp; social feeds, and computes MAD workshop costs.
              </p>
            </div>
            <div className="mt-3 border-t border-[#E2D6C3] pt-2.5 font-mono text-[10px] text-[#4A4037]">
              {latestRun
                ? `Last: ${latestRun.sourcesSucceeded}/${latestRun.sourcesScanned} feeds in ${(latestRun.durationMs / 1000).toFixed(1)}s`
                : "7 Live Feeds + Salon/Social Radar"}
            </div>
          </div>

          <div className="flex items-center justify-center text-[#C58638]">
            <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
          </div>

          {/* Stage 3 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#C58638]/40 bg-[#F7F2E9] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8A5A1A]">
                  03 • Persistence
                </span>
                <Database className="h-4 w-4 text-[#C58638]" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-[#191512]">
                Auto-Commit Snapshot + Vercel Blob
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#5A4F45]">
                Commits fresh <code className="font-mono text-[11px]">live-snapshot.json</code> to Git and syncs
                to Vercel Blob when enabled.
              </p>
            </div>
            <div className="mt-3 border-t border-[#E2D6C3] pt-2.5 font-mono text-[10px] text-[#4A4037]">
              Mode: {effectiveStorageMode}
            </div>
          </div>

          <div className="flex items-center justify-center text-[#C58638]">
            <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
          </div>

          {/* Stage 4 */}
          <div className="flex flex-col justify-between rounded-xl border border-[#0E4D45]/35 bg-[#F7F2E9] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0E4D45]">
                  04 • Edge Delivery
                </span>
                <Globe className="h-4 w-4 text-[#0E4D45]" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-[#191512]">
                Live Dashboard 24/7
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#5A4F45]">
                Open SoukPulse from your workshop phone or tablet anytime to inspect fresh models &amp; specs.
              </p>
            </div>
            <div className="mt-3 border-t border-[#E2D6C3] pt-2.5 font-mono text-[10px] text-[#0E4D45]">
              Status: Ready in Marrakech &amp; Global Edge
            </div>
          </div>
        </div>
      </section>

      {/* Live Cloud Environment Status Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Vercel Blob Persistence */}
        <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] text-[#0E4D45]">
              <Server className="h-5 w-5" />
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                health?.blobConfigured
                  ? "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]"
                  : "border-[#C58638]/40 bg-[#C58638]/15 text-[#8A5A1A]"
              }`}
            >
              {healthLoading ? "Checking…" : health?.blobConfigured ? "Blob Active" : "Git Snapshot Mode"}
            </span>
          </div>
          <h4 className="mt-3 font-editorial text-xl font-semibold text-[#191512]">
            Vercel Blob Persistence
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#6C6054]">
            {health?.blobConfigured
              ? "BLOB_READ_WRITE_TOKEN is active. Manual and cron hunts persist instantly to Vercel Blob."
              : "Works out-of-the-box via GitHub Actions auto-commits + runtime cache. Add Vercel Blob storage anytime for instant serverless writes."}
          </p>
        </div>

        {/* Vercel Daily Cron */}
        <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] text-[#1B4B8A]">
              <Clock className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-[#1B4B8A]/30 bg-[#1B4B8A]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1B4B8A]">
              0 7 * * *
            </span>
          </div>
          <h4 className="mt-3 font-editorial text-xl font-semibold text-[#191512]">
            Vercel Daily Cron
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#6C6054]">
            Configured in <code className="font-mono text-[11px] text-[#191512]">vercel.json</code> to invoke{" "}
            <code className="font-mono text-[11px] text-[#191512]">/api/cron/hunt</code> every morning at 07:00 UTC.
            Auth guard:{" "}
            <span className="font-semibold text-[#191512]">
              {health?.cronSecretConfigured ? "CRON_SECRET enabled" : "Open (add CRON_SECRET to lock)"}
            </span>
            .
          </p>
        </div>

        {/* GitHub Actions 6-Hour Workflow */}
        <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] text-[#B84A27]">
              <GitBranch className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-[#0E4D45]/30 bg-[#0E4D45]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0E4D45]">
              0 */6 * * *
            </span>
          </div>
          <h4 className="mt-3 font-editorial text-xl font-semibold text-[#191512]">
            GitHub Actions 6h Hunter
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[#6C6054]">
            Workflow{" "}
            <code className="font-mono text-[11px] text-[#191512]">cloud-hunters.yml</code> runs every 6 hours,
            harvests fresh products, commits{" "}
            <code className="font-mono text-[11px] text-[#191512]">live-snapshot.json</code>, and triggers Vercel
            auto-deploy.
          </p>
        </div>
      </section>

      {/* Supercharge Your Hunters (Optional API Keys) */}
      <section className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#B84A27]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Optional Cloud Boosters</span>
            </div>
            <h3 className="mt-1 font-editorial text-2xl font-semibold text-[#191512]">
              Supercharge Your Hunters (Optional API Keys)
            </h3>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[#0E4D45]/30 bg-[#0E4D45]/10 px-3.5 py-2 text-xs font-semibold text-[#0E4D45]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Works 100% Out-of-the-Box with Zero Keys</span>
          </div>
        </div>

        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#6C6054]">
          Every live outlier boutique crawl, trade salon radar, social velocity tracker, and Maâlem workshop cost
          calculator runs automatically with zero paid keys. If you ever want deeper LLM synthesis or authenticated
          social scraping, drop any of these environment variables into{" "}
          <strong className="font-semibold text-[#191512]">Vercel → Project Settings → Environment Variables</strong>:
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {optionalKeys.map((item) => (
            <div
              key={item.envVar}
              className="flex flex-col justify-between rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <code className="rounded-md border border-[#E2D6C3] bg-[#FBF8F2] px-2.5 py-1 font-mono text-xs font-semibold text-[#191512]">
                    {item.envVar}
                  </code>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      item.configured
                        ? "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]"
                        : "border-[#E2D6C3] bg-[#FBF8F2] text-[#6C6054]"
                    }`}
                  >
                    {item.configured ? (
                      <>
                        <Sparkles className="h-3 w-3" />
                        Connected
                      </>
                    ) : (
                      "Optional • Not Set"
                    )}
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-[#191512]">{item.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#6C6054]">{item.benefit}</p>
              </div>
            </div>
          ))}
        </div>

        {typeof health?.firecrawlConfigured === "boolean" && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <code className="font-mono font-semibold text-[#191512]">FIRECRAWL_API_KEY</code>
              <span className="text-[#6C6054]">Optional JavaScript-rendered boutique page extractor</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#6C6054]">
              {health.firecrawlConfigured ? "Connected" : "Optional • Not Set"}
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
