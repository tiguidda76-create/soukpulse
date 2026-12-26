"use client";

import type { CraftCategoryId, CraftModel, SourceChannel } from "@/types/soukpulse";
import {
  ArrowRight,
  Award,
  Bookmark,
  Flame,
  Hash,
  MapPin,
  Radio,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";

interface ModelCardProps {
  model: CraftModel;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onSelect: (model: CraftModel) => void;
}

const CATEGORY_LABELS: Record<CraftCategoryId, string> = {
  "cuivre-lamps": "Cuivre & Brass Lamps",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Rugs & Textiles",
  tabourets: "Tabourets & Woodcraft",
  "leather-bags-belts": "Leather Bags & Belts",
  babouches: "Babouches",
  ceramics: "Ceramics & Tadelakt",
  "home-decor": "Home Decor & Baskets",
};

const CHANNEL_LABELS: Record<SourceChannel, string> = {
  "outlier-website": "Outlier Boutique",
  "trade-salon": "Trade Salon",
  tiktok: "TikTok Signal",
  instagram: "Instagram Radar",
  "faire-wholesale": "Faire Wholesale",
};

function formatUsd(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function formatMad(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} MAD`;
}

export function ModelCard({
  model,
  isSaved,
  onToggleSave,
  onSelect,
}: ModelCardProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const showFallback = !model.imageUrl || failedImageUrl === model.imageUrl;

  const categoryLabel = CATEGORY_LABELS[model.category] ?? model.category;
  const retailDisplay =
    model.priceUsd !== null
      ? formatUsd(model.priceUsd)
      : model.priceMad !== null
        ? formatMad(model.priceMad)
        : "Trade Quote";

  const visibleMaterials = model.atelierSpec.materials.slice(0, 3);
  const overflowMaterials = Math.max(
    0,
    model.atelierSpec.materials.length - visibleMaterials.length
  );

  const trendTone =
    model.trendScore >= 90
      ? "bg-[#0E4D45]/92 text-[#FBF8F2] border-[#FBF8F2]/20"
      : model.trendScore >= 80
        ? "bg-[#191512]/86 text-[#F7DFB3] border-[#C58638]/40"
        : "bg-[#191512]/78 text-[#FBF8F2] border-[#FBF8F2]/15";

  return (
    <article
      onClick={() => onSelect(model)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(model);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Inspect atelier spec for ${model.title}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] shadow-[0_2px_12px_-4px_rgba(25,21,18,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C58638]/80 hover:shadow-[0_18px_36px_-14px_rgba(25,21,18,0.16)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B84A27] cursor-pointer"
    >
      {/* 4:3 Editorial Product Photography */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE7D8] border-b border-[#E2D6C3]">
        {!showFallback ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={model.imageUrl}
            alt={model.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedImageUrl(model.imageUrl)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#F4EBDC] via-[#EADAC2] to-[#DEC2A0] p-6 text-center">
            {/* Subtle Moroccan geometric zellige SVG pattern */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-25 text-[#B84A27]"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern
                  id={`zellige-${model.id}`}
                  width="48"
                  height="48"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M24 0 L31 17 L48 24 L31 31 L24 48 L17 31 L0 24 L17 17 Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.85"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="3.2"
                    fill="none"
                    stroke="#C58638"
                    strokeWidth="0.85"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#zellige-${model.id})`} />
            </svg>

            <div className="relative z-10 flex flex-col items-center rounded-xl border border-[#C58638]/40 bg-[#FBF8F2]/88 px-5 py-4 backdrop-blur-[2px] shadow-sm">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B84A27]">
                {categoryLabel}
              </span>
              <span className="font-editorial mt-1 text-lg font-semibold leading-tight text-[#191512] line-clamp-2 max-w-[210px]">
                {model.title}
              </span>
              <span className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6C6054]">
                {model.atelierSpec.craftRegion} &middot; {model.sourceName}
              </span>
            </div>
          </div>
        )}

        {/* Subtle editorial gradient vignette for badge legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#191512]/45 via-[#191512]/15 to-transparent"
        />

        {/* Top-left floating badges */}
        <div className="absolute left-3 top-3 z-10 flex max-w-[68%] flex-wrap gap-1.5">
          {model.isNewModel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#B84A27] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FBF8F2] shadow-sm">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              NEW
            </span>
          )}
          {model.isBreakout && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C58638] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#191512] shadow-sm">
              <Flame className="h-2.5 w-2.5" aria-hidden="true" />
              BREAKOUT
            </span>
          )}
          {model.isLiveHunted && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0E4D45]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FBF8F2] shadow-sm">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#7EE5C5] animate-pulse-soft"
                aria-hidden="true"
              />
              LIVE HUNTED
            </span>
          )}
          {model.salonBadge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1B4B8A]/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FBF8F2] shadow-sm">
              <Award className="h-2.5 w-2.5" aria-hidden="true" />
              {model.salonBadge}
            </span>
          )}
        </div>

        {/* Top-right Save button + Trend Score */}
        <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSave(model.id);
            }}
            aria-label={isSaved ? "Remove from Atelier Queue" : "Save to Atelier Queue"}
            aria-pressed={isSaved}
            title={isSaved ? "Saved to Atelier Queue" : "Save to Atelier Queue"}
            className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm transition-all cursor-pointer ${
              isSaved
                ? "bg-[#B84A27] border-[#B84A27] text-[#FBF8F2] shadow-md"
                : "bg-[#FBF8F2]/92 border-[#E2D6C3] text-[#191512] hover:border-[#B84A27] hover:text-[#B84A27]"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${isSaved ? "fill-current" : ""}`}
              aria-hidden="true"
            />
          </button>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold backdrop-blur-sm shadow-sm ${trendTone}`}
            title={`Trend velocity score: ${model.trendScore} out of 100`}
          >
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
            {model.trendScore}/100
          </span>
        </div>

        {/* Bottom-left subtle social signal ribbon when present */}
        {model.socialSignal && (
          <div className="absolute bottom-2.5 left-3 z-10 inline-flex items-center gap-1 rounded-full bg-[#191512]/80 px-2.5 py-0.5 text-[10px] font-medium text-[#FBF8F2] backdrop-blur-sm">
            <Hash className="h-2.5 w-2.5 text-[#F2D39B]" aria-hidden="true" />
            <span>
              {model.socialSignal.platform} {model.socialSignal.hashtag}
            </span>
          </div>
        )}
      </div>

      {/* Editorial Card Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Category & Craft Region */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold uppercase tracking-[0.14em] text-[#B84A27] truncate">
            {categoryLabel}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#6C6054]">
            <MapPin className="h-3 w-3 text-[#C58638]" aria-hidden="true" />
            {model.atelierSpec.craftRegion}
          </span>
        </div>

        {/* Serif Editorial Title */}
        <h3 className="font-editorial mt-2 text-[1.4rem] font-semibold leading-[1.18] tracking-tight text-[#191512] transition-colors group-hover:text-[#B84A27] line-clamp-2">
          {model.title}
        </h3>

        {model.subtitle && (
          <p className="mt-1 text-xs leading-relaxed text-[#6C6054] line-clamp-2">
            {model.subtitle}
          </p>
        )}

        {/* Source Attribution & Authenticity Shield */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6C6054]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#191512]">
              {model.sourceChannel === "tiktok" || model.sourceChannel === "instagram" ? (
                <Radio className="h-3.5 w-3.5 text-[#1B4B8A]" aria-hidden="true" />
              ) : (
                <Store className="h-3.5 w-3.5 text-[#C58638]" aria-hidden="true" />
              )}
              {model.sourceName}
            </span>
            <span className="text-[#C9B99F]" aria-hidden="true">
              &bull;
            </span>
            <span className="text-[11px] text-[#6C6054]">
              {CHANNEL_LABELS[model.sourceChannel]}
            </span>
          </div>

          {typeof model.authenticityScore === "number" && (
            <span
              title={
                model.authenticityReason ||
                "Verified authentic Moroccan craft by Maâlem Authenticity Gatekeeper"
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#0E4D45]/25 bg-[#0E4D45]/[0.08] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0E4D45]"
            >
              <ShieldCheck className="h-3 w-3 shrink-0 text-[#0E4D45]" aria-hidden="true" />
              <span>{Math.round(model.authenticityScore)}% Authentic</span>
            </span>
          )}
        </div>

        {/* Compact Pricing & Margin Bar */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-[#E2D6C3] rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] py-2.5">
          <div className="px-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#6C6054]">
              Outlier Retail
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-[#191512]">
              {retailDisplay}
            </p>
          </div>
          <div className="px-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#6C6054]">
              Atelier Cost
            </p>
            <p className="mt-0.5 font-mono text-xs font-medium text-[#6C6054] leading-5">
              {formatMad(model.estWorkshopCostMad)}
            </p>
          </div>
          <div className="px-2.5 flex flex-col justify-center">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#6C6054]">
              Margin
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#0E4D45]">
              {model.marginMultiplier.toFixed(1)}&times;
            </p>
          </div>
        </div>

        {/* Quick Material Pills */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {visibleMaterials.map((material) => (
            <span
              key={material}
              className="rounded-md border border-[#E2D6C3] bg-[#F7F2E9]/70 px-2 py-0.5 text-[11px] text-[#6C6054]"
            >
              {material}
            </span>
          ))}
          {overflowMaterials > 0 && (
            <span className="rounded-md border border-[#E2D6C3] bg-[#EFE7D8] px-2 py-0.5 font-mono text-[10px] text-[#6C6054]">
              +{overflowMaterials}
            </span>
          )}
        </div>

        {/* Footer CTA */}
        <div className="mt-auto pt-4">
          <div className="h-px w-full brass-divider mb-3 opacity-60" />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#6C6054]">
              {model.atelierSpec.difficulty} &middot; {model.atelierSpec.estimatedHours}h
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B84A27] transition-transform duration-200 group-hover:translate-x-0.5">
              Inspect Atelier Spec
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
