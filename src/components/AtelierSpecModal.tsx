"use client";

import type { CraftCategoryId, CraftModel } from "@/types/soukpulse";
import {
  Award,
  Bookmark,
  Calculator,
  Clock,
  ExternalLink,
  Flame,
  Hammer,
  Hash,
  Lightbulb,
  MapPin,
  Radio,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

interface AtelierSpecModalProps {
  model: CraftModel | null;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

const MAD_PER_USD = 10.0;
const MAD_PER_EUR = 10.8;
const WHOLESALE_MULTIPLIER = 2.2;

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

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function formatDate(iso?: string): string {
  if (!iso) return "Recent";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Recent";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getDifficultyBadgeClasses(
  difficulty: CraftModel["atelierSpec"]["difficulty"]
): string {
  switch (difficulty) {
    case "Maâlem Master":
      return "bg-[#B84A27]/12 text-[#B84A27] border-[#B84A27]/30";
    case "Artisan":
      return "bg-[#C58638]/15 text-[#8E5B1E] border-[#C58638]/35";
    case "Standard":
    default:
      return "bg-[#0E4D45]/12 text-[#0E4D45] border-[#0E4D45]/25";
  }
}

export function AtelierSpecModal({
  model,
  isSaved,
  onToggleSave,
  onClose,
}: AtelierSpecModalProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [customCostState, setCustomCostState] = useState<{
    modelId: string;
    costMad: number;
  } | null>(null);

  useEffect(() => {
    if (!model) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [model, onClose]);

  if (!model) return null;

  const baseCostMad = Math.max(50, Math.round(model.estWorkshopCostMad || 250));
  const workshopCostMad =
    customCostState?.modelId === model.id ? customCostState.costMad : baseCostMad;

  const sliderMin = Math.max(50, Math.round(baseCostMad * 0.35 / 10) * 10);
  const sliderMax = Math.max(
    baseCostMad + 500,
    Math.round((baseCostMad * 2.5) / 50) * 50
  );

  // Wholesale (Faire / NY NOW B2B at 2.2x)
  const wholesaleMad = Math.round(workshopCostMad * WHOLESALE_MULTIPLIER);
  const wholesaleUsd = Math.round(wholesaleMad / MAD_PER_USD);
  const wholesaleEur = Math.round(wholesaleMad / MAD_PER_EUR);
  const wholesaleProfitMad = wholesaleMad - workshopCostMad;
  const wholesaleProfitUsd = Math.round(wholesaleProfitMad / MAD_PER_USD);

  // Benchmark Outlier Retail Price (derived from listing or projected if trade quote)
  const retailMad =
    model.priceMad !== null
      ? Math.round(model.priceMad)
      : model.priceUsd !== null
        ? Math.round(model.priceUsd * MAD_PER_USD)
        : Math.round(wholesaleMad * 2.1);
  const retailUsd =
    model.priceUsd !== null
      ? Math.round(model.priceUsd)
      : Math.round(retailMad / MAD_PER_USD);
  const retailEur = Math.round(retailMad / MAD_PER_EUR);

  const retailProfitMad = retailMad - workshopCostMad;
  const retailProfitUsd = Math.round(retailProfitMad / MAD_PER_USD);
  const liveMarginMultiplier =
    workshopCostMad > 0 ? retailMad / workshopCostMad : 0;

  const hourlyYieldMad =
    model.atelierSpec.estimatedHours > 0
      ? Math.round(wholesaleProfitMad / model.atelierSpec.estimatedHours)
      : 0;

  const showFallback = !model.imageUrl || failedImageUrl === model.imageUrl;
  const categoryLabel = CATEGORY_LABELS[model.category] ?? model.category;
  const isCustomCost = workshopCostMad !== baseCostMad;

  const updateWorkshopCost = (nextValue: number) => {
    const clamped = Number.isFinite(nextValue)
      ? Math.max(10, Math.min(50000, Math.round(nextValue)))
      : baseCostMad;
    setCustomCostState({ modelId: model.id, costMad: clamped });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#191512]/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atelier-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Editorial Slide-Over Dossier */}
      <div className="relative flex h-full w-full max-w-2xl flex-col overflow-hidden border-l border-[#E2D6C3] bg-[#F7F2E9] text-[#191512] shadow-2xl">
        {/* Sticky Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2D6C3] bg-[#FBF8F2]/95 px-5 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#B84A27]" aria-hidden="true" />
            <span className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6C6054]">
              Maâlem Atelier Spec Dossier &middot; {categoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(model.id)}
              aria-pressed={isSaved}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                isSaved
                  ? "bg-[#B84A27] border-[#B84A27] text-[#FBF8F2]"
                  : "bg-[#F7F2E9] border-[#E2D6C3] text-[#191512] hover:border-[#B84A27]"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? "fill-current" : ""}`}
                aria-hidden="true"
              />
              <span>{isSaved ? "Saved in Queue" : "Save to Queue"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close atelier specification modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2D6C3] bg-[#F7F2E9] text-[#191512] transition-colors hover:border-[#B84A27] hover:text-[#B84A27] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Dossier Content */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7 space-y-6">
          {/* Hero Product Visual + Primary Metadata */}
          <div className="overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2]">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EFE7D8] border-b border-[#E2D6C3]">
              {!showFallback ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={model.imageUrl}
                  alt={model.title}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImageUrl(model.imageUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4EBDC] via-[#EADAC2] to-[#DEC2A0] p-8 text-center">
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-25 text-[#B84A27]"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <pattern
                        id={`modal-zellige-${model.id}`}
                        width="56"
                        height="56"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M28 0 L36 20 L56 28 L36 36 L28 56 L20 36 L0 28 L20 20 Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="0.9"
                        />
                        <circle
                          cx="28"
                          cy="28"
                          r="4"
                          fill="none"
                          stroke="#C58638"
                          strokeWidth="0.9"
                        />
                      </pattern>
                    </defs>
                    <rect
                      width="100%"
                      height="100%"
                      fill={`url(#modal-zellige-${model.id})`}
                    />
                  </svg>
                  <div className="relative z-10 rounded-xl border border-[#C58638]/40 bg-[#FBF8F2]/90 px-6 py-4 backdrop-blur-[2px]">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B84A27]">
                      {categoryLabel}
                    </span>
                    <p className="font-editorial mt-1 text-2xl font-semibold text-[#191512]">
                      {model.title}
                    </p>
                    <p className="mt-1 font-mono text-xs text-[#6C6054]">
                      {model.atelierSpec.craftRegion} &middot; {model.sourceName}
                    </p>
                  </div>
                </div>
              )}

              {/* Top-left Status Badges */}
              <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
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
                    <span className="h-1.5 w-1.5 rounded-full bg-[#7EE5C5] animate-pulse-soft" />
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

              {/* Trend Velocity Pill */}
              <div className="absolute right-3.5 top-3.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBF8F2]/25 bg-[#191512]/85 px-3 py-1 font-mono text-xs font-semibold text-[#F7DFB3] backdrop-blur-sm">
                  <TrendingUp className="h-3.5 w-3.5 text-[#C58638]" aria-hidden="true" />
                  Trend {model.trendScore}/100
                </span>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <h2
                  id="atelier-modal-title"
                  className="font-editorial text-2xl sm:text-3xl font-semibold leading-tight text-[#191512]"
                >
                  {model.title}
                </h2>
                {model.subtitle && (
                  <p className="mt-1.5 text-sm leading-relaxed text-[#6C6054]">
                    {model.subtitle}
                  </p>
                )}
              </div>

              {/* Source & External Listing Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2D6C3]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6C6054]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#191512]">
                    {model.sourceChannel === "tiktok" ||
                    model.sourceChannel === "instagram" ? (
                      <Radio className="h-3.5 w-3.5 text-[#1B4B8A]" aria-hidden="true" />
                    ) : (
                      <Store className="h-3.5 w-3.5 text-[#C58638]" aria-hidden="true" />
                    )}
                    {model.sourceName}
                  </span>
                  <span className="text-[#C9B99F]">&bull;</span>
                  <span className="font-mono text-[11px]">{model.sourceDomain}</span>
                  <span className="text-[#C9B99F]">&bull;</span>
                  <span>Spotted {formatDate(model.discoveredAt)}</span>
                </div>

                <a
                  href={model.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#191512] px-4 py-2 text-xs font-semibold text-[#FBF8F2] transition-colors hover:bg-[#B84A27]"
                >
                  <span>View Original Listing</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              {/* Maâlem Authenticity Verification Callout */}
              {typeof model.authenticityScore === "number" && (
                <div className="rounded-xl border border-[#0E4D45]/25 bg-gradient-to-r from-[#0E4D45]/[0.08] via-[#0E4D45]/[0.04] to-[#FBF8F2] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0E4D45] text-[#FBF8F2] shadow-xs">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#0E4D45]">
                          Maâlem Authenticity Verification
                        </p>
                        <p className="font-mono text-xs font-bold text-[#191512]">
                          {Math.round(model.authenticityScore)}% Verified Moroccan Craft
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#0E4D45]/30 bg-[#0E4D45]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0E4D45]">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      Gatekeeper Passed
                    </span>
                  </div>
                  {model.authenticityReason && (
                    <p className="mt-2.5 border-t border-[#0E4D45]/15 pt-2 text-xs leading-relaxed text-[#4A4037]">
                      {model.authenticityReason}
                    </p>
                  )}
                </div>
              )}

              {/* Social Signal Banner when present */}
              {model.socialSignal && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1B4B8A]/20 bg-[#1B4B8A]/[0.06] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 text-[#1B4B8A] font-semibold">
                    <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {model.socialSignal.platform}: {model.socialSignal.hashtag}
                    </span>
                    {model.socialSignal.handle && (
                      <span className="font-mono font-normal text-[#1B4B8A]/80">
                        ({model.socialSignal.handle})
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#0E4D45]">
                    {model.socialSignal.velocityLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Maâlem Atelier Production Brief */}
          <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hammer className="h-4 w-4 text-[#B84A27]" aria-hidden="true" />
                <h3 className="font-editorial text-2xl font-semibold text-[#191512]">
                  Maâlem Atelier Production Brief
                </h3>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getDifficultyBadgeClasses(
                  model.atelierSpec.difficulty
                )}`}
              >
                {model.atelierSpec.difficulty}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#6C6054]">
                  Craft Technique
                </p>
                <p className="mt-1 text-sm font-medium text-[#191512]">
                  {model.atelierSpec.technique}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#6C6054]">
                  Primary Craft Region
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#191512]">
                  <MapPin className="h-3.5 w-3.5 text-[#C58638]" aria-hidden="true" />
                  {model.atelierSpec.craftRegion}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#6C6054]">
                  Dimensions Hint
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#191512]">
                  <Ruler className="h-3.5 w-3.5 text-[#B84A27]" aria-hidden="true" />
                  {model.atelierSpec.dimensionsHint}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#6C6054]">
                  Estimated Artisan Hours
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#191512]">
                  <Clock className="h-3.5 w-3.5 text-[#0E4D45]" aria-hidden="true" />
                  {model.atelierSpec.estimatedHours} hrs / piece
                </p>
              </div>
            </div>

            {/* Required Materials */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#6C6054] mb-2">
                Required Materials &amp; Finishes
              </p>
              <div className="flex flex-wrap gap-1.5">
                {model.atelierSpec.materials.map((material) => (
                  <span
                    key={material}
                    className="rounded-lg border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-1 text-xs font-medium text-[#191512]"
                  >
                    {material}
                  </span>
                ))}
              </div>
            </div>

            {/* Highlighted Workshop Production Tip */}
            <div className="rounded-xl border border-[#C58638]/45 bg-gradient-to-br from-[#FBF4E4] to-[#F6E8CC] p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#C58638]/20 text-[#8E5B1E]">
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8E5B1E]">
                    Workshop Production Tip
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#191512]">
                    {model.atelierSpec.productionTip}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Margin & Wholesale Calculator */}
          <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-[#0E4D45]" aria-hidden="true" />
                <h3 className="font-editorial text-2xl font-semibold text-[#191512]">
                  Interactive Margin &amp; Wholesale Calculator
                </h3>
              </div>
              {isCustomCost && (
                <button
                  type="button"
                  onClick={() => setCustomCostState(null)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#B84A27] hover:bg-[#B84A27]/10 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset ({formatNumber(baseCostMad)} MAD)
                </button>
              )}
            </div>

            {/* Workshop Cost Slider & Input */}
            <div className="rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="workshop-cost-input"
                  className="text-xs font-semibold uppercase tracking-[0.13em] text-[#6C6054]"
                >
                  Your Workshop Production Cost (MAD)
                </label>

                <div className="flex items-center gap-1.5">
                  <input
                    id="workshop-cost-input"
                    type="number"
                    min={10}
                    max={50000}
                    step={10}
                    value={workshopCostMad}
                    onChange={(event) => updateWorkshopCost(Number(event.target.value))}
                    className="w-28 rounded-lg border border-[#E2D6C3] bg-[#FBF8F2] px-2.5 py-1.5 text-right font-mono text-sm font-semibold text-[#191512] focus:border-[#B84A27] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/20"
                  />
                  <span className="font-mono text-xs font-semibold text-[#6C6054]">MAD</span>
                </div>
              </div>

              <input
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={10}
                value={Math.min(sliderMax, Math.max(sliderMin, workshopCostMad))}
                onChange={(event) => updateWorkshopCost(Number(event.target.value))}
                aria-label="Adjust workshop production cost in MAD"
                className="w-full accent-[#B84A27] cursor-pointer"
              />

              <div className="flex items-center justify-between font-mono text-[11px] text-[#6C6054]">
                <span>{formatNumber(sliderMin)} MAD</span>
                <span>Benchmark: {formatNumber(baseCostMad)} MAD</span>
                <span>{formatNumber(sliderMax)} MAD</span>
              </div>
            </div>

            {/* Projected Wholesale vs Outlier Retail Comparison Cards */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Faire / NY NOW B2B Wholesale Card */}
              <div className="rounded-xl border border-[#0E4D45]/30 bg-[#0E4D45]/[0.05] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#0E4D45]">
                    Faire / NY NOW B2B
                  </span>
                  <span className="rounded-md bg-[#0E4D45] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FBF8F2]">
                    {WHOLESALE_MULTIPLIER.toFixed(1)}&times;
                  </span>
                </div>

                <div>
                  <p className="font-mono text-2xl font-bold text-[#191512]">
                    ${formatNumber(wholesaleUsd)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#6C6054]">
                    &euro;{formatNumber(wholesaleEur)} &middot; {formatNumber(wholesaleMad)} MAD
                  </p>
                </div>

                <div className="border-t border-[#0E4D45]/15 pt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#6C6054]">Net Profit / piece</span>
                    <span className="font-mono font-bold text-[#0E4D45]">
                      +{formatNumber(wholesaleProfitMad)} MAD
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6C6054]">USD Yield / Artisan Rate</span>
                    <span className="font-mono text-[#6C6054]">
                      +${formatNumber(wholesaleProfitUsd)} &middot; {formatNumber(hourlyYieldMad)}{" "}
                      MAD/h
                    </span>
                  </div>
                </div>
              </div>

              {/* Outlier Retail Benchmark Card */}
              <div className="rounded-xl border border-[#B84A27]/30 bg-[#B84A27]/[0.05] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#B84A27]">
                    Outlier Retail Price
                  </span>
                  <span className="rounded-md bg-[#B84A27] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FBF8F2]">
                    {liveMarginMultiplier.toFixed(1)}&times;
                  </span>
                </div>

                <div>
                  <p className="font-mono text-2xl font-bold text-[#191512]">
                    ${formatNumber(retailUsd)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#6C6054]">
                    &euro;{formatNumber(retailEur)} &middot; {formatNumber(retailMad)} MAD
                  </p>
                </div>

                <div className="border-t border-[#B84A27]/15 pt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#6C6054]">Direct Net Profit / piece</span>
                    <span
                      className={`font-mono font-bold ${
                        retailProfitMad >= 0 ? "text-[#0E4D45]" : "text-[#B84A27]"
                      }`}
                    >
                      {retailProfitMad >= 0 ? "+" : ""}
                      {formatNumber(retailProfitMad)} MAD
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6C6054]">Direct USD Net</span>
                    <span className="font-mono text-[#6C6054]">
                      {retailProfitUsd >= 0 ? "+" : ""}${formatNumber(retailProfitUsd)} USD
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="font-mono text-[10.5px] text-[#6C6054]">
              Indicative FX benchmark: 1 USD = {MAD_PER_USD.toFixed(1)} MAD &middot; 1 EUR ={" "}
              {MAD_PER_EUR.toFixed(1)} MAD. Excludes international DHL/FedEx freight &amp; salon
              booth amortization.
            </p>
          </div>

          {/* Tags Footer */}
          {model.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-2">
              {model.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[#E2D6C3] bg-[#FBF8F2] px-2.5 py-0.5 font-mono text-[11px] text-[#6C6054]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
