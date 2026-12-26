"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ExternalLink,
  Flame,
  Hammer,
  Hash,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import type {
  CraftCategoryId,
  CraftModel,
  SocialTrendSignal,
} from "@/types/soukpulse";

const CATEGORY_LABELS: Record<CraftCategoryId, string> = {
  "cuivre-lamps": "Cuivre & Brass Lamps",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Rugs & Textiles",
  tabourets: "Tabourets & Woodcraft",
  "leather-bags-belts": "Leather Bags & Belts",
  babouches: "Babouches & Footwear",
  ceramics: "Ceramics & Tadelakt",
  "home-decor": "Home Decor & Baskets",
};

function getStrengthBadge(strength: SocialTrendSignal["signalStrength"]) {
  switch (strength) {
    case "Exploding":
      return {
        label: "Exploding",
        className: "border-[#B84A27]/35 bg-[#B84A27]/12 text-[#B84A27]",
        Icon: Flame,
      };
    case "Rising Fast":
      return {
        label: "Rising Fast",
        className: "border-[#C58638]/40 bg-[#C58638]/15 text-[#8A5A1A]",
        Icon: TrendingUp,
      };
    case "Steady Demand":
      return {
        label: "Steady Demand",
        className: "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]",
        Icon: Zap,
      };
  }
}

function getPlatformBadge(platform: SocialTrendSignal["platform"]): string {
  if (platform === "TikTok") {
    return "border-[#191512]/25 bg-[#191512] text-[#FBF8F2]";
  }
  return "border-[#B84A27]/35 bg-[#B84A27]/12 text-[#B84A27]";
}

function findRelatedModels(trend: SocialTrendSignal, models: CraftModel[]): CraftModel[] {
  const cleanTag = trend.hashtag.replace(/^#/, "").toLowerCase();
  const titleWords = trend.title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const scored = models.map((model) => {
    let score = 0;
    if (model.category === trend.category) score += 50;
    if (
      model.socialSignal?.hashtag &&
      model.socialSignal.hashtag.replace(/^#/, "").toLowerCase() === cleanTag
    ) {
      score += 40;
    }
    const haystack = `${model.title} ${model.subtitle} ${model.tags.join(" ")}`.toLowerCase();
    for (const word of titleWords) {
      if (haystack.includes(word)) score += 10;
    }
    if (model.isBreakout) score += 5;
    score += model.trendScore * 0.1;
    return { model, score };
  });

  return scored
    .filter((entry) => entry.score >= 50)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.model);
}

export function SocialViralView({
  trends,
  models,
  onSelectModel,
}: {
  trends: SocialTrendSignal[];
  models: CraftModel[];
  onSelectModel: (model: CraftModel) => void;
}) {
  const [platformFilter, setPlatformFilter] = useState<"all" | "TikTok" | "Instagram">("all");

  const tiktokCount = useMemo(
    () => trends.filter((t) => t.platform === "TikTok").length,
    [trends]
  );
  const instagramCount = useMemo(
    () => trends.filter((t) => t.platform === "Instagram").length,
    [trends]
  );
  const explodingCount = useMemo(
    () => trends.filter((t) => t.signalStrength === "Exploding").length,
    [trends]
  );

  const filteredTrends = useMemo(() => {
    const base =
      platformFilter === "all"
        ? trends
        : trends.filter((t) => t.platform === platformFilter);
    return [...base].sort((a, b) => b.growthPct - a.growthPct);
  }, [trends, platformFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Platform Filter Toggle */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1 text-xs font-medium text-[#6C6054]">
            <Flame className="h-3.5 w-3.5 text-[#B84A27]" />
            <span className="font-mono uppercase tracking-wider">
              {explodingCount} Exploding Signals • {trends.length} Hashtag Clusters
            </span>
          </div>
          <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#191512]">
            TikTok &amp; Instagram Social Style Hunter
          </h2>
          <p className="max-w-2xl text-sm text-[#6C6054]">
            Viral interior design reels, Marrakech riad lighting tours, and slow-fashion styling waves translated
            directly into shapes your workshop can produce this week.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter social trends by platform"
          className="inline-flex self-start rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-1 lg:self-auto"
        >
          {(
            [
              { id: "all", label: `All Platforms (${trends.length})` },
              { id: "TikTok", label: `TikTok (${tiktokCount})` },
              { id: "Instagram", label: `Instagram (${instagramCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatformFilter(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                platformFilter === tab.id
                  ? "bg-[#B84A27] text-[#FBF8F2] shadow-xs"
                  : "text-[#5A4F45] hover:bg-[#EFE7D8] hover:text-[#191512]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Trend Signal Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {filteredTrends.map((trend) => {
          const strengthMeta = getStrengthBadge(trend.signalStrength);
          const StrengthIcon = strengthMeta.Icon;
          const relatedModels = findRelatedModels(trend, models);

          return (
            <article
              key={trend.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm transition hover:border-[#C58638]/80"
            >
              <div>
                {/* Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getPlatformBadge(
                        trend.platform
                      )}`}
                    >
                      {trend.platform}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#191512]">
                      <Hash className="h-3 w-3 text-[#C58638]" />
                      {trend.hashtag.replace(/^#/, "")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#0E4D45]/12 px-2.5 py-0.5 font-mono text-xs font-bold text-[#0E4D45]">
                      +{trend.growthPct}%
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${strengthMeta.className}`}
                    >
                      <StrengthIcon className="h-3 w-3" />
                      {strengthMeta.label}
                    </span>
                  </div>
                </div>

                {/* Title & Category */}
                <div className="mt-3.5 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-editorial text-2xl font-semibold leading-snug text-[#191512]">
                    {trend.title}
                  </h3>
                  <span className="rounded-md bg-[#EFE7D8] px-2 py-0.5 text-[11px] font-medium text-[#5A4F45]">
                    {CATEGORY_LABELS[trend.category]}
                  </span>
                </div>

                {/* Visual Design Cues */}
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C6054]">
                    Visual Design Cues
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {trend.visualCues.map((cue) => (
                      <span
                        key={cue}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 text-xs text-[#2E2722]"
                      >
                        <Sparkles className="h-3 w-3 text-[#C58638]" />
                        {cue}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Top Creators */}
                {trend.topCreators.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#6C6054]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Users className="h-3.5 w-3.5 text-[#1B4B8A]" />
                      Top Creators:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {trend.topCreators.map((creator) => (
                        <span
                          key={creator}
                          className="rounded-md bg-[#F7F2E9] px-2 py-0.5 font-mono text-[11px] text-[#3A312A]"
                        >
                          {creator.startsWith("@") ? creator : `@${creator}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Atelier Production Opportunity */}
                <div className="mt-4 rounded-xl border border-[#C58638]/40 border-l-4 border-l-[#0E4D45] bg-[#F4ECE0] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0E4D45]">
                    <Hammer className="h-3.5 w-3.5" />
                    <span>Atelier Production Opportunity</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#2C241E]">
                    {trend.atelierOpportunity}
                  </p>
                </div>

                {/* Related Hunted Models Mini-Thumbnails */}
                {relatedModels.length > 0 && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C6054]">
                        Related Hunted Models — Click for Workshop Spec
                      </p>
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {relatedModels.map((model) => (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => onSelectModel(model)}
                          className="group flex items-center gap-2.5 rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-2 text-left transition hover:border-[#B84A27] hover:bg-[#FBF8F2]"
                        >
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E2D6C3] bg-[#EFE7D8]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={model.imageUrl}
                              alt={model.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-[#191512] group-hover:text-[#B84A27]">
                              {model.title}
                            </p>
                            <p className="truncate text-[10px] text-[#6C6054]">{model.sourceName}</p>
                            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px]">
                              {model.priceUsd !== null ? (
                                <span className="font-semibold text-[#0E4D45]">${model.priceUsd}</span>
                              ) : (
                                <span className="font-semibold text-[#0E4D45]">
                                  {model.estWorkshopCostMad} MAD
                                </span>
                              )}
                              <span className="text-[#8E8173]">•</span>
                              <span className="text-[#B84A27]">{model.marginMultiplier.toFixed(1)}x</span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Action */}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E2D6C3] pt-3.5">
                <span className="font-mono text-[11px] text-[#6C6054]">
                  Detected {new Date(trend.detectedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
                <a
                  href={trend.searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2D6C3] bg-[#F7F2E9] px-3 py-1.5 text-xs font-semibold text-[#191512] transition hover:border-[#B84A27] hover:bg-[#B84A27] hover:text-[#FBF8F2]"
                >
                  <span>
                    Open {trend.hashtag} on {trend.platform}
                  </span>
                  {trend.platform === "TikTok" ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
