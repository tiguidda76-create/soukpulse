"use client";

import type {
  CategoryMeta,
  CraftCategoryId,
  CraftModel,
  CraftRegion,
  OutlierBrand,
  SourceChannel,
} from "@/types/soukpulse";
import {
  Bookmark,
  Compass,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryRibbon } from "./CategoryRibbon";
import { ModelCard } from "./ModelCard";

interface ModelCatalogSectionProps {
  models: CraftModel[];
  categories: CategoryMeta[];
  outlierBrands: OutlierBrand[];
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onSelectModel: (model: CraftModel) => void;
  initialSourceFilter?: string | null;
  onClearSourceFilter?: () => void;
}

type ChannelFilter = SourceChannel | "all";
type RegionFilter = CraftRegion | "all";
type SortOption = "trend-desc" | "newest" | "margin-desc" | "price-desc";

const CHANNEL_OPTIONS: { value: ChannelFilter; label: string }[] = [
  { value: "all", label: "All Channels" },
  { value: "outlier-website", label: "Outlier Boutiques" },
  { value: "trade-salon", label: "Trade Salons" },
  { value: "tiktok", label: "TikTok" },
  { value: "instagram", label: "Instagram" },
  { value: "faire-wholesale", label: "Faire Wholesale" },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "trend-desc", label: "Highest Trend Score" },
  { value: "newest", label: "Newest Models" },
  { value: "margin-desc", label: "Highest Atelier Margin" },
  { value: "price-desc", label: "Retail Price High → Low" },
];

const ALL_REGIONS: CraftRegion[] = [
  "Marrakech",
  "Fes",
  "Middle Atlas",
  "Essaouira",
  "Safi",
  "Tamegroute",
  "Taroudant",
  "Tetouan",
];

function getRetailComparableUsd(model: CraftModel): number {
  if (model.priceUsd !== null) return model.priceUsd;
  if (model.priceMad !== null) return model.priceMad / 10;
  return 0;
}

function getModelTimestamp(model: CraftModel): number {
  const iso = model.publishedAt ?? model.discoveredAt;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function ModelCatalogSection({
  models,
  categories,
  outlierBrands,
  savedIds,
  onToggleSave,
  onSelectModel,
  initialSourceFilter,
  onClearSourceFilter,
}: ModelCatalogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<CraftCategoryId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("trend-desc");
  const [savedOnly, setSavedOnly] = useState(false);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  // Resolve initialSourceFilter against outlierBrands if a brand id, name, or domain was passed
  const matchedOutlierBrand = useMemo(() => {
    if (!initialSourceFilter) return null;
    const needle = initialSourceFilter.trim().toLowerCase();
    return (
      outlierBrands.find(
        (b) =>
          b.id.toLowerCase() === needle ||
          b.name.toLowerCase() === needle ||
          b.domain.toLowerCase() === needle ||
          b.domain.toLowerCase().includes(needle) ||
          b.name.toLowerCase().includes(needle)
      ) ?? null
    );
  }, [initialSourceFilter, outlierBrands]);

  const availableRegions = useMemo(() => {
    const present = new Set<CraftRegion>(models.map((m) => m.atelierSpec.craftRegion));
    const ordered = ALL_REGIONS.filter((region) => present.has(region));
    return ordered.length > 0 ? ordered : ALL_REGIONS;
  }, [models]);

  // Apply all non-category filters first so CategoryRibbon counts stay accurate
  const modelsMatchingNonCategoryFilters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sourceNeedle = initialSourceFilter?.trim().toLowerCase() ?? "";

    return models.filter((model) => {
      if (savedOnly && !savedSet.has(model.id)) {
        return false;
      }

      if (channelFilter !== "all" && model.sourceChannel !== channelFilter) {
        return false;
      }

      if (regionFilter !== "all" && model.atelierSpec.craftRegion !== regionFilter) {
        return false;
      }

      if (sourceNeedle) {
        const modelSourceName = model.sourceName.toLowerCase();
        const modelSourceDomain = model.sourceDomain.toLowerCase();
        const modelSourceUrl = model.sourceUrl.toLowerCase();

        const directMatch =
          modelSourceName.includes(sourceNeedle) ||
          modelSourceDomain.includes(sourceNeedle) ||
          modelSourceUrl.includes(sourceNeedle);

        const brandMatch = matchedOutlierBrand
          ? modelSourceName.includes(matchedOutlierBrand.name.toLowerCase()) ||
            modelSourceDomain.includes(matchedOutlierBrand.domain.toLowerCase())
          : false;

        if (!directMatch && !brandMatch) {
          return false;
        }
      }

      if (q) {
        const searchableText = [
          model.title,
          model.subtitle,
          model.sourceName,
          model.sourceDomain,
          model.atelierSpec.craftRegion,
          model.atelierSpec.technique,
          model.salonBadge ?? "",
          model.socialSignal?.hashtag ?? "",
          model.socialSignal?.handle ?? "",
          ...model.atelierSpec.materials,
          ...model.tags,
        ]
          .join(" ")
          .toLowerCase();

        if (!searchableText.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [
    models,
    savedOnly,
    savedSet,
    channelFilter,
    regionFilter,
    initialSourceFilter,
    matchedOutlierBrand,
    searchQuery,
  ]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {
      all: modelsMatchingNonCategoryFilters.length,
    };
    for (const cat of categories) {
      map[cat.id] = 0;
    }
    for (const model of modelsMatchingNonCategoryFilters) {
      map[model.category] = (map[model.category] ?? 0) + 1;
    }
    return map;
  }, [categories, modelsMatchingNonCategoryFilters]);

  const filteredAndSortedModels = useMemo(() => {
    const byCategory =
      selectedCategory === "all"
        ? modelsMatchingNonCategoryFilters
        : modelsMatchingNonCategoryFilters.filter((m) => m.category === selectedCategory);

    return [...byCategory].sort((a, b) => {
      switch (sortBy) {
        case "trend-desc":
          return b.trendScore - a.trendScore || b.marginMultiplier - a.marginMultiplier;
        case "newest": {
          const newDelta = Number(b.isNewModel) - Number(a.isNewModel);
          if (newDelta !== 0) return newDelta;
          return getModelTimestamp(b) - getModelTimestamp(a);
        }
        case "margin-desc":
          return b.marginMultiplier - a.marginMultiplier || b.trendScore - a.trendScore;
        case "price-desc":
          return getRetailComparableUsd(b) - getRetailComparableUsd(a);
        default:
          return 0;
      }
    });
  }, [modelsMatchingNonCategoryFilters, selectedCategory, sortBy]);

  const activeCategoryMeta = useMemo(
    () => categories.find((cat) => cat.id === selectedCategory) ?? null,
    [categories, selectedCategory]
  );

  const hasActiveFilters =
    selectedCategory !== "all" ||
    searchQuery.trim().length > 0 ||
    channelFilter !== "all" ||
    regionFilter !== "all" ||
    savedOnly ||
    Boolean(initialSourceFilter);

  const resetAllFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
    setChannelFilter("all");
    setRegionFilter("all");
    setSavedOnly(false);
    setSortBy("trend-desc");
    onClearSourceFilter?.();
  };

  return (
    <section
      id="craft-catalog"
      aria-labelledby="catalog-section-heading"
      className="w-full space-y-6"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B84A27]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Curated Artisanal Intelligence</span>
          </div>
          <h2
            id="catalog-section-heading"
            className="font-editorial mt-1 text-3xl sm:text-4xl font-semibold tracking-tight text-[#191512]"
          >
            New Moroccan Craft Models
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#6C6054]">
            {activeCategoryMeta
              ? activeCategoryMeta.description
              : `Hunted across ${outlierBrands.length} outlier luxury boutiques, global trade salons, and viral social craft feeds — calibrated for Marrakech & Fes atelier margins.`}
          </p>
        </div>

        {/* Atelier Queue Quick Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSavedOnly((prev) => !prev)}
            aria-pressed={savedOnly}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
              savedOnly
                ? "bg-[#B84A27] border-[#B84A27] text-[#FBF8F2] shadow-sm"
                : "bg-[#FBF8F2] border-[#E2D6C3] text-[#191512] hover:border-[#B84A27]/60"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${savedOnly ? "fill-current" : "text-[#B84A27]"}`}
              aria-hidden="true"
            />
            <span>Atelier Queue</span>
            <span
              className={`font-mono text-[11px] rounded-md px-1.5 py-0.5 ${
                savedOnly
                  ? "bg-[#FBF8F2]/20 text-[#FBF8F2]"
                  : "bg-[#EFE7D8] text-[#191512]"
              }`}
            >
              {savedIds.length}
            </span>
          </button>
        </div>
      </div>

      {/* Category Ribbon */}
      <CategoryRibbon
        categories={categories}
        selectedCategory={selectedCategory}
        onSelect={setSelectedCategory}
        counts={categoryCounts}
      />

      {/* Search, Channel Pills, Region & Sort Control Surface */}
      <div className="rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-4 shadow-[0_2px_10px_-4px_rgba(25,21,18,0.05)] space-y-4">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Search Input */}
          <div className="relative lg:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6054]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search models, materials (raffia, brass, leather), region, source, tags..."
              aria-label="Search Moroccan craft models"
              className="w-full rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] py-2.5 pl-10 pr-9 text-sm text-[#191512] placeholder:text-[#6C6054]/80 focus:border-[#B84A27] focus:bg-[#FBF8F2] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#6C6054] hover:bg-[#EFE7D8] hover:text-[#191512] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Craft Region Select */}
          <div className="relative lg:col-span-3">
            <MapPin
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C58638]"
              aria-hidden="true"
            />
            <select
              value={regionFilter}
              onChange={(event) => setRegionFilter(event.target.value as RegionFilter)}
              aria-label="Filter by Moroccan craft region"
              className="w-full appearance-none rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] py-2.5 pl-9 pr-8 text-sm font-medium text-[#191512] focus:border-[#B84A27] focus:bg-[#FBF8F2] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/15 cursor-pointer"
            >
              <option value="all">All Craft Regions</option>
              {availableRegions.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#6C6054] text-xs"
            >
              ▾
            </span>
          </div>

          {/* Sort Select */}
          <div className="relative lg:col-span-4">
            <SlidersHorizontal
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0E4D45]"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              aria-label="Sort craft models"
              className="w-full appearance-none rounded-xl border border-[#E2D6C3] bg-[#F7F2E9] py-2.5 pl-9 pr-8 text-sm font-medium text-[#191512] focus:border-[#B84A27] focus:bg-[#FBF8F2] focus:outline-none focus:ring-2 focus:ring-[#B84A27]/15 cursor-pointer"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#6C6054] text-xs"
            >
              ▾
            </span>
          </div>
        </div>

        {/* Channel Filter Pills + Active Source Filter Chip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#E2D6C3]/70">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by source channel">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6C6054]">
              <Filter className="h-3 w-3 text-[#B84A27]" aria-hidden="true" />
              Channel
            </span>
            {CHANNEL_OPTIONS.map((option) => {
              const isActive = channelFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setChannelFilter(option.value)}
                  aria-pressed={isActive}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#191512] border-[#191512] text-[#FBF8F2]"
                      : "bg-[#F7F2E9] border-[#E2D6C3] text-[#6C6054] hover:border-[#B84A27]/50 hover:text-[#191512]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active Source Filter Chip (when triggered from Outlier Brand Directory or Radar) */}
            {initialSourceFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B4B8A]/30 bg-[#1B4B8A]/10 px-3 py-1 text-xs font-semibold text-[#1B4B8A]">
                <Store className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Source: {matchedOutlierBrand ? matchedOutlierBrand.name : initialSourceFilter}
                </span>
                {matchedOutlierBrand?.origin && (
                  <span className="font-normal text-[#1B4B8A]/75">
                    ({matchedOutlierBrand.origin})
                  </span>
                )}
                {onClearSourceFilter && (
                  <button
                    type="button"
                    onClick={onClearSourceFilter}
                    aria-label="Clear source filter"
                    className="ml-0.5 rounded-full p-0.5 hover:bg-[#1B4B8A]/20 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            )}

            <span className="font-mono text-xs text-[#6C6054]">
              Showing <strong className="text-[#191512]">{filteredAndSortedModels.length}</strong>{" "}
              of {models.length}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#B84A27] hover:bg-[#B84A27]/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Editorial Grid or Refined Empty State */}
      {filteredAndSortedModels.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredAndSortedModels.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              isSaved={savedSet.has(model.id)}
              onToggleSave={onToggleSave}
              onSelect={onSelectModel}
            />
          ))}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] px-6 py-14 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 zellige-grid opacity-60"
          />
          <div className="relative z-10 mx-auto max-w-md">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C58638]/40 bg-[#F7F2E9] text-[#B84A27]">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-editorial mt-4 text-2xl font-semibold text-[#191512]">
              No craft models match this atelier filter
            </h3>
            <p className="mt-2 text-sm text-[#6C6054]">
              {savedOnly && savedIds.length === 0
                ? "Your Atelier Queue is currently empty. Bookmark standout lamps, rugs, leather pieces, or ceramics to build your workshop production queue."
                : "Try broadening your search terms, switching craft regions, or clearing the active source filter to inspect the full Moroccan craft catalog."}
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B84A27] px-5 py-2.5 text-sm font-semibold text-[#FBF8F2] shadow-sm transition-colors hover:bg-[#9D3D1F] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset All Filters
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
