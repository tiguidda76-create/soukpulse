import { OUTLIER_BRANDS } from "@/lib/catalog-meta";
import { enrichCraftModel } from "@/lib/hunters/craft-analyst";
import type {
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  OutlierBrand,
} from "@/types/soukpulse";

interface ShopifyImage {
  src?: string;
}

interface ShopifyVariant {
  price?: string | number;
}

interface ShopifyProduct {
  id?: number | string;
  title?: string;
  handle?: string;
  body_html?: string;
  product_type?: string;
  tags?: string[] | string;
  published_at?: string;
  created_at?: string;
  updated_at?: string;
  images?: ShopifyImage[];
  variants?: ShopifyVariant[];
}

interface ShopifyResponse {
  products?: ShopifyProduct[];
}

interface WooImage {
  src?: string;
  thumbnail?: string;
}

interface WooCategory {
  name?: string;
  slug?: string;
}

interface WooTag {
  name?: string;
}

interface WooPrices {
  price?: string;
  regular_price?: string;
  sale_price?: string;
  currency_code?: string;
  currency_minor_unit?: number;
  price_range?: {
    min_amount?: string;
    max_amount?: string;
  } | null;
}

interface WooProduct {
  id?: number | string;
  name?: string;
  slug?: string;
  permalink?: string;
  short_description?: string;
  description?: string;
  categories?: WooCategory[];
  tags?: WooTag[];
  images?: WooImage[];
  prices?: WooPrices;
}

export interface BoutiqueHunterOptions {
  focusQuery?: string;
  category?: CraftCategoryId | "all";
}

export interface BoutiqueHunterResult {
  models: CraftModel[];
  logs: AgentLogEntry[];
  succeededSources: number;
  totalSources: number;
  brandCounts: Record<string, number>;
}

const VALID_IMAGE_EXT = /\.(jpg|jpeg|png|webp)$/i;
const USER_AGENT = "SoukPulseAI/1.0 (+https://soukpulse.vercel.app; Moroccan Craft Trend Radar)";

const CURRENCY_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  MAD: 0.1,
};

const STORE_DEFAULT_CURRENCY: Record<string, string> = {
  "chabi-chic": "EUR",
  "moroccan-bazaar": "GBP",
  lrnce: "EUR",
  "beni-rugs": "USD",
  "baba-souk": "CAD",
  "tigmi-trading": "AUD",
  "casablanca-market": "USD",
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&#8216;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&#038;|&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function pickValidWebImage(urls: Array<string | undefined>): string | null {
  for (const raw of urls) {
    if (!raw || typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) continue;
    const pathWithoutQuery = trimmed.split("?")[0].split("#")[0].toLowerCase();
    if (pathWithoutQuery.endsWith(".heic") || pathWithoutQuery.endsWith(".heif")) continue;
    if (VALID_IMAGE_EXT.test(pathWithoutQuery)) {
      return trimmed;
    }
  }
  return null;
}

function toUsd(amount: number | null, currencyCode: string): number | null {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return null;
  const rate = CURRENCY_TO_USD[currencyCode.toUpperCase()] ?? 1;
  return Math.round(amount * rate);
}

function parseWooPriceUsd(prices: WooPrices | undefined, fallbackCurrency: string): number | null {
  if (!prices) return null;
  const minorUnit = typeof prices.currency_minor_unit === "number" ? prices.currency_minor_unit : 2;
  const divisor = 10 ** minorUnit;
  const candidates = [
    prices.price,
    prices.sale_price,
    prices.regular_price,
    prices.price_range?.min_amount,
    prices.price_range?.max_amount,
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric > 0) {
      const normalized = numeric / divisor;
      if (normalized > 0) {
        return toUsd(normalized, prices.currency_code ?? fallbackCurrency);
      }
    }
  }
  return null;
}

function normalizeShopifyTags(tags: string[] | string | undefined): string[] {
  if (Array.isArray(tags)) {
    return tags.map((t) => t.trim()).filter(Boolean);
  }
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function makeLog(
  level: AgentLogEntry["level"],
  message: string,
  source?: string,
  itemsFound?: number,
): AgentLogEntry {
  return {
    id: `log-boutique-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId: "boutique-hunter",
    agentName: "Outlier Boutique Hunter",
    level,
    message,
    source,
    itemsFound,
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/plain, */*",
    },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as T;
}

async function crawlSingleBrand(brand: OutlierBrand): Promise<{
  brandId: string;
  models: CraftModel[];
  log: AgentLogEntry;
  succeeded: boolean;
}> {
  const feedUrl = brand.feedUrl;
  if (!feedUrl) {
    return {
      brandId: brand.id,
      models: [],
      log: makeLog("info", `Skipped ${brand.name} (web-radar brand handled by Salon Scout).`, brand.name, 0),
      succeeded: false,
    };
  }

  const defaultCurrency = STORE_DEFAULT_CURRENCY[brand.id] ?? "USD";
  const nowIso = new Date().toISOString();

  try {
    if (brand.feedType === "shopify-json") {
      const payload = await fetchJsonWithTimeout<ShopifyResponse>(feedUrl, 8000);
      const products = Array.isArray(payload.products) ? payload.products : [];
      const models: CraftModel[] = [];

      for (const product of products) {
        const title = decodeHtmlEntities(product.title ?? "");
        if (!title || title.length < 2) continue;

        const imageUrl = pickValidWebImage((product.images ?? []).map((img) => img.src));
        if (!imageUrl) continue;

        const rawPrice = product.variants?.[0]?.price;
        const parsedPrice = rawPrice !== undefined ? Number(rawPrice) : NaN;
        const priceUsd =
          Number.isFinite(parsedPrice) && parsedPrice > 0
            ? toUsd(parsedPrice, defaultCurrency)
            : null;

        const handle = product.handle ?? String(product.id ?? title.toLowerCase().replace(/\s+/g, "-"));
        const sourceUrl = `https://${brand.domain}/products/${handle}`;
        const tags = normalizeShopifyTags(product.tags);
        const salonBadge = brand.salonPresence[0];

        const enriched = enrichCraftModel({
          id: `live-${brand.id}-${handle}`.slice(0, 96),
          title,
          productType: product.product_type ?? "",
          description: product.body_html ?? "",
          tags,
          sourceName: brand.name,
          sourceDomain: brand.domain,
          sourceChannel: brand.positioning === "Wholesale Outlier" ? "faire-wholesale" : "outlier-website",
          sourceUrl,
          imageUrl,
          priceUsd,
          discoveredAt: nowIso,
          publishedAt: product.published_at ?? product.created_at ?? product.updated_at,
          isLiveHunted: true,
          salonBadge,
          huntedBy: "boutique-hunter",
        });

        models.push(enriched);
      }

      return {
        brandId: brand.id,
        models,
        log: makeLog(
          "success",
          `Crawled ${brand.name} Shopify API → ${models.length} valid models (filtered .heic & missing photos).`,
          brand.name,
          models.length,
        ),
        succeeded: true,
      };
    }

    // WooCommerce Store API v1
    let products: WooProduct[];
    try {
      const raw = await fetchJsonWithTimeout<WooProduct[]>(feedUrl, 8000);
      products = Array.isArray(raw) ? raw : [];
    } catch (primaryErr) {
      // If a heavy WooCommerce endpoint times out at per_page=35, retry with a lighter page size
      if (feedUrl.includes("per_page=")) {
        const lighterUrl = feedUrl.replace(/per_page=\d+/, "per_page=6");
        const fallbackRaw = await fetchJsonWithTimeout<WooProduct[]>(lighterUrl, 4500);
        products = Array.isArray(fallbackRaw) ? fallbackRaw : [];
      } else {
        throw primaryErr;
      }
    }

    const models: CraftModel[] = [];

    for (const product of products) {
      const title = decodeHtmlEntities(product.name ?? "");
      if (!title || title.length < 2) continue;

      const imageUrl = pickValidWebImage(
        (product.images ?? []).flatMap((img) => [img.src, img.thumbnail]),
      );
      if (!imageUrl) continue;

      const priceUsd = parseWooPriceUsd(product.prices, defaultCurrency);
      const categories = (product.categories ?? [])
        .map((c) => decodeHtmlEntities(c.name ?? ""))
        .filter(Boolean);
      const tags = [
        ...categories,
        ...(product.tags ?? []).map((t) => decodeHtmlEntities(t.name ?? "")).filter(Boolean),
      ];
      const slug = product.slug ?? String(product.id ?? title.toLowerCase().replace(/\s+/g, "-"));
      const sourceUrl = product.permalink || `${brand.url}/product/${slug}/`;
      const salonBadge = brand.salonPresence[0];

      const enriched = enrichCraftModel({
        id: `live-${brand.id}-${slug}`.slice(0, 96),
        title,
        productType: categories.join(", "),
        description: product.short_description || product.description || "",
        tags,
        sourceName: brand.name,
        sourceDomain: brand.domain,
        sourceChannel: "outlier-website",
        sourceUrl,
        imageUrl,
        priceUsd,
        discoveredAt: nowIso,
        isLiveHunted: true,
        salonBadge,
        huntedBy: "boutique-hunter",
      });

      models.push(enriched);
    }

    return {
      brandId: brand.id,
      models,
      log: makeLog(
        "success",
        `Crawled ${brand.name} WooCommerce Store API → ${models.length} verified models extracted.`,
        brand.name,
        models.length,
      ),
      succeeded: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    return {
      brandId: brand.id,
      models: [],
      log: makeLog(
        "warn",
        `${brand.name} live endpoint skipped (${message}); preserving curated & cached benchmarks.`,
        brand.name,
        0,
      ),
      succeeded: false,
    };
  }
}

function matchesFocus(model: CraftModel, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = [
    model.title,
    model.subtitle,
    model.category,
    model.sourceName,
    model.tags.join(" "),
    model.atelierSpec.technique,
    model.atelierSpec.craftRegion,
    model.atelierSpec.materials.join(" "),
  ]
    .join(" ")
    .toLowerCase();

  return tokens.some((tok) => haystack.includes(tok));
}

export async function runBoutiqueHunter(
  options?: BoutiqueHunterOptions,
): Promise<BoutiqueHunterResult> {
  const liveBrands = OUTLIER_BRANDS.filter(
    (b) => (b.feedType === "shopify-json" || b.feedType === "woocommerce-api") && Boolean(b.feedUrl),
  );

  const logs: AgentLogEntry[] = [
    makeLog(
      "info",
      `Dispatching parallel crawl across ${liveBrands.length} live Moroccan outlier stores${
        options?.focusQuery ? ` with focus "${options.focusQuery}"` : ""
      }.`,
    ),
  ];

  const settled = await Promise.all(liveBrands.map((brand) => crawlSingleBrand(brand)));

  let succeededSources = 0;
  const brandCounts: Record<string, number> = {};
  let allModels: CraftModel[] = [];

  for (const result of settled) {
    logs.push(result.log);
    if (result.succeeded) {
      succeededSources += 1;
    }
    brandCounts[result.brandId] = result.models.length;
    allModels = allModels.concat(result.models);
  }

  if (options?.category && options.category !== "all") {
    const filtered = allModels.filter((m) => m.category === options.category);
    if (filtered.length > 0) {
      allModels = filtered;
      logs.push(
        makeLog(
          "signal",
          `Category filter "${options.category}" narrowed live haul to ${filtered.length} targeted models.`,
          undefined,
          filtered.length,
        ),
      );
    }
  }

  if (options?.focusQuery && options.focusQuery.trim().length > 0) {
    const tokens = options.focusQuery
      .toLowerCase()
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    const focused = allModels.filter((m) => matchesFocus(m, tokens));
    if (focused.length > 0) {
      const boosted = focused.map((m) => ({
        ...m,
        trendScore: Math.min(98, m.trendScore + 4),
        isBreakout: true,
      }));
      const rest = allModels.filter((m) => !matchesFocus(m, tokens));
      allModels = [...boosted, ...rest];
      logs.push(
        makeLog(
          "signal",
          `Focus mission "${options.focusQuery}" matched ${focused.length} live outlier products — boosted to top of catalog.`,
          undefined,
          focused.length,
        ),
      );
    } else {
      logs.push(
        makeLog(
          "info",
          `No exact live SKU match for "${options.focusQuery}" in current drop; keeping full ${allModels.length}-item live harvest.`,
        ),
      );
    }
  }

  return {
    models: allModels,
    logs,
    succeededSources,
    totalSources: liveBrands.length,
    brandCounts,
  };
}
