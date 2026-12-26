"use client";

import type { CategoryMeta, CraftCategoryId } from "@/types/soukpulse";
import {
  Armchair,
  Compass,
  Flame,
  Footprints,
  Grid2x2,
  Lamp,
  Package,
  ShoppingBag,
  Sparkles,
  Sun,
} from "lucide-react";
import type { ComponentType } from "react";

interface CategoryRibbonProps {
  categories: CategoryMeta[];
  selectedCategory: CraftCategoryId | "all";
  onSelect: (id: CraftCategoryId | "all") => void;
  counts: Record<string, number>;
}

const CATEGORY_ICONS: Record<CraftCategoryId, ComponentType<{ className?: string }>> = {
  "cuivre-lamps": Lamp,
  "raffia-lamps": Sun,
  rugs: Grid2x2,
  tabourets: Armchair,
  "leather-bags-belts": ShoppingBag,
  babouches: Footprints,
  ceramics: Flame,
  "home-decor": Package,
};

export function CategoryRibbon({
  categories,
  selectedCategory,
  onSelect,
  counts,
}: CategoryRibbonProps) {
  const totalCount =
    typeof counts.all === "number"
      ? counts.all
      : categories.reduce((sum, cat) => sum + (counts[cat.id] ?? 0), 0);

  const avgAllMargin =
    categories.length > 0
      ? categories.reduce((sum, cat) => sum + cat.avgMarginX, 0) / categories.length
      : 4.5;

  const isAllActive = selectedCategory === "all";

  return (
    <div className="w-full" role="region" aria-label="Moroccan craft categories">
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#B84A27]" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6C6054]">
            Craft Disciplines &amp; Margin Benchmarks
          </span>
        </div>
        <span className="hidden sm:inline-block font-mono text-[11px] text-[#6C6054]">
          {categories.length} ateliers &middot; {totalCount} models tracked
        </span>
      </div>

      <div
        className="flex gap-2.5 overflow-x-auto pb-2 lg:flex-wrap lg:overflow-visible"
        role="tablist"
        aria-label="Filter models by Moroccan craft category"
      >
        {/* All Moroccan Crafts Pill */}
        <button
          type="button"
          role="tab"
          aria-selected={isAllActive}
          onClick={() => onSelect("all")}
          className={`group shrink-0 flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer ${
            isAllActive
              ? "bg-[#0E4D45] border-[#0E4D45] text-[#FBF8F2] shadow-[0_6px_18px_-6px_rgba(14,77,69,0.45)]"
              : "bg-[#FBF8F2] border-[#E2D6C3] text-[#191512] hover:border-[#0E4D45]/50 hover:bg-[#FAF4EA]"
          }`}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isAllActive
                ? "bg-[#FBF8F2]/15 border-[#FBF8F2]/25 text-[#F2D39B]"
                : "bg-[#0E4D45]/10 border-[#0E4D45]/20 text-[#0E4D45]"
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight whitespace-nowrap">
                All Moroccan Crafts
              </span>
              <span
                className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                  isAllActive
                    ? "bg-[#FBF8F2]/20 text-[#FBF8F2]"
                    : "bg-[#EFE7D8] text-[#191512]"
                }`}
              >
                {totalCount}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span
                dir="rtl"
                className={`text-[11px] leading-none ${
                  isAllActive ? "text-[#FBF8F2]/80" : "text-[#6C6054]"
                }`}
              >
                جميع الحرف المغربية
              </span>
              <span
                className={`font-mono text-[10px] font-medium px-1.5 py-0.5 rounded ${
                  isAllActive
                    ? "bg-[#C58638]/30 text-[#F7DFB3]"
                    : "bg-[#C58638]/12 text-[#8E5B1E]"
                }`}
              >
                avg {avgAllMargin.toFixed(1)}&times;
              </span>
            </div>
          </div>
        </button>

        {/* Individual Craft Categories */}
        {categories.map((category) => {
          const isActive = selectedCategory === category.id;
          const Icon = CATEGORY_ICONS[category.id] ?? Sparkles;
          const itemCount = counts[category.id] ?? 0;

          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(category.id)}
              title={category.description}
              className={`group shrink-0 flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer ${
                isActive
                  ? "bg-[#B84A27] border-[#B84A27] text-[#FBF8F2] shadow-[0_6px_18px_-6px_rgba(184,74,39,0.48)]"
                  : "bg-[#FBF8F2] border-[#E2D6C3] text-[#191512] hover:border-[#B84A27]/50 hover:bg-[#FAF4EA]"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isActive
                    ? "bg-[#FBF8F2]/15 border-[#FBF8F2]/25 text-[#FBF8F2]"
                    : "bg-[#F7F2E9] border-[#E2D6C3] text-[#6C6054] group-hover:text-[#B84A27]"
                }`}
                style={
                  !isActive
                    ? {
                        color: category.accentHex,
                        borderColor: `${category.accentHex}33`,
                        backgroundColor: `${category.accentHex}12`,
                      }
                    : undefined
                }
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tracking-tight whitespace-nowrap">
                    {category.shortLabel || category.label}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? "bg-[#FBF8F2]/20 text-[#FBF8F2]"
                        : itemCount > 0
                          ? "bg-[#EFE7D8] text-[#191512]"
                          : "bg-[#EFE7D8]/60 text-[#6C6054]"
                    }`}
                  >
                    {itemCount}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-2">
                  <span
                    dir="rtl"
                    className={`text-[11px] leading-none ${
                      isActive ? "text-[#FBF8F2]/85" : "text-[#6C6054]"
                    }`}
                  >
                    {category.arabicLabel}
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isActive
                        ? "bg-[#191512]/25 text-[#F7DFB3]"
                        : "bg-[#0E4D45]/10 text-[#0E4D45]"
                    }`}
                  >
                    {category.avgMarginX.toFixed(1)}&times;
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
