"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Compass,
  ExternalLink,
  Globe,
  MapPin,
  Radio,
  Sparkles,
  Store,
  Tag,
} from "lucide-react";
import type {
  CraftCategoryId,
  CraftModel,
  OutlierBrand,
  SalonEvent,
} from "@/types/soukpulse";

const CATEGORY_LABELS: Record<CraftCategoryId, string> = {
  "cuivre-lamps": "Cuivre & Brass",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Rugs & Textiles",
  tabourets: "Tabourets & Wood",
  "leather-bags-belts": "Leather & Belts",
  babouches: "Babouches",
  ceramics: "Ceramics",
  "home-decor": "Home Decor",
};

function getSalonStatusStyle(status: SalonEvent["status"]): {
  badge: string;
  dot: string;
} {
  switch (status) {
    case "Live Radar":
      return {
        badge: "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]",
        dot: "bg-[#0E4D45] animate-pulse-soft",
      };
    case "Upcoming":
      return {
        badge: "border-[#C58638]/40 bg-[#C58638]/15 text-[#8A5A1A]",
        dot: "bg-[#C58638]",
      };
    case "Recap Analyzed":
      return {
        badge: "border-[#1B4B8A]/30 bg-[#1B4B8A]/10 text-[#1B4B8A]",
        dot: "bg-[#1B4B8A]",
      };
  }
}

function getFeedTypeMeta(feedType: OutlierBrand["feedType"]): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (feedType) {
    case "shopify-json":
      return {
        label: "Live Shopify API",
        badgeClass: "border-[#0E4D45]/30 bg-[#0E4D45]/10 text-[#0E4D45]",
        dotClass: "bg-[#0E4D45]",
      };
    case "woocommerce-api":
      return {
        label: "Live WooCommerce API",
        badgeClass: "border-[#1B4B8A]/30 bg-[#1B4B8A]/10 text-[#1B4B8A]",
        dotClass: "bg-[#1B4B8A]",
      };
    case "web-radar":
      return {
        label: "Web Radar",
        badgeClass: "border-[#C58638]/40 bg-[#C58638]/15 text-[#8A5A1A]",
        dotClass: "bg-[#C58638]",
      };
  }
}

export function SalonsOutliersView({
  salons,
  outlierBrands,
  models,
  onFilterBySource,
}: {
  salons: SalonEvent[];
  outlierBrands: OutlierBrand[];
  models: CraftModel[];
  onFilterBySource: (sourceName: string) => void;
}) {
  const [feedFilter, setFeedFilter] = useState<"all" | OutlierBrand["feedType"]>("all");

  const modelCountByBrand = useMemo(() => {
    const map = new Map<string, number>();
    for (const brand of outlierBrands) {
      const brandNameLower = brand.name.toLowerCase();
      const brandDomainLower = brand.domain.toLowerCase().replace(/^www\./, "");
      const count = models.filter((m) => {
        const srcName = m.sourceName.toLowerCase();
        const srcDomain = m.sourceDomain.toLowerCase().replace(/^www\./, "");
        return (
          srcName === brandNameLower ||
          srcName.includes(brandNameLower) ||
          (brandDomainLower.length > 0 && srcDomain.includes(brandDomainLower))
        );
      }).length;
      map.set(brand.id, count);
    }
    return map;
  }, [outlierBrands, models]);

  const filteredBrands = useMemo(() => {
    if (feedFilter === "all") return outlierBrands;
    return outlierBrands.filter((b) => b.feedType === feedFilter);
  }, [outlierBrands, feedFilter]);

  const liveApiCount = useMemo(
    () => outlierBrands.filter((b) => b.feedType !== "web-radar").length,
    [outlierBrands]
  );

  return (
    <div className="space-y-10">
      {/* Section 1: International Trade Salons Radar */}
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C3] bg-[#FBF8F2] px-3 py-1 text-xs font-medium text-[#6C6054]">
              <Compass className="h-3.5 w-3.5 text-[#B84A27]" />
              <span className="font-mono uppercase tracking-wider">Global Wholesale Buyer Radar</span>
            </div>
            <h2 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-[#191512]">
              International Trade Salons Radar
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#6C6054]">
              Where boutique buyers from Paris, New York, and London place next season’s Moroccan craft orders —
              distilled into actionable material, finish, and wholesale price intelligence.
            </p>
          </div>
          <div className="self-start rounded-xl border border-[#E2D6C3] bg-[#FBF8F2] px-4 py-2 font-mono text-xs text-[#6C6054] sm:self-auto">
            <span className="font-semibold text-[#191512]">{salons.length}</span> Major Salons Monitored
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {salons.map((salon) => {
            const statusStyle = getSalonStatusStyle(salon.status);
            return (
              <article
                key={salon.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-6 shadow-sm transition hover:border-[#C58638]/80"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${statusStyle.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                          {salon.status}
                        </span>
                        <span className="rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#5A4F45]">
                          Wholesale: {salon.wholesalePriceBandUsd}
                        </span>
                      </div>
                      <h3 className="mt-2.5 font-editorial text-2xl font-semibold text-[#191512]">
                        {salon.name}
                      </h3>
                    </div>

                    <a
                      href={salon.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-1.5 text-xs font-medium text-[#4A4037] transition hover:border-[#B84A27] hover:text-[#B84A27]"
                    >
                      <span>Salon Site</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#6C6054]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#B84A27]" />
                      {salon.city}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Calendar className="h-3.5 w-3.5 text-[#C58638]" />
                      {salon.dates}
                    </span>
                  </div>

                  {/* Focus Categories */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {salon.focusCategories.map((cat) => (
                      <span
                        key={cat}
                        className="rounded-md bg-[#EFE7D8] px-2 py-0.5 text-[11px] font-medium text-[#4A4037]"
                      >
                        {CATEGORY_LABELS[cat]}
                      </span>
                    ))}
                  </div>

                  {/* Hot Materials */}
                  <div className="mt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C6054]">
                      Hot Materials &amp; Finishes
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {salon.hotMaterials.map((mat) => (
                        <span
                          key={mat}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 text-xs text-[#191512]"
                        >
                          <Tag className="h-3 w-3 text-[#C58638]" />
                          {mat}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Outlier Exhibitors */}
                  <div className="mt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6C6054]">
                      Outlier Exhibitors Setting Pace
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {salon.outlierExhibitors.map((exhibitor) => (
                        <span
                          key={exhibitor}
                          className="rounded-md border border-[#E2D6C3] bg-[#FBF8F2] px-2.5 py-1 text-xs font-medium text-[#191512]"
                        >
                          {exhibitor}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Maâlem Key Takeaway */}
                <div className="mt-5 rounded-xl border border-[#C58638]/35 border-l-4 border-l-[#B84A27] bg-[#F7F2E9] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#B84A27]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Maâlem Key Takeaway</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#3A312A]">{salon.keyTakeaway}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="brass-divider h-px w-full" />

      {/* Section 2: Outlier Moroccan Concept Boutiques */}
      <section className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2D6C3] bg-[#FBF8F2] px-3 py-1 text-xs font-medium text-[#6C6054]">
              <Store className="h-3.5 w-3.5 text-[#0E4D45]" />
              <span className="font-mono uppercase tracking-wider">
                {liveApiCount} Direct Live Feeds + {outlierBrands.length - liveApiCount} Web Radars
              </span>
            </div>
            <h2 className="mt-2 font-editorial text-3xl font-semibold tracking-tight text-[#191512]">
              Outlier Moroccan Concept Boutiques
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#6C6054]">
              High-margin international concept stores and luxury Marrakech ateliers our AI hunters monitor for newly
              dropped lighting, rugs, babouches, leatherwork, and ceramics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E2D6C3] bg-[#FBF8F2] p-1">
            {(
              [
                { id: "all", label: `All (${outlierBrands.length})` },
                { id: "shopify-json", label: "Live Shopify API" },
                { id: "woocommerce-api", label: "Live WooCommerce API" },
                { id: "web-radar", label: "Web Radar" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFeedFilter(option.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  feedFilter === option.id
                    ? "bg-[#191512] text-[#FBF8F2]"
                    : "text-[#6C6054] hover:bg-[#EFE7D8] hover:text-[#191512]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBrands.map((brand) => {
            const feedMeta = getFeedTypeMeta(brand.feedType);
            const liveCatalogCount = modelCountByBrand.get(brand.id) ?? 0;
            const displayCount = liveCatalogCount > 0 ? liveCatalogCount : (brand.liveItemCount ?? 0);

            return (
              <article
                key={brand.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2D6C3] bg-[#FBF8F2] p-5 shadow-sm transition hover:border-[#B84A27]/60"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${feedMeta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${feedMeta.dotClass}`} />
                      {feedMeta.label}
                    </span>
                    <span className="rounded-md border border-[#E2D6C3] bg-[#F7F2E9] px-2 py-0.5 font-mono text-xs font-semibold text-[#8A5A1A]">
                      {brand.priceIndex}
                    </span>
                  </div>

                  <div className="mt-3">
                    <h3 className="font-editorial text-2xl font-semibold text-[#191512]">{brand.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#6C6054]">
                      <span>{brand.origin}</span>
                      <span>•</span>
                      <span className="font-mono text-[11px]">{brand.domain}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[#E2D6C3] bg-[#F7F2E9] px-2.5 py-0.5 text-[11px] font-medium text-[#191512]">
                      {brand.positioning}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#0E4D45]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0E4D45]">
                      <Radio className="h-3 w-3" />
                      {displayCount} {liveCatalogCount > 0 ? "models live" : "tracked"}
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {brand.specialty.map((cat) => (
                      <span
                        key={cat}
                        className="rounded-md bg-[#EFE7D8] px-2 py-0.5 text-[11px] text-[#4A4037]"
                      >
                        {CATEGORY_LABELS[cat]}
                      </span>
                    ))}
                  </div>

                  {brand.salonPresence.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6C6054]">
                      <Globe className="h-3 w-3 text-[#C58638]" />
                      <span>Salons:</span>
                      <span className="font-medium text-[#3A312A]">{brand.salonPresence.join(" • ")}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E2D6C3] pt-3.5">
                  <a
                    href={brand.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6C6054] transition hover:text-[#191512]"
                  >
                    <span>Visit Store</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onFilterBySource(brand.name)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#191512] px-3 py-1.5 text-xs font-semibold text-[#FBF8F2] transition hover:bg-[#B84A27]"
                  >
                    <span>View Hunted Models</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
