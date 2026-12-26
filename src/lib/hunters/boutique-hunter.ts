import { evaluateMoroccanAuthenticity } from "@/lib/hunters/authenticity-gatekeeper";
import { enrichCraftModel } from "@/lib/hunters/craft-analyst";
import type {
  AgentId,
  AgentLogEntry,
  CraftCategoryId,
  CraftModel,
  RejectedItemAudit,
  SourceChannel,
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

interface CollectionFeedSpec {
  id: string;
  brandId: string;
  sourceName: string;
  sourceDomain: string;
  baseUrl: string;
  feedUrl: string;
  feedType: "shopify-json" | "woocommerce-api";
  currency: "USD" | "EUR" | "GBP" | "MAD";
  categoryOverride: CraftCategoryId;
  sourceChannel: SourceChannel;
  salonBadge?: string;
}

export interface BoutiqueHunterOptions {
  focusQuery?: string;
  category?: CraftCategoryId | "all";
}

export interface BoutiqueHunterResult {
  models: CraftModel[];
  rejectedAudit: RejectedItemAudit[];
  logs: AgentLogEntry[];
  succeededSources: number;
  totalSources: number;
  brandCounts: Record<string, number>;
}

const VALID_IMAGE_EXT = /\.(jpg|jpeg|png|webp)$/i;
const USER_AGENT = "SoukPulseAI/2.0 (+https://soukpulse.vercel.app; Moroccan Craft Authenticity Crawler)";

const CURRENCY_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  MAD: 0.1,
};

export const PURE_MOROCCAN_COLLECTION_FEEDS: CollectionFeedSpec[] = [
  // 1. Cuivre & Brass Lamps
  {
    id: "moroccanartisanat-ceiling-lights",
    brandId: "moroccan-artisanat",
    sourceName: "Moroccan Artisanat",
    sourceDomain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/ceiling-lights/products.json?limit=12",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
  },
  {
    id: "moroccanartisanat-brass-sconces",
    brandId: "moroccan-artisanat",
    sourceName: "Moroccan Artisanat",
    sourceDomain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/brass-wall-sconces/products.json?limit=12",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW Featured",
  },
  {
    id: "artisanat-shop-luminaire",
    brandId: "artisanat-shop",
    sourceName: "Artisanat Shop",
    sourceDomain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/luminaire-marocain/products.json?limit=12",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
  },
  {
    id: "moroccancorridor-lighting",
    brandId: "moroccan-corridor",
    sourceName: "Moroccan Corridor",
    sourceDomain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/moroccan-lighting/products.json?limit=8",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
  },
  {
    id: "moroccanbazaar-lights",
    brandId: "moroccan-bazaar",
    sourceName: "Moroccan Bazaar",
    sourceDomain: "moroccanbazaar.co.uk",
    baseUrl: "https://moroccanbazaar.co.uk",
    feedUrl: "https://moroccanbazaar.co.uk/wp-json/wc/store/v1/products?search=light&per_page=10",
    feedType: "woocommerce-api",
    currency: "GBP",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Decorex London",
  },

  // 2. Raffia Lamps & Lighting
  {
    id: "moroccanartisanat-raffia-lamps",
    brandId: "moroccan-artisanat",
    sourceName: "Moroccan Artisanat",
    sourceDomain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/raffia-straw-lamps/products.json?limit=14",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "raffia-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
  },
  {
    id: "cosydar-raphia-luminaires",
    brandId: "cosydar-deco",
    sourceName: "Cosydar Déco",
    sourceDomain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/luminaires-tresses-en-raphia-naturel-c102x3770026/products.json?limit=12",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "raffia-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
  },

  // 3. Rugs & Textiles
  {
    id: "benirugs-atlas",
    brandId: "beni-rugs",
    sourceName: "Beni Rugs",
    sourceDomain: "www.benirugs.com",
    baseUrl: "https://www.benirugs.com",
    feedUrl: "https://www.benirugs.com/products.json?limit=12",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "Shoppe Object NY",
  },
  {
    id: "marrakechsouk-beni-ourain",
    brandId: "the-marrakech-souk",
    sourceName: "The Marrakech Souk",
    sourceDomain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/beni-ourain-rugs/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
  },
  {
    id: "marrakechsouk-azilal",
    brandId: "the-marrakech-souk",
    sourceName: "The Marrakech Souk",
    sourceDomain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/azilal-rugs/products.json?limit=8",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "Shoppe Object NY",
  },

  // 4. Tabourets & Woodcraft
  {
    id: "cosydar-tabourets",
    brandId: "cosydar-deco",
    sourceName: "Cosydar Déco",
    sourceDomain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/tabouret-maroc-en-bois-c102x2846422/products.json?limit=10",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
  },
  {
    id: "cosydar-bancs",
    brandId: "cosydar-deco",
    sourceName: "Cosydar Déco",
    sourceDomain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/banc-style-boheme-en-bois-naturel-c102x3020251/products.json?limit=6",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Wholesale",
  },
  {
    id: "moroccancorridor-ottomans",
    brandId: "moroccan-corridor",
    sourceName: "Moroccan Corridor",
    sourceDomain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/tabouret-ottomans/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
  },

  // 5. Leather Bags & Belts
  {
    id: "moroccancorridor-leather",
    brandId: "moroccan-corridor",
    sourceName: "Moroccan Corridor",
    sourceDomain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/new-arrivals-leather-gallery/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
  },
  {
    id: "biyadina-leather-bags",
    brandId: "biyadina",
    sourceName: "Biyadina",
    sourceDomain: "store.biyadina.com",
    baseUrl: "https://store.biyadina.com",
    feedUrl: "https://store.biyadina.com/collections/moroccan-leather-bags/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
  },
  {
    id: "artisanat-shop-maroquinerie",
    brandId: "artisanat-shop",
    sourceName: "Artisanat Shop",
    sourceDomain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/maroquinerie/products.json?limit=10",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "faire-wholesale",
    salonBadge: "Who's Next Paris",
  },

  // 6. Babouches & Footwear
  {
    id: "airbabouche-signature",
    brandId: "air-babouche",
    sourceName: "Air Babouche",
    sourceDomain: "www.airbabouche.com",
    baseUrl: "https://www.airbabouche.com",
    feedUrl: "https://www.airbabouche.com/products.json?limit=10",
    feedType: "shopify-json",
    currency: "MAD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
  },
  {
    id: "biyadina-slippers",
    brandId: "biyadina",
    sourceName: "Biyadina",
    sourceDomain: "store.biyadina.com",
    baseUrl: "https://store.biyadina.com",
    feedUrl: "https://store.biyadina.com/collections/handmade-moroccan-leather-slippers/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Wholesale",
  },
  {
    id: "marrakechsouk-babouches",
    brandId: "the-marrakech-souk",
    sourceName: "The Marrakech Souk",
    sourceDomain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/babouche-slippers/products.json?limit=6",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
  },
  {
    id: "artisanat-shop-babouches",
    brandId: "artisanat-shop",
    sourceName: "Artisanat Shop",
    sourceDomain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/babouches-femme/products.json?limit=8",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "babouches",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
  },

  // 7. Ceramics & Tadelakt
  {
    id: "chabi-chic-majorelle",
    brandId: "chabi-chic",
    sourceName: "Chabi Chic",
    sourceDomain: "www.chabi-chic.com",
    baseUrl: "https://www.chabi-chic.com",
    feedUrl: "https://www.chabi-chic.com/collections/bleu-majorelle/products.json?limit=12",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "ceramics",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
  },
  {
    id: "artisanat-shop-ceramics",
    brandId: "artisanat-shop",
    sourceName: "Artisanat Shop",
    sourceDomain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/tajine-et-assiettes/products.json?limit=10",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "ceramics",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
  },

  // 8. Home Decor & Baskets
  {
    id: "beldinest-copperware",
    brandId: "beldinest",
    sourceName: "BeldiNest",
    sourceDomain: "beldinest.com",
    baseUrl: "https://beldinest.com",
    feedUrl: "https://beldinest.com/collections/brassware-and-copperware/products.json?limit=10",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW Featured",
  },
  {
    id: "cosydar-baskets",
    brandId: "cosydar-deco",
    sourceName: "Cosydar Déco",
    sourceDomain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/corbeilles-paniers-du-quotidien/products.json?limit=10",
    feedType: "shopify-json",
    currency: "EUR",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Top Seller",
  },
  {
    id: "moroccancorridor-sabra",
    brandId: "moroccan-corridor",
    sourceName: "Moroccan Corridor",
    sourceDomain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/moroccan-sabra-cactus-silk/products.json?limit=8",
    feedType: "shopify-json",
    currency: "USD",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
  },
];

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
  const valid: string[] = [];
  for (const raw of urls) {
    if (!raw || typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) continue;
    const lower = trimmed.toLowerCase();
    if (lower.includes("images.unsplash.com") || lower.includes("unsplash.com/photo")) continue;
    const pathWithoutQuery = lower.split("?")[0].split("#")[0];
    if (pathWithoutQuery.endsWith(".heic") || pathWithoutQuery.endsWith(".heif")) continue;
    if (VALID_IMAGE_EXT.test(pathWithoutQuery)) {
      valid.push(trimmed);
    }
  }
  if (valid.length === 0) return null;
  // Prefer product photos over size-guide graphics when multiple images exist
  const preferred = valid.find((u) => !/guide-des-tailles|size-chart|size-guide/i.test(u));
  return preferred ?? valid[0];
}

function toUsd(amount: number | null, currencyCode: string): number | null {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return null;
  const rate = CURRENCY_TO_USD[currencyCode.toUpperCase()] ?? 1;
  return Math.max(1, Math.round(amount * rate));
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

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function makeLog(
  level: AgentLogEntry["level"],
  message: string,
  source?: string,
  itemsFound?: number,
  agentId: AgentId = "boutique-hunter",
  agentName = "Outlier Boutique Hunter",
): AgentLogEntry {
  return {
    id: `log-${agentId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agentId,
    agentName,
    level,
    message,
    source,
    itemsFound,
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 9000): Promise<T> {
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

async function crawlCollectionFeed(feed: CollectionFeedSpec): Promise<{
  brandId: string;
  models: CraftModel[];
  rejected: RejectedItemAudit[];
  logs: AgentLogEntry[];
  succeeded: boolean;
}> {
  const nowIso = new Date().toISOString();
  const models: CraftModel[] = [];
  const rejected: RejectedItemAudit[] = [];
  const logs: AgentLogEntry[] = [];

  try {
    if (feed.feedType === "shopify-json") {
      const payload = await fetchJsonWithTimeout<ShopifyResponse>(feed.feedUrl, 9000);
      const products = Array.isArray(payload.products) ? payload.products : [];

      for (const product of products) {
        const title = decodeHtmlEntities(product.title ?? "");
        if (!title || title.length < 2) continue;

        const imageUrl = pickValidWebImage((product.images ?? []).map((img) => img.src));
        if (!imageUrl) continue;

        const rawPrice = product.variants?.[0]?.price;
        const parsedPrice = rawPrice !== undefined ? Number(rawPrice) : NaN;
        const hasValidPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
        const priceUsd = hasValidPrice ? toUsd(parsedPrice, feed.currency) : null;
        const priceMad =
          hasValidPrice && feed.currency === "MAD" ? Math.round(parsedPrice) : undefined;

        const handle = product.handle ?? String(product.id ?? normalizeTitleKey(title).replace(/\s+/g, "-"));
        const sourceUrl = `${feed.baseUrl}/products/${handle}`;
        const tags = normalizeShopifyTags(product.tags);
        const description = product.body_html ?? "";

        const auth = evaluateMoroccanAuthenticity({
          title,
          description,
          sourceName: feed.sourceName,
          sourceDomain: feed.sourceDomain,
          category: feed.categoryOverride,
          tags,
          imageUrl,
        });

        if (!auth.accepted) {
          rejected.push({
            title,
            sourceName: feed.sourceName,
            reason: auth.reason,
            rejectedAt: nowIso,
          });
          logs.push(
            makeLog(
              "warn",
              `Blocked "${title}" (${feed.sourceName}) — ${auth.reason}`,
              feed.sourceName,
              0,
              "authenticity-gatekeeper",
              "Maâlem Authenticity Gatekeeper",
            ),
          );
          continue;
        }

        const enriched = enrichCraftModel({
          id: `live-${feed.brandId}-${handle}`.slice(0, 96),
          title,
          productType: product.product_type ?? "",
          description,
          tags,
          sourceName: feed.sourceName,
          sourceDomain: feed.sourceDomain,
          sourceChannel: feed.sourceChannel,
          sourceUrl,
          imageUrl,
          priceUsd,
          priceMad,
          discoveredAt: nowIso,
          publishedAt: product.published_at ?? product.created_at ?? product.updated_at,
          isLiveHunted: true,
          salonBadge: feed.salonBadge,
          huntedBy: "boutique-hunter",
          categoryOverride: feed.categoryOverride,
        });

        models.push({
          ...enriched,
          authenticityScore: auth.score,
          authenticityReason: auth.reason,
        });
      }

      logs.unshift(
        makeLog(
          "success",
          `Crawled ${feed.sourceName} [${feed.categoryOverride}] → ${models.length} authentic pieces verified${
            rejected.length > 0 ? ` (${rejected.length} blocked by Gatekeeper)` : ""
          }.`,
          feed.sourceName,
          models.length,
        ),
      );

      return {
        brandId: feed.brandId,
        models,
        rejected,
        logs,
        succeeded: true,
      };
    }

    // WooCommerce Store API v1
    let products: WooProduct[];
    try {
      const raw = await fetchJsonWithTimeout<WooProduct[]>(feed.feedUrl, 9000);
      products = Array.isArray(raw) ? raw : [];
    } catch (primaryErr) {
      if (feed.feedUrl.includes("per_page=")) {
        const lighterUrl = feed.feedUrl.replace(/per_page=\d+/, "per_page=6");
        const fallbackRaw = await fetchJsonWithTimeout<WooProduct[]>(lighterUrl, 5000);
        products = Array.isArray(fallbackRaw) ? fallbackRaw : [];
      } else {
        throw primaryErr;
      }
    }

    for (const product of products) {
      const title = decodeHtmlEntities(product.name ?? "");
      if (!title || title.length < 2) continue;

      const imageUrl = pickValidWebImage(
        (product.images ?? []).flatMap((img) => [img.src, img.thumbnail]),
      );
      if (!imageUrl) continue;

      const priceUsd = parseWooPriceUsd(product.prices, feed.currency);
      const categories = (product.categories ?? [])
        .map((c) => decodeHtmlEntities(c.name ?? ""))
        .filter(Boolean);
      const tags = [
        ...categories,
        ...(product.tags ?? []).map((t) => decodeHtmlEntities(t.name ?? "")).filter(Boolean),
      ];
      const slug = product.slug ?? String(product.id ?? normalizeTitleKey(title).replace(/\s+/g, "-"));
      const sourceUrl = product.permalink || `${feed.baseUrl}/product/${slug}/`;
      const description = product.short_description || product.description || "";

      const auth = evaluateMoroccanAuthenticity({
        title,
        description,
        sourceName: feed.sourceName,
        sourceDomain: feed.sourceDomain,
        category: feed.categoryOverride,
        tags,
        imageUrl,
      });

      if (!auth.accepted) {
        rejected.push({
          title,
          sourceName: feed.sourceName,
          reason: auth.reason,
          rejectedAt: nowIso,
        });
        logs.push(
          makeLog(
            "warn",
            `Blocked "${title}" (${feed.sourceName}) — ${auth.reason}`,
            feed.sourceName,
            0,
            "authenticity-gatekeeper",
            "Maâlem Authenticity Gatekeeper",
          ),
        );
        continue;
      }

      const enriched = enrichCraftModel({
        id: `live-${feed.brandId}-${slug}`.slice(0, 96),
        title,
        productType: categories.join(", "),
        description,
        tags,
        sourceName: feed.sourceName,
        sourceDomain: feed.sourceDomain,
        sourceChannel: feed.sourceChannel,
        sourceUrl,
        imageUrl,
        priceUsd,
        discoveredAt: nowIso,
        isLiveHunted: true,
        salonBadge: feed.salonBadge,
        huntedBy: "boutique-hunter",
        categoryOverride: feed.categoryOverride,
      });

      models.push({
        ...enriched,
        authenticityScore: auth.score,
        authenticityReason: auth.reason,
      });
    }

    logs.unshift(
      makeLog(
        "success",
        `Crawled ${feed.sourceName} WooCommerce [${feed.categoryOverride}] → ${models.length} authentic pieces verified.`,
        feed.sourceName,
        models.length,
      ),
    );

    return {
      brandId: feed.brandId,
      models,
      rejected,
      logs,
      succeeded: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    return {
      brandId: feed.brandId,
      models: [],
      rejected: [],
      logs: [
        makeLog(
          "warn",
          `${feed.sourceName} [${feed.categoryOverride}] skipped (${message}); preserving verified Moroccan anchors.`,
          feed.sourceName,
          0,
        ),
      ],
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
  const targetFeeds =
    options?.category && options.category !== "all"
      ? PURE_MOROCCAN_COLLECTION_FEEDS.filter((f) => f.categoryOverride === options.category)
      : PURE_MOROCCAN_COLLECTION_FEEDS;

  const logs: AgentLogEntry[] = [
    makeLog(
      "info",
      `Dispatching parallel crawl across ${targetFeeds.length} pure Moroccan atelier collections${
        options?.focusQuery ? ` with focus "${options.focusQuery}"` : ""
      }.`,
    ),
  ];

  const settled = await Promise.all(targetFeeds.map((feed) => crawlCollectionFeed(feed)));

  let succeededSources = 0;
  const brandCounts: Record<string, number> = {};
  const rejectedAudit: RejectedItemAudit[] = [];

  // Deduplicate by normalized title + imageUrl (and domain + normalized title) so repeated SKUs never slip through
  const seenTitleDomain = new Set<string>();
  const seenImageUrls = new Set<string>();
  const seenTitleImage = new Set<string>();
  let allModels: CraftModel[] = [];

  for (const result of settled) {
    logs.push(...result.logs);
    if (result.succeeded) {
      succeededSources += 1;
    }
    rejectedAudit.push(...result.rejected);

    let acceptedUniqueForFeed = 0;
    for (const model of result.models) {
      const titleKey = normalizeTitleKey(model.title);
      const imageKey = model.imageUrl.split("?")[0].toLowerCase();
      const titleDomainKey = `${model.sourceDomain.toLowerCase()}::${titleKey}`;
      const titleImageKey = `${titleKey}::${imageKey}`;

      if (
        seenTitleDomain.has(titleDomainKey) ||
        seenTitleImage.has(titleImageKey) ||
        seenImageUrls.has(imageKey)
      ) {
        continue;
      }

      seenTitleDomain.add(titleDomainKey);
      seenTitleImage.add(titleImageKey);
      seenImageUrls.add(imageKey);
      allModels.push(model);
      acceptedUniqueForFeed += 1;
    }

    brandCounts[result.brandId] = (brandCounts[result.brandId] ?? 0) + acceptedUniqueForFeed;
  }

  logs.push(
    makeLog(
      "signal",
      `Maâlem Authenticity Gatekeeper passed ${allModels.length} unique verified Moroccan crafts and blocked ${rejectedAudit.length} non-Moroccan/off-topic items.`,
      "Authenticity Gatekeeper",
      allModels.length,
      "authenticity-gatekeeper",
      "Maâlem Authenticity Gatekeeper",
    ),
  );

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
          `Focus mission "${options.focusQuery}" matched ${focused.length} verified Moroccan craft pieces — boosted to top of catalog.`,
          undefined,
          focused.length,
        ),
      );
    } else {
      logs.push(
        makeLog(
          "info",
          `No exact live SKU match for "${options.focusQuery}" in current drop; keeping full ${allModels.length}-item verified harvest.`,
        ),
      );
    }
  }

  return {
    models: allModels,
    rejectedAudit,
    logs,
    succeededSources,
    totalSources: targetFeeds.length,
    brandCounts,
  };
}
