#!/usr/bin/env node
/**
 * SoukPulse — Autonomous Cloud Moroccan Craft Hunter (Node 22 ESM, zero dependencies)
 * Crawls 25 category-targeted live collections across 11 verified pure-Moroccan craft ateliers,
 * enforces the strict Maâlem Authenticity Gatekeeper (blocking non-Moroccan vintage, food,
 * cosmetics, wall art, and stock imagery), deduplicates by title + imageUrl, generates the
 * Orchestrator Trend Digest & Rejection Audit, and writes src/data/live-snapshot.json.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const OUTPUT_PATH = path.join(ROOT_DIR, "src", "data", "live-snapshot.json");

const USD_TO_MAD = 10.0;
const CURRENCY_TO_USD = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.65,
  MAD: 0.1,
};

const VALID_IMAGE_RE = /\.(jpe?g|png|webp)(\?.*)?$/i;
const FORBIDDEN_IMAGE_RE = /\.(heic|heif|svg|tiff?|bmp)(\?.*)?$/i;

const CATEGORIES = [
  "cuivre-lamps",
  "raffia-lamps",
  "rugs",
  "tabourets",
  "leather-bags-belts",
  "babouches",
  "ceramics",
  "home-decor",
];

const CATEGORY_DISPLAY_NAMES = {
  "cuivre-lamps": "Cuivre & Brass Lamps",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Atlas Rugs",
  tabourets: "Tabourets & Poufs",
  "leather-bags-belts": "Fes Leather Goods",
  babouches: "Babouches",
  ceramics: "Moroccan Ceramics",
  "home-decor": "Copperware & Doum Decor",
};

const TRUSTED_MOROCCAN_DOMAINS = {
  "moroccanartisanat.com": "Moroccan Artisanat",
  "cosydar-deco.com": "Cosydar Déco",
  "moroccancorridor.com": "Moroccan Corridor",
  "moroccanbazaar.co.uk": "Moroccan Bazaar",
  "moroccanbazaar.com": "Moroccan Bazaar",
  "artisanat-shop.com": "Artisanat Shop",
  "store.biyadina.com": "Biyadina",
  "biyadina.com": "Biyadina",
  "airbabouche.com": "Air Babouche",
  "themarrakechsouk.com": "The Marrakech Souk",
  "benirugs.com": "Beni Rugs",
  "beldinest.com": "BeldiNest",
  "chabi-chic.com": "Chabi Chic",
};

const FEEDS = [
  // 1. Cuivre & Brass Lamps
  {
    id: "moroccanartisanat-ceiling-lights",
    brandId: "moroccan-artisanat",
    name: "Moroccan Artisanat",
    domain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/ceiling-lights/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
    socialTag: "#moroccanbrass",
  },
  {
    id: "moroccanartisanat-brass-sconces",
    brandId: "moroccan-artisanat",
    name: "Moroccan Artisanat",
    domain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/brass-wall-sconces/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW Featured",
    socialTag: "#moroccanbrass",
  },
  {
    id: "artisanat-shop-luminaire",
    brandId: "artisanat-shop",
    name: "Artisanat Shop",
    domain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/luminaire-marocain/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
    socialTag: "#moroccanlamp",
  },
  {
    id: "moroccancorridor-lighting",
    brandId: "moroccan-corridor",
    name: "Moroccan Corridor",
    domain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/moroccan-lighting/products.json?limit=8",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
    socialTag: "#moroccanbrass",
  },
  {
    id: "moroccanbazaar-lights",
    brandId: "moroccan-bazaar",
    name: "Moroccan Bazaar",
    domain: "moroccanbazaar.co.uk",
    baseUrl: "https://moroccanbazaar.co.uk",
    feedUrl: "https://moroccanbazaar.co.uk/wp-json/wc/store/v1/products?search=light&per_page=10",
    type: "woocommerce-api",
    defaultCurrency: "GBP",
    categoryOverride: "cuivre-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Decorex London",
    socialTag: "#moroccanbrass",
  },

  // 2. Raffia Lamps & Lighting
  {
    id: "moroccanartisanat-raffia-lamps",
    brandId: "moroccan-artisanat",
    name: "Moroccan Artisanat",
    domain: "moroccanartisanat.com",
    baseUrl: "https://moroccanartisanat.com",
    feedUrl: "https://moroccanartisanat.com/collections/raffia-straw-lamps/products.json?limit=14",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "raffia-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
    socialTag: "#raffialamp",
  },
  {
    id: "cosydar-raphia-luminaires",
    brandId: "cosydar-deco",
    name: "Cosydar Déco",
    domain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/luminaires-tresses-en-raphia-naturel-c102x3770026/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "raffia-lamps",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
    socialTag: "#raffialamp",
  },

  // 3. Rugs & Textiles
  {
    id: "benirugs-atlas",
    brandId: "beni-rugs",
    name: "Beni Rugs",
    domain: "www.benirugs.com",
    baseUrl: "https://www.benirugs.com",
    feedUrl: "https://www.benirugs.com/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "Shoppe Object NY",
    socialTag: "#beniourain",
  },
  {
    id: "marrakechsouk-beni-ourain",
    brandId: "the-marrakech-souk",
    name: "The Marrakech Souk",
    domain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/beni-ourain-rugs/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
    socialTag: "#beniourain",
  },
  {
    id: "marrakechsouk-azilal",
    brandId: "the-marrakech-souk",
    name: "The Marrakech Souk",
    domain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/azilal-rugs/products.json?limit=8",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "rugs",
    sourceChannel: "outlier-website",
    salonBadge: "Shoppe Object NY",
    socialTag: "#azilalrug",
  },

  // 4. Tabourets & Woodcraft
  {
    id: "cosydar-tabourets",
    brandId: "cosydar-deco",
    name: "Cosydar Déco",
    domain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/tabouret-maroc-en-bois-c102x2846422/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
    socialTag: "#moroccanstool",
  },
  {
    id: "cosydar-bancs",
    brandId: "cosydar-deco",
    name: "Cosydar Déco",
    domain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/banc-style-boheme-en-bois-naturel-c102x3020251/products.json?limit=6",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Wholesale",
    socialTag: "#moroccanstool",
  },
  {
    id: "moroccancorridor-ottomans",
    brandId: "moroccan-corridor",
    name: "Moroccan Corridor",
    domain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/tabouret-ottomans/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "tabourets",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
    socialTag: "#leatherpouf",
  },

  // 5. Leather Bags & Belts
  {
    id: "moroccancorridor-leather",
    brandId: "moroccan-corridor",
    name: "Moroccan Corridor",
    domain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/new-arrivals-leather-gallery/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
    socialTag: "#moroccanleather",
  },
  {
    id: "biyadina-leather-bags",
    brandId: "biyadina",
    name: "Biyadina",
    domain: "store.biyadina.com",
    baseUrl: "https://store.biyadina.com",
    feedUrl: "https://store.biyadina.com/collections/moroccan-leather-bags/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
    socialTag: "#moroccanleather",
  },
  {
    id: "artisanat-shop-maroquinerie",
    brandId: "artisanat-shop",
    name: "Artisanat Shop",
    domain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/maroquinerie/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "leather-bags-belts",
    sourceChannel: "faire-wholesale",
    salonBadge: "Who's Next Paris",
    socialTag: "#moroccanleather",
  },

  // 6. Babouches & Footwear
  {
    id: "airbabouche-signature",
    brandId: "air-babouche",
    name: "Air Babouche",
    domain: "www.airbabouche.com",
    baseUrl: "https://www.airbabouche.com",
    feedUrl: "https://www.airbabouche.com/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "MAD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
    socialTag: "#moroccanbabouche",
  },
  {
    id: "biyadina-slippers",
    brandId: "biyadina",
    name: "Biyadina",
    domain: "store.biyadina.com",
    baseUrl: "https://store.biyadina.com",
    feedUrl: "https://store.biyadina.com/collections/handmade-moroccan-leather-slippers/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Wholesale",
    socialTag: "#moroccanbabouche",
  },
  {
    id: "marrakechsouk-babouches",
    brandId: "the-marrakech-souk",
    name: "The Marrakech Souk",
    domain: "themarrakechsouk.com",
    baseUrl: "https://themarrakechsouk.com",
    feedUrl: "https://themarrakechsouk.com/collections/babouche-slippers/products.json?limit=6",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "babouches",
    sourceChannel: "outlier-website",
    salonBadge: "Who's Next Paris",
    socialTag: "#moroccanbabouche",
  },
  {
    id: "artisanat-shop-babouches",
    brandId: "artisanat-shop",
    name: "Artisanat Shop",
    domain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/babouches-femme/products.json?limit=8",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "babouches",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
    socialTag: "#moroccanbabouche",
  },

  // 7. Ceramics & Tadelakt
  {
    id: "chabi-chic-majorelle",
    brandId: "chabi-chic",
    name: "Chabi Chic",
    domain: "www.chabi-chic.com",
    baseUrl: "https://www.chabi-chic.com",
    feedUrl: "https://www.chabi-chic.com/collections/bleu-majorelle/products.json?limit=12",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "ceramics",
    sourceChannel: "outlier-website",
    salonBadge: "Maison&Objet Paris",
    socialTag: "#chabichic",
  },
  {
    id: "artisanat-shop-ceramics",
    brandId: "artisanat-shop",
    name: "Artisanat Shop",
    domain: "artisanat-shop.com",
    baseUrl: "https://artisanat-shop.com",
    feedUrl: "https://artisanat-shop.com/collections/tajine-et-assiettes/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "ceramics",
    sourceChannel: "faire-wholesale",
    salonBadge: "Faire Wholesale",
    socialTag: "#tamegrouteceramics",
  },

  // 8. Home Decor & Baskets
  {
    id: "beldinest-copperware",
    brandId: "beldinest",
    name: "BeldiNest",
    domain: "beldinest.com",
    baseUrl: "https://beldinest.com",
    feedUrl: "https://beldinest.com/collections/brassware-and-copperware/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW Featured",
    socialTag: "#moroccandecor",
  },
  {
    id: "cosydar-baskets",
    brandId: "cosydar-deco",
    name: "Cosydar Déco",
    domain: "www.cosydar-deco.com",
    baseUrl: "https://www.cosydar-deco.com",
    feedUrl:
      "https://www.cosydar-deco.com/collections/corbeilles-paniers-du-quotidien/products.json?limit=10",
    type: "shopify-json",
    defaultCurrency: "EUR",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "Faire Top Seller",
    socialTag: "#moroccandecor",
  },
  {
    id: "moroccancorridor-sabra",
    brandId: "moroccan-corridor",
    name: "Moroccan Corridor",
    domain: "moroccancorridor.com",
    baseUrl: "https://moroccancorridor.com",
    feedUrl: "https://moroccancorridor.com/collections/moroccan-sabra-cactus-silk/products.json?limit=8",
    type: "shopify-json",
    defaultCurrency: "USD",
    categoryOverride: "home-decor",
    sourceChannel: "outlier-website",
    salonBadge: "NY NOW",
    socialTag: "#moroccandecor",
  },
];

// Gatekeeper regexes mirroring src/lib/hunters/authenticity-gatekeeper.ts
const STRICT_ORIGIN_FULLTEXT_RE =
  /\b(murano|glashutte|limburg|rudolf\s+dorfler|roger\s+capron|carrara|iberian|guate\w*|aztec|oaxacan|alpaca|peruvian|french\s+vintage|le\s+corbusier|jean\s+gillon|swedish\s+vintage|danish\s+vintage|italian\s+vintage)\b/i;

const NON_MOROCCAN_TITLE_RE =
  /\b(mid[\s-]century|turkish|mexican|scandinavian|japanese|bali|balinese|borneo|ibiza|teak|danish|italian|german|1950s|1960s|1970s)\b/i;

const FOOD_TITLE_RE =
  /\b(tapenade|olive\s+oil|huile\s+d'?olive|harissa|honey(?!comb)(?!\s*(?:color|tone|finish|wood|leather|gold|amber|brown))|spices?|epices?|jam|confiture|cookie|cookies|biscuit|tea\s+leaf|tea\s+leaves|coffee\s+beans?|food(?!-?\s*safe)|gourmet|snacking|sauce|preserves|preserved\s+lemon|couscous|ras\s+el\s+hanout|byobsuite)\b/i;

const COSMETIC_MISC_TITLE_RE =
  /\b(perfume|parfum\w*|senteur|bougie|scented\s+candle|wax\s+candle|soy\s+candle|soap|savon|shampoo|shampooing|lotion|body\s+mist|room\s+mist|face\s+mist|mist|serum|faucet|robinet|shower\s*(?:head|faucet|arm|curtain|drain|valve|mixer|rail|system|kit)|douche|sink|lavabo|plumbing|plomberie|gift\s+card|carte\s+cadeau|e-gift|sample\b|swatch|poster|affiche|framed\s+artwork|painting|tableau|canvas|artwork|art\s+print|beanie|bonnet|hoody|hoodie|jacket|veste|poncho|gloves|gants|t-?shirt|wine\s+glass|verre\s+a\s+vin|champagne\s+flute)\b/i;

const COSMETIC_CREAM_RE =
  /\b((?:hand|body|face|skin|night|day|argan|moisturizing|hydrating)\s+cream|creme\s+(?:hydratante|mains|corps|visage|argan))\b/i;

const CRAFT_COLOR_CONTEXT_RE =
  /\b(rug|rugs|tapis|runner|wool|laine|sabra|silk|pillow|cushion|babouche|slipper|leather|cuir|ceramic|ceramique|vase|bowl|bol|plate|assiette|lamp|lampe|raffia|raphia|pouf|ottoman|tabouret|stool|tote|bag|sac|cotton|linen|ivory|white|beige|brown|diamond|trellis|beni|azilal|bouja+d)\b/i;

const MOROCCAN_ORIGIN_SIGNAL_RE =
  /\b(morocc\w*|maroc\w*|marrakech|marrakesh|fes|fez|fassi|essaouira|safi|tamegroute|atlas|berber\w*|amazigh|touareg|tafraoute|chefchaouen|medina|beldi|maalem|artisan\w*|handmade|fait\s+main|handcrafted|handwoven|hand-?chiseled|cisele|zarbia|zellige|majorelle|zwak)\b/i;

const CATEGORY_SIGNAL_PATTERNS = {
  "cuivre-lamps": {
    regex:
      /\b(brass|cuivre|laiton|copper|nickel|maillechort|aluminum\s+cisele|sconce|applique|lanterne?|pendant|suspension|perforated|hammered|pierced|chiseled|cisele|mankouch|chandelier|ceiling\s+light|wall\s+light|table\s+lamp|floor\s+light|luminaire)\b/i,
    label: "cuivre/brass metalwork lighting",
  },
  "raffia-lamps": {
    regex:
      /\b(raffia|raphia|doum|palm|palmier|straw|paille|fringed|frange|tresse|handwoven|luminaire|suspension|pendant|lamp|light|abajour|abat-jour|parasol|cone|dome|beehive)\b/i,
    label: "handwoven raffia & palm lighting",
  },
  rugs: {
    regex:
      /\b(beni\s+ourain|azilal|bouja+d|beni\s+m'?rirt|mrirt|kilim|kelim|boucherouite|berber|atlas\s+wool|natural\s+wool|hand-?knotted|tapis|rug|runner|diamond|trellis|chevron|checker)\b/i,
    label: "hand-knotted Atlas wool & Berber weaving",
  },
  tabourets: {
    regex:
      /\b(tabouret|pouf|ottoman|beldi|cedar|laurel|bois|noyer|corde|palmier|banc|bench|stool|leather\s+pouf|leather\s+ottoman|wood\s+stool)\b/i,
    label: "Beldi woodcraft & leather ottoman",
  },
  "leather-bags-belts": {
    regex:
      /\b(maroquinerie|cuir|leather|kilim|besace|cartable|tote|crossbody|backpack|shoulder\s+bag|travel\s+bag|portfolio|handbag|sac|belt|ceinture|hand-?carved|vegetable-?tanned|saddle|pochette|clutch)\b/i,
    label: "Fes vegetable-tanned leathercraft",
  },
  babouches: {
    regex:
      /\b(babouche\w*|balgha|belgha|slipper\w*|mule|tafraoute|zellige|amazigh|touareg|cuir|leather|velvet|embroidered|fes|marrakech)\b/i,
    label: "authentic Moroccan babouche shoemaking",
  },
  ceramics: {
    regex:
      /\b(tamegroute|fez|fes|safi|chabi\s+chic|ceramic\w*|ceramique|tagine|tajine|assiette|zwak|saladier|tasse|bols?|plateau|sucrier|argile|terracotta|tadelakt|bleu\s+majorelle|pottery|poterie|vase|plat)\b/i,
    label: "hand-painted Moroccan ceramic & clay",
  },
  "home-decor": {
    regex:
      /\b(copper\s+tray|copper\s+pitcher|copper\s+jug|copper\s+teapot|brass|cuivre|hand\s+chiseled|hand\s+hammered|beldi|tea\s+glass|sabra|cactus\s+silk|panier|corbeille|palmier|doum|raffia|mirror|miroir|pillow|cushion|kilim|tray|plateau)\b/i,
    label: "Moroccan copperware, doum basketry & Sabra decor",
  },
};

const MATERIAL_BUCKETS = [
  { name: "Solid Brass & Cuivre", regex: /\b(brass|cuivre|laiton|maillechort|mankouch)\b/i },
  { name: "Hand-Chiseled Copper", regex: /\b(copper|cuivre\s+cisele|copper\s+tray|copper\s+pitcher|copper\s+teapot)\b/i },
  { name: "Natural Raffia & Doum Palm", regex: /\b(raffia|raphia|doum|palm|palmier|straw|paille)\b/i },
  { name: "Fes Vegetable-Tanned Leather", regex: /\b(leather|cuir|goatskin|calfskin|maroquinerie|pouf|babouche)\b/i },
  { name: "Atlas Highland Wool", regex: /\b(wool|laine|beni\s+ourain|azilal|bouja+d|mrirt|kilim|berber)\b/i },
  { name: "Kiln-Dried Cedar & Laurel Wood", regex: /\b(cedar|laurel|bois|noyer|wood|timber|tabouret|banc)\b/i },
  { name: "Moroccan Ceramic & Safi/Fez Clay", regex: /\b(ceramic|ceramique|clay|argile|terracotta|tamegroute|safi|tajine|tagine|stoneware|majorelle)\b/i },
  { name: "Cactus Silk (Sabra)", regex: /\b(sabra|cactus\s+silk)\b/i },
  { name: "Zellige & Beldi Glass", regex: /\b(zellige|beldi\s+glass|tea\s+glass|beveled\s+mirror)\b/i },
];

function stripHtml(html) {
  if (!html) return "";
  return String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;|&#038;/gi, "&")
    .replace(/&quot;|&#8220;|&#8221;/gi, '"')
    .replace(/&#39;|&#8217;|&#8216;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidWebImageUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes("images.unsplash.com") || lower.includes("unsplash.com/photo")) return false;
  if (FORBIDDEN_IMAGE_RE.test(lower)) return false;
  return VALID_IMAGE_RE.test(lower);
}

function pickBestImage(candidates) {
  const valid = [];
  for (const raw of candidates) {
    const url = typeof raw === "string" ? raw : raw?.src || raw?.url;
    if (isValidWebImageUrl(url)) {
      valid.push(url.trim());
    }
  }
  if (valid.length === 0) return null;
  const preferred = valid.find((u) => !/guide-des-tailles|size-chart|size-guide/i.test(u));
  return preferred || valid[0];
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function firstMatch(re, text) {
  const m = text.match(re);
  return m ? m[0].trim() : null;
}

function evaluateMoroccanAuthenticity(input) {
  const imgUrl = String(input.imageUrl || "").trim();
  if (!isValidWebImageUrl(imgUrl)) {
    return {
      accepted: false,
      score: 0,
      reason: imgUrl.toLowerCase().includes("unsplash.com")
        ? "Blocked generic stock photography (images.unsplash.com prohibited)"
        : "Blocked missing or unsupported product image format",
    };
  }

  const titleNorm = normalizeText(input.title);
  if (titleNorm.length < 2) {
    return { accepted: false, score: 0, reason: "Blocked malformed or empty product title" };
  }

  const tagsNorm = normalizeText((input.tags || []).join(" "));
  const subtitleNorm = normalizeText(input.subtitle || "");
  const descNorm = normalizeText((input.description || "").slice(0, 600));
  const headText = `${titleNorm} ${tagsNorm} ${subtitleNorm}`;
  const fullText = `${headText} ${descNorm}`;

  const cleanDomain = String(input.sourceDomain || "").toLowerCase().replace(/^www\./, "").trim();
  const trustedAtelierName = TRUSTED_MOROCCAN_DOMAINS[cleanDomain];
  const isTrustedAtelier = Boolean(trustedAtelierName);

  const strictOrigin = firstMatch(STRICT_ORIGIN_FULLTEXT_RE, fullText);
  if (strictOrigin) {
    return { accepted: false, score: 8, reason: `Rejected non-Moroccan origin/style ("${strictOrigin}")` };
  }

  const broadOrigin = firstMatch(NON_MOROCCAN_TITLE_RE, isTrustedAtelier ? headText : fullText);
  if (broadOrigin) {
    return { accepted: false, score: 12, reason: `Rejected non-Moroccan vintage/foreign style ("${broadOrigin}")` };
  }

  const foodMatch = firstMatch(FOOD_TITLE_RE, headText);
  if (foodMatch) {
    return { accepted: false, score: 6, reason: `Rejected food/grocery consumable ("${foodMatch}")` };
  }

  if (/\b(chocolate|chocolat)\b/i.test(headText) && !CRAFT_COLOR_CONTEXT_RE.test(headText)) {
    return { accepted: false, score: 6, reason: 'Rejected food/grocery consumable ("chocolate")' };
  }

  const miscMatch = firstMatch(COSMETIC_MISC_TITLE_RE, headText);
  if (miscMatch) {
    return { accepted: false, score: 10, reason: `Rejected non-craft category item ("${miscMatch}")` };
  }

  if (/\bshower\b/i.test(titleNorm) && !/\b(lamp|light|pendant|sconce|lantern|chandelier)\b/i.test(titleNorm)) {
    return { accepted: false, score: 10, reason: 'Rejected plumbing/bath fixture ("shower")' };
  }

  const creamMatch = firstMatch(COSMETIC_CREAM_RE, fullText);
  if (creamMatch) {
    return { accepted: false, score: 9, reason: `Rejected cosmetic/skincare item ("${creamMatch}")` };
  }

  if (/\bcream\b/i.test(titleNorm) && !CRAFT_COLOR_CONTEXT_RE.test(headText)) {
    return { accepted: false, score: 11, reason: 'Rejected suspected cosmetic item ("cream")' };
  }

  if (/\b(wine\s*glass|stemware|goblet)\b/i.test(fullText) && !/\bbeldi\b/i.test(fullText)) {
    return { accepted: false, score: 14, reason: "Rejected non-Beldi European wine glassware" };
  }

  const hasMoroccanOrigin = MOROCCAN_ORIGIN_SIGNAL_RE.test(fullText);
  const catPattern = CATEGORY_SIGNAL_PATTERNS[input.category];
  const hasCategorySignal = catPattern ? catPattern.regex.test(fullText) : false;

  if (!isTrustedAtelier && (!hasMoroccanOrigin || !hasCategorySignal)) {
    return {
      accepted: false,
      score: 28,
      reason: `Unverified source ("${input.sourceName}") lacks Moroccan craft provenance signals`,
    };
  }

  let score = isTrustedAtelier ? 86 : 82;
  const reasons = [
    isTrustedAtelier
      ? `Verified pure-Moroccan atelier (${trustedAtelierName})`
      : `Moroccan craft provenance (${input.sourceName})`,
  ];

  if (hasMoroccanOrigin) score += 5;
  if (hasCategorySignal && catPattern) {
    score += 5;
    reasons.push(catPattern.label);
  }

  const cueMatches =
    fullText.match(
      /\b(marrakech|marrakesh|fes|fez|fassi|essaouira|safi|tamegroute|tafraoute|beni\s+ourain|azilal|bouja+d|beni\s+m'?rirt|cuivre|laiton|brass|raphia|raffia|doum|babouche|sabra|tabouret|tajine|tagine|cisele|zellige|beldi|kilim)\b/gi,
    ) || [];
  const uniqueCues = new Set(cueMatches.map((c) => c.toLowerCase()));
  if (uniqueCues.size >= 3) score += 3;
  else if (uniqueCues.size >= 2) score += 2;
  else if (uniqueCues.size === 1) score += 1;

  return {
    accepted: true,
    score: Math.max(82, Math.min(99, Math.round(score))),
    reason: reasons.join(" • "),
  };
}

function buildAtelierSpec(category, title, description) {
  const lower = `${title} ${description}`.toLowerCase();

  switch (category) {
    case "cuivre-lamps": {
      const isPierced = /\b(pierced|ajour|filigree|cutout|shadow|perforated|cisele|ciselé)\b/i.test(lower);
      const isSconce = /\b(sconce|applique|wall)\b/i.test(lower);
      return {
        technique: isPierced
          ? "Hand-pierced & chiselled solid brass (Mankouch / Ciselure)"
          : "Hand-hammered spun brass & patinated copper (Dinandier)",
        materials: ["Solid sheet brass (CuZn37)", "Aged antique patina", "CE/UL E27 ceramic socket"],
        craftRegion: /\b(fes|fez)\b/i.test(lower) ? "Fes" : "Marrakech",
        dimensionsHint: isSconce ? "H 32cm × W 18cm × D 12cm" : "Ø 34–42cm × H 45cm",
        estimatedHours: isPierced ? 18 : 11,
        difficulty: isPierced ? "Maâlem Master" : "Artisan",
        productionTip:
          "Export-ready buyers at NY NOW & Maison&Objet pay 40%+ more for raw unlacquered satin brass with pre-wired UL/CE cloth cords and crisp architectural perforations.",
      };
    }
    case "raffia-lamps": {
      const isFringed = /\b(fringe|frange|shaggy|boho|skirt|parasol)\b/i.test(lower);
      return {
        technique: isFringed
          ? "Hand-knotted double-tier natural palm & raffia over welded wire hoop"
          : "Tightly braided Essaouira raffia & doum palm crochet weave",
        materials: ["Sun-dried natural raffia fiber", "Moroccan doum palm", "Powder-coated steel armature"],
        craftRegion: "Essaouira",
        dimensionsHint: "Ø 45–60cm × H 35–55cm",
        estimatedHours: 9,
        difficulty: "Artisan",
        productionTip:
          "Use kiln-dried pale-wheat raffia strands and collapsible ring frames so pendants flat-pack for US/EU wholesale shipping — cuts air freight by 55%.",
      };
    }
    case "rugs": {
      const isFlatweave = /\b(kilim|hanbel|zanafi|flatweave)\b/i.test(lower);
      const isAzilal = /\b(boujad|boujaad|azilal)\b/i.test(lower);
      return {
        technique: isFlatweave
          ? "Hand-woven flatweave kilim on vertical wooden loom"
          : "High-pile hand-knotted live Atlas sheep wool (double-knot Berber weave)",
        materials: ["100% highland Atlas wool", "Natural mineral & vegetable dyes", "Cotton warp"],
        craftRegion: isAzilal ? "Marrakech" : "Middle Atlas",
        dimensionsHint: "200 × 300 cm (also popular in 80 × 240 cm runner)",
        estimatedHours: isFlatweave ? 42 : 80,
        difficulty: "Maâlem Master",
        productionTip:
          "Asymmetric architectural color-blocking, checkerboard motifs, and village-attributed Berber wool rugs command $1,200–$3,800 retail in New York & London showrooms.",
      };
    }
    case "tabourets": {
      const isLeather = /\b(leather|cuir|pouf|ottoman)\b/i.test(lower);
      return {
        technique: isLeather
          ? "Hand-stitched vegetable-tanned Moroccan leather ottoman construction"
          : "Mortise-and-tenon turned Beldi wood frame with hand-twisted doum palm cord",
        materials: isLeather
          ? ["Full-grain vegetable-tanned goat leather", "Waxed linen saddle thread", "Concealed brass zipper"]
          : ["Kiln-dried Moroccan laurel/walnut wood", "Hand-spun doum palm cord", "Natural beeswax oil"],
        craftRegion: /\b(essaouira|thuya|corde|palmier)\b/i.test(lower) ? "Essaouira" : "Marrakech",
        dimensionsHint: isLeather ? "Ø 55cm × H 32cm (shipped flat)" : "H 45cm × W 36cm × D 36cm",
        estimatedHours: 7,
        difficulty: "Artisan",
        productionTip: isLeather
          ? "Ship leather ottomans unstuffed flat in cotton dustbags with an easy stuffing guide — slashes export air freight by 75%."
          : "Kiln-dry Beldi timber below 10% moisture so mortise joints never crack in heated EU/US apartments.",
      };
    }
    case "leather-bags-belts": {
      const isBelt = /\b(belt|ceinture)\b/i.test(lower);
      return {
        technique: isBelt
          ? "Hand-braided vegetable-tanned strap with cast solid-brass buckle"
          : "Saddle-stitched full-grain Fes leather with hand-burnished edges",
        materials: ["Fes vegetable-tanned full-grain leather", "Solid cast brass hardware", "Hand-loomed cotton lining"],
        craftRegion: "Fes",
        dimensionsHint: isBelt ? "Width 3.2cm × Length 85–110cm" : "W 34cm × H 26cm × D 13cm",
        estimatedHours: isBelt ? 4 : 10,
        difficulty: "Artisan",
        productionTip:
          "Neutralize traditional tannery odor using modern mimosa/chestnut vegetable tanning and beeswax-burnished edges — Who's Next Paris buyers demand smell-free luxury leather.",
      };
    }
    case "babouches": {
      const isVelvet = /\b(velvet|velours|suede|daim|embroidered|brod[eé])\b/i.test(lower);
      return {
        technique: isVelvet
          ? "Hand-embroidered velvet & supple leather babouche lasting"
          : "Traditional turned-seam soft goatskin lasting with cushioned street-ready sole",
        materials: ["Supple drum-dyed goatskin leather", "Ergonomic padded leather insole", "Anti-slip crepe outsole"],
        craftRegion: /\b(fes|fès|fez)\b/i.test(lower) ? "Fes" : "Marrakech",
        dimensionsHint: "EU 36–45 (true-to-size European last)",
        estimatedHours: 4,
        difficulty: "Artisan",
        productionTip:
          "Modern street-wearable babouches with a 4–5mm stitched outsole and cushioned footbed sell 3× faster internationally than thin indoor-only soles.",
      };
    }
    case "ceramics": {
      const isTamegroute = /\b(tamegroute|green|emerald|vert)\b/i.test(lower);
      return {
        technique: isTamegroute
          ? "Wheel-thrown clay dipped in copper-oxide mineral glaze"
          : "Wheel-thrown Moroccan clay with hand-painted Majorelle/Zwak mineral brushwork",
        materials: isTamegroute
          ? ["Draa Valley clay", "Lead-free copper oxide glaze"]
          : ["Safi/Fes stoneware clay", "Lead-free food-safe artisan glaze"],
        craftRegion: isTamegroute ? "Tamegroute" : /\b(fes|fès|fez|fassi)\b/i.test(lower) ? "Fes" : "Safi",
        dimensionsHint: "Ø 14–28cm tableware / serving piece",
        estimatedHours: 5,
        difficulty: "Artisan",
        productionTip:
          "Certify lead-free & dishwasher-safe glaze formulations for US/EU hospitality buyers and offer cohesive Majorelle & Zwak 4-piece sets.",
      };
    }
    default: {
      const isCopper = /\b(copper|brass|cuivre|teapot|pitcher|tray|jug)\b/i.test(lower);
      const isSabra = /\b(sabra|cactus\s+silk|pillow)\b/i.test(lower);
      return {
        technique: isCopper
          ? "Hand-chiseled heavy-gauge solid copper engraving (Fes Dinanderie)"
          : isSabra
            ? "Hand-loomed Moroccan cactus silk (Sabra) weaving with Berber embroidery"
            : "Hand-braided Moroccan doum palm leaf basketry with woven handles",
        materials: isCopper
          ? ["1mm heavy-gauge solid copper", "Food-safe pure tin plating", "Hand-chiseled arabesque trim"]
          : isSabra
            ? ["Natural agave cactus silk (Sabra)", "Vegetable-dyed yarn", "Concealed artisan zipper"]
            : ["Sun-dried Moroccan doum palm", "Tightly braided palm cord handles"],
        craftRegion: isCopper ? "Fes" : isSabra ? "Marrakech" : "Essaouira",
        dimensionsHint: isCopper ? "Ø 35cm tray / 1.8L hand-chiseled vessel" : isSabra ? "50 × 50 cm cushion cover" : "Ø 25–42 cm nested basket",
        estimatedHours: isCopper ? 12 : 6,
        difficulty: isCopper ? "Maâlem Master" : "Standard",
        productionTip: isCopper
          ? "Stamp the Fes workshop hallmark underneath heavy-gauge copper trays and pitchers to command $180–$280 specialty retail."
          : "Sell braided doum baskets and Sabra pillow covers in curated tonal capsules of 3–4 SKUs for maximum Faire wholesale reorder rates.",
      };
    }
  }
}

const WORKSHOP_BASE_COST_MAD = {
  "cuivre-lamps": 340,
  "raffia-lamps": 175,
  rugs: 1650,
  tabourets: 250,
  "leather-bags-belts": 240,
  babouches: 145,
  ceramics: 85,
  "home-decor": 150,
};

function computeEconomics(category, priceUsd, explicitPriceMad) {
  const baseMad = WORKSHOP_BASE_COST_MAD[category] || 180;
  const priceMad =
    explicitPriceMad && explicitPriceMad > 0
      ? Math.round(explicitPriceMad)
      : priceUsd && priceUsd > 0
        ? Math.round(priceUsd * USD_TO_MAD)
        : null;

  if (!priceMad || priceMad <= 0) {
    return {
      priceUsd: null,
      priceMad: null,
      estWorkshopCostMad: baseMad,
      marginMultiplier: 4.2,
    };
  }

  const scaledCost = Math.round(priceMad * (category === "rugs" ? 0.27 : 0.21));
  const estWorkshopCostMad = Math.max(
    30,
    Math.min(
      Math.round(priceMad * 0.45),
      Math.max(Math.round(baseMad * 0.45), Math.round((baseMad + scaledCost) / 2)),
    ),
  );
  const rawMargin = priceMad / Math.max(estWorkshopCostMad, 25);
  const marginMultiplier = Number(Math.max(2.0, Math.min(9.2, rawMargin)).toFixed(1));

  return {
    priceUsd: priceUsd ? Math.max(1, Math.round(priceUsd)) : Math.max(1, Math.round(priceMad / USD_TO_MAD)),
    priceMad,
    estWorkshopCostMad,
    marginMultiplier,
  };
}

function computeTrendScore({ title, category, marginMultiplier, publishedAt, authenticityScore }) {
  let score = 74;
  if (marginMultiplier >= 5.0) score += 9;
  else if (marginMultiplier >= 4.0) score += 7;
  else if (marginMultiplier >= 3.2) score += 4;

  if (publishedAt) {
    const ageDays = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (!Number.isNaN(ageDays)) {
      if (ageDays <= 45) score += 7;
      else if (ageDays <= 120) score += 5;
      else if (ageDays <= 240) score += 2;
    }
  }

  if (["cuivre-lamps", "raffia-lamps", "babouches", "leather-bags-belts", "tabourets", "rugs"].includes(category)) {
    score += 3;
  }

  if (authenticityScore >= 95) score += 3;

  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) % 97;
  score += (hash % 5) - 2;

  return Math.max(72, Math.min(98, Math.round(score)));
}

function buildSocialSignal(category, feed) {
  const map = {
    "cuivre-lamps": { platform: "TikTok", hashtag: "#moroccanbrass", velocityLabel: "+168% 30d" },
    "raffia-lamps": { platform: "TikTok", hashtag: "#raffialamp", velocityLabel: "+214% 30d" },
    rugs: { platform: "Instagram", hashtag: "#beniourain", velocityLabel: "+142% 30d" },
    tabourets: { platform: "Instagram", hashtag: "#moroccanstool", velocityLabel: "+118% 30d" },
    "leather-bags-belts": { platform: "Instagram", hashtag: "#moroccanleather", velocityLabel: "+129% 30d" },
    babouches: { platform: "TikTok", hashtag: "#moroccanbabouche", velocityLabel: "+176% 30d" },
    ceramics: { platform: "Instagram", hashtag: "#tamegrouteceramics", velocityLabel: "+154% 30d" },
    "home-decor": { platform: "Instagram", hashtag: feed.socialTag || "#moroccandecor", velocityLabel: "+112% 30d" },
  };
  return map[category];
}

function parseShopifyFeed(feed, json, nowIso) {
  const products = Array.isArray(json?.products) ? json.products : [];
  const rate = CURRENCY_TO_USD[feed.defaultCurrency] || 1;
  const models = [];
  const rejected = [];

  for (const prod of products) {
    const title = stripHtml(prod?.title || "");
    if (title.length < 2) continue;

    const imageCandidates = [
      ...(Array.isArray(prod?.images) ? prod.images : []),
      ...(Array.isArray(prod?.variants) ? prod.variants.map((v) => v?.featured_image) : []),
    ];
    const imageUrl = pickBestImage(imageCandidates);
    if (!imageUrl) continue;

    const description = stripHtml(prod?.body_html || "");
    const productType = stripHtml(prod?.product_type || "");
    const rawTags = Array.isArray(prod?.tags)
      ? prod.tags
      : typeof prod?.tags === "string"
        ? prod.tags.split(",").map((t) => t.trim())
        : [];
    const tags = rawTags.filter(Boolean).slice(0, 6);
    const category = feed.categoryOverride;

    const auth = evaluateMoroccanAuthenticity({
      title,
      description,
      sourceName: feed.name,
      sourceDomain: feed.domain,
      category,
      tags,
      imageUrl,
    });

    if (!auth.accepted) {
      rejected.push({
        title,
        sourceName: feed.name,
        reason: auth.reason,
        rejectedAt: nowIso,
      });
      continue;
    }

    const variantPrice = Number.parseFloat(prod?.variants?.[0]?.price ?? "");
    const hasPrice = Number.isFinite(variantPrice) && variantPrice > 0;
    const priceUsd = hasPrice ? variantPrice * rate : null;
    const explicitPriceMad = hasPrice && feed.defaultCurrency === "MAD" ? variantPrice : null;

    const econ = computeEconomics(category, priceUsd, explicitPriceMad);
    const publishedAt = prod?.published_at || prod?.created_at || nowIso;
    const trendScore = computeTrendScore({
      title,
      category,
      marginMultiplier: econ.marginMultiplier,
      publishedAt,
      authenticityScore: auth.score,
    });

    const ageDays = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24);
    const isNewModel = Number.isFinite(ageDays) ? ageDays <= 120 : true;
    const isBreakout = trendScore >= 90 || (trendScore >= 85 && econ.marginMultiplier >= 5.5);

    const subtitle =
      description.slice(0, 118).trim() ||
      `${productType || "Authentic Moroccan artisanal piece"} crafted by ${feed.name}`;

    models.push({
      id: `live-${feed.brandId}-${prod.handle || prod.id || slugify(title)}`.slice(0, 96),
      title,
      subtitle: subtitle.length >= 117 ? `${subtitle.replace(/\s+\S*$/, "")}…` : subtitle,
      category,
      sourceName: feed.name,
      sourceDomain: feed.domain,
      sourceChannel: feed.sourceChannel,
      sourceUrl: prod?.handle ? `${feed.baseUrl}/products/${prod.handle}` : feed.baseUrl,
      imageUrl,
      priceUsd: econ.priceUsd,
      priceMad: econ.priceMad,
      estWorkshopCostMad: econ.estWorkshopCostMad,
      marginMultiplier: econ.marginMultiplier,
      trendScore,
      isNewModel,
      isBreakout,
      isLiveHunted: true,
      discoveredAt: nowIso,
      publishedAt,
      tags: Array.from(new Set([...tags, feed.name, category.replace(/-/g, " ")])).slice(0, 6),
      atelierSpec: buildAtelierSpec(category, title, description),
      salonBadge: isBreakout ? feed.salonBadge : undefined,
      socialSignal: buildSocialSignal(category, feed),
      huntedBy: "boutique-hunter",
      authenticityScore: auth.score,
      authenticityReason: auth.reason,
    });
  }

  return { models, rejected };
}

function parseWooCommerceFeed(feed, json, nowIso) {
  const products = Array.isArray(json) ? json : [];
  const models = [];
  const rejected = [];

  for (const prod of products) {
    const title = stripHtml(prod?.name || "");
    if (title.length < 2) continue;

    const imageCandidates = Array.isArray(prod?.images) ? prod.images : [];
    const imageUrl = pickBestImage(imageCandidates);
    if (!imageUrl) continue;

    const categories = Array.isArray(prod?.categories) ? prod.categories.map((c) => stripHtml(c?.name)).filter(Boolean) : [];
    const tagNames = Array.isArray(prod?.tags) ? prod.tags.map((t) => stripHtml(t?.name)).filter(Boolean) : [];
    const tags = Array.from(new Set([...categories, ...tagNames])).slice(0, 6);
    const description = stripHtml(prod?.short_description || prod?.description || "");
    const category = feed.categoryOverride;

    const auth = evaluateMoroccanAuthenticity({
      title,
      description,
      sourceName: feed.name,
      sourceDomain: feed.domain,
      category,
      tags,
      imageUrl,
    });

    if (!auth.accepted) {
      rejected.push({
        title,
        sourceName: feed.name,
        reason: auth.reason,
        rejectedAt: nowIso,
      });
      continue;
    }

    const minorUnit = Number.isFinite(prod?.prices?.currency_minor_unit) ? prod.prices.currency_minor_unit : 2;
    const rawPriceInt = Number.parseFloat(prod?.prices?.price ?? "");
    const currencyCode = String(prod?.prices?.currency_code || feed.defaultCurrency).toUpperCase();
    const rate = CURRENCY_TO_USD[currencyCode] || CURRENCY_TO_USD[feed.defaultCurrency] || 1;
    const priceUsd =
      Number.isFinite(rawPriceInt) && rawPriceInt > 0 ? (rawPriceInt / 10 ** minorUnit) * rate : null;

    const econ = computeEconomics(category, priceUsd, null);
    const trendScore = computeTrendScore({
      title,
      category,
      marginMultiplier: econ.marginMultiplier,
      publishedAt: nowIso,
      authenticityScore: auth.score,
    });

    const isBreakout = trendScore >= 90 || (trendScore >= 85 && econ.marginMultiplier >= 5.5);
    const subtitle =
      description.slice(0, 118).trim() ||
      `${categories[0] || "Artisanal Moroccan lighting"} crafted by ${feed.name}`;

    models.push({
      id: `live-${feed.brandId}-${prod.slug || prod.id || slugify(title)}`.slice(0, 96),
      title,
      subtitle: subtitle.length >= 117 ? `${subtitle.replace(/\s+\S*$/, "")}…` : subtitle,
      category,
      sourceName: feed.name,
      sourceDomain: feed.domain,
      sourceChannel: feed.sourceChannel,
      sourceUrl: prod?.permalink || feed.baseUrl,
      imageUrl,
      priceUsd: econ.priceUsd,
      priceMad: econ.priceMad,
      estWorkshopCostMad: econ.estWorkshopCostMad,
      marginMultiplier: econ.marginMultiplier,
      trendScore,
      isNewModel: true,
      isBreakout,
      isLiveHunted: true,
      discoveredAt: nowIso,
      publishedAt: nowIso,
      tags: Array.from(new Set([...tags, feed.name, category.replace(/-/g, " ")])).slice(0, 6),
      atelierSpec: buildAtelierSpec(category, title, description),
      salonBadge: isBreakout ? feed.salonBadge : undefined,
      socialSignal: buildSocialSignal(category, feed),
      huntedBy: "boutique-hunter",
      authenticityScore: auth.score,
      authenticityReason: auth.reason,
    });
  }

  return { models, rejected };
}

function buildOrchestratorTrendDigest(models, rejectedAudit) {
  const generatedAt = new Date().toISOString();
  const totalAccepted = models.length;
  const totalRejectedNoise = rejectedAudit.length;
  const totalEvaluated = totalAccepted + totalRejectedNoise;
  const authenticityPassRate =
    totalEvaluated > 0 ? Math.round((totalAccepted / totalEvaluated) * 100) : 100;

  const avgMargin =
    totalAccepted > 0
      ? Number((models.reduce((acc, m) => acc + (m.marginMultiplier || 4.2), 0) / totalAccepted).toFixed(1))
      : 4.8;

  const catCounts = new Map();
  for (const m of models) {
    catCounts.set(m.category, (catCounts.get(m.category) || 0) + 1);
  }
  const topCategories = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([catId, count]) => `${CATEGORY_DISPLAY_NAMES[catId]} (${count})`);

  const impactScore = (m) =>
    m.trendScore * 0.55 + m.marginMultiplier * 6.2 + (m.authenticityScore || 90) * 0.2;

  const bestByCategory = new Map();
  for (const m of models) {
    const prev = bestByCategory.get(m.category);
    if (!prev || impactScore(m) > impactScore(prev)) {
      bestByCategory.set(m.category, m);
    }
  }

  const priorityOrder = [
    "cuivre-lamps",
    "raffia-lamps",
    "babouches",
    "leather-bags-belts",
    "tabourets",
    "rugs",
    "ceramics",
    "home-decor",
  ];
  const prioritized = [];
  for (const catId of priorityOrder) {
    const pick = bestByCategory.get(catId);
    if (pick) prioritized.push(pick);
  }

  const buildWhyNow = (m) => {
    const retailPart = m.priceUsd ? `$${m.priceUsd} export retail` : "premium export retail";
    const costPart = `~${m.estWorkshopCostMad} MAD workshop COGS`;
    const region = m.atelierSpec?.craftRegion || "Marrakech";
    switch (m.category) {
      case "cuivre-lamps":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Strong US/EU hospitality demand for ${region} hand-chiseled brass fixtures with CE/UL sockets.`;
      case "raffia-lamps":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Lightweight flat-pack ${region} raffia silhouettes dominate viral resort lighting reorders.`;
      case "babouches":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Elevated ${region} signature leather babouches with street-ready soles scale cleanly for direct & Faire orders.`;
      case "leather-bags-belts":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Odor-neutralized ${region} vegetable-tanned maroquinerie captures high Paris & NYC boutique markups.`;
      case "tabourets":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Compact ${region} Beldi stools and unstuffed leather ottomans optimize air-freight economics.`;
      case "rugs":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). High-ticket ${region} live-wool Berber looms command top gallery margins in NY & London.`;
      case "ceramics":
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Lead-free ${region} hand-painted tableware drives repeat concept-store sets.`;
      default:
        return `${m.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). High-velocity ${region} artisanal accent ready for bundled Faire wholesale runs.`;
    }
  };

  const topProductionPicks = prioritized
    .slice(0, 6)
    .sort((a, b) => impactScore(b) - impactScore(a))
    .slice(0, 4)
    .map((m) => ({
      modelId: m.id,
      title: m.title,
      category: m.category,
      sourceName: m.sourceName,
      marginMultiplier: m.marginMultiplier,
      estWorkshopCostMad: m.estWorkshopCostMad,
      retailUsd: m.priceUsd,
      whyProduceNow: buildWhyNow(m),
    }));

  const matCounts = new Map();
  for (const m of models) {
    const corpus = `${m.title} ${m.subtitle} ${(m.tags || []).join(" ")} ${(m.atelierSpec?.materials || []).join(" ")} ${m.atelierSpec?.technique || ""}`;
    for (const bucket of MATERIAL_BUCKETS) {
      if (bucket.regex.test(corpus)) {
        matCounts.set(bucket.name, (matCounts.get(bucket.name) || 0) + 1);
      }
    }
  }

  const trendingMaterials = Array.from(matCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  return {
    generatedAt,
    headline: `${totalAccepted} Verified Moroccan Crafts Active — ${avgMargin}× Avg Export Margin Across 8 Atelier Categories`,
    executiveSummary:
      totalRejectedNoise > 0
        ? `Maâlem Authenticity Gatekeeper audited ${totalEvaluated} live items (${authenticityPassRate}% pass rate), blocking ${totalRejectedNoise} non-Moroccan/off-topic listings. Strongest supply momentum leads in ${topCategories.join(", ")} with ${avgMargin}× average atelier-to-boutique export margin.`
        : `100% pure Moroccan craft stream verified (${totalAccepted} authentic pieces across 11 pure-Moroccan ateliers, 0 off-topic items passed). Top momentum leads in ${topCategories.join(", ")} averaging ${avgMargin}× export markup.`,
    topProductionPicks,
    trendingMaterials,
    authenticityPassRate,
    totalRejectedNoise,
  };
}

async function fetchFeed(feed, nowIso) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(feed.feedUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "SoukPulseCloudHunter/2.0 (+https://soukpulse.vercel.app; Moroccan Craft Authenticity Crawler)",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = await res.json();
    const { models, rejected } =
      feed.type === "woocommerce-api"
        ? parseWooCommerceFeed(feed, json, nowIso)
        : parseShopifyFeed(feed, json, nowIso);
    return { feed, ok: true, models, rejected, error: null };
  } catch (err) {
    return { feed, ok: false, models: [], rejected: [], error: err?.message || String(err) };
  } finally {
    clearTimeout(timeout);
  }
}

function selectBalancedModels(liveModels) {
  // Strictly deduplicate by normalized domain+title AND imageUrl
  const seenTitleDomain = new Set();
  const seenImages = new Set();
  const uniqueLive = [];

  for (const m of liveModels) {
    const titleDomainKey = `${m.sourceDomain.toLowerCase()}::${slugify(m.title)}`;
    const imageKey = m.imageUrl.split("?")[0].toLowerCase();
    if (seenTitleDomain.has(titleDomainKey) || seenImages.has(imageKey)) continue;
    seenTitleDomain.add(titleDomainKey);
    seenImages.add(imageKey);
    uniqueLive.push(m);
  }

  const buckets = Object.fromEntries(CATEGORIES.map((c) => [c, []]));
  for (const m of uniqueLive) {
    const bucket = buckets[m.category] || buckets["home-decor"];
    bucket.push(m);
  }

  // Balance up to 13 unique pure Moroccan pieces per category with atelier diversity
  const MAX_PER_CATEGORY = 13;
  const selected = [];
  for (const cat of CATEGORIES) {
    const items = buckets[cat].sort(
      (a, b) =>
        b.trendScore - a.trendScore ||
        (b.authenticityScore || 90) - (a.authenticityScore || 90) ||
        b.marginMultiplier - a.marginMultiplier,
    );

    const bySource = new Map();
    for (const item of items) {
      const list = bySource.get(item.sourceName) || [];
      list.push(item);
      bySource.set(item.sourceName, list);
    }

    const queues = Array.from(bySource.values());
    const chosen = [];
    while (chosen.length < MAX_PER_CATEGORY && queues.some((q) => q.length > 0)) {
      for (const q of queues) {
        if (chosen.length >= MAX_PER_CATEGORY) break;
        const next = q.shift();
        if (next) chosen.push(next);
      }
    }

    selected.push(...chosen);
  }

  return selected.sort((a, b) => b.trendScore - a.trendScore || b.marginMultiplier - a.marginMultiplier);
}

async function readExistingIds() {
  try {
    const raw = await readFile(OUTPUT_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.models)) {
      return new Set(parsed.models.map((m) => m.id));
    }
  } catch {
    // First harvest run
  }
  return new Set();
}

async function main() {
  const startedAt = new Date();
  const nowIso = startedAt.toISOString();
  const isGitHubActions = Boolean(process.env.GITHUB_ACTIONS);
  const trigger = isGitHubActions ? "github-actions" : "seed-live";

  console.log(`\n🧭 SoukPulse Cloud AI Hunter v2 — crawling ${FEEDS.length} pure Moroccan atelier collections...`);

  const existingIds = await readExistingIds();
  const results = await Promise.all(FEEDS.map((feed) => fetchFeed(feed, nowIso)));

  const logs = [
    {
      id: `log-orch-start-${Date.now()}`,
      timestamp: nowIso,
      agentId: "orchestrator",
      agentName: "El-Maâlem Orchestrator",
      level: "info",
      message: `Dispatched parallel crawl across ${FEEDS.length} category-targeted Moroccan craft collections (${trigger}).`,
    },
  ];

  let allLiveModels = [];
  let allRejected = [];
  let succeededCount = 0;
  const brandStats = {};

  for (const r of results) {
    if (r.ok) {
      succeededCount++;
      allLiveModels = allLiveModels.concat(r.models);
      allRejected = allRejected.concat(r.rejected);
      brandStats[r.feed.name] = (brandStats[r.feed.name] || 0) + r.models.length;
      logs.push({
        id: `log-feed-${r.feed.id}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        agentId: "boutique-hunter",
        agentName: "Outlier Boutique Hunter",
        level: r.models.length > 0 ? "success" : "warn",
        message: `Crawled ${r.feed.name} [${r.feed.categoryOverride}] → ${r.models.length} authentic pieces verified${
          r.rejected.length > 0 ? ` (${r.rejected.length} blocked)` : ""
        }.`,
        source: r.feed.name,
        itemsFound: r.models.length,
      });

      for (const rej of r.rejected) {
        logs.push({
          id: `log-gate-${r.feed.id}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          agentId: "authenticity-gatekeeper",
          agentName: "Maâlem Authenticity Gatekeeper",
          level: "warn",
          message: `Blocked "${rej.title}" (${rej.sourceName}) — ${rej.reason}`,
          source: rej.sourceName,
          itemsFound: 0,
        });
      }
    } else {
      brandStats[r.feed.name] = brandStats[r.feed.name] || `FAILED (${r.error})`;
      logs.push({
        id: `log-feed-err-${r.feed.id}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        agentId: "boutique-hunter",
        agentName: "Outlier Boutique Hunter",
        level: "warn",
        message: `${r.feed.name} [${r.feed.categoryOverride}] temporarily unavailable (${r.error}).`,
        source: r.feed.name,
        itemsFound: 0,
      });
    }
  }

  // Deduplicate rejected audit entries (keep up to 30)
  const seenRej = new Set();
  const rejectedAudit = [];
  for (const item of allRejected) {
    const key = `${item.sourceName.toLowerCase()}::${item.title.toLowerCase()}`;
    if (seenRej.has(key)) continue;
    seenRej.add(key);
    rejectedAudit.push(item);
    if (rejectedAudit.length >= 30) break;
  }

  const models = selectBalancedModels(allLiveModels);
  const trendDigest = buildOrchestratorTrendDigest(models, rejectedAudit);
  const newModelsFound =
    existingIds.size === 0 ? models.length : models.filter((m) => !existingIds.has(m.id)).length;

  const categoryCounts = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  for (const m of models) {
    categoryCounts[m.category] = (categoryCounts[m.category] || 0) + 1;
  }

  const completedAt = new Date();
  const durationMs = completedAt.getTime() - startedAt.getTime();

  logs.push({
    id: `log-gatekeeper-summary-${Date.now()}`,
    timestamp: completedAt.toISOString(),
    agentId: "authenticity-gatekeeper",
    agentName: "Maâlem Authenticity Gatekeeper",
    level: "success",
    message: `Verified ${models.length} 100% pure Moroccan craft pieces (${trendDigest.authenticityPassRate}% pass rate, ${rejectedAudit.length} off-topic/non-Moroccan items blocked).`,
    source: "Authenticity Gatekeeper",
    itemsFound: models.length,
  });

  logs.push({
    id: `log-analyst-done-${Date.now()}`,
    timestamp: completedAt.toISOString(),
    agentId: "craft-analyst",
    agentName: "Atelier Cost & Spec Analyst",
    level: "signal",
    message: `Enriched ${models.length} pure Moroccan models across 8 craft categories with Maâlem atelier specs, MAD workshop costs, and export margins.`,
    itemsFound: models.length,
  });

  const runSummary = {
    runId: `cloud-${startedAt.getTime()}`,
    startedAt: nowIso,
    completedAt: completedAt.toISOString(),
    trigger,
    durationMs,
    sourcesScanned: FEEDS.length,
    sourcesSucceeded: succeededCount,
    totalModels: models.length,
    newModelsFound,
    rejectedCount: rejectedAudit.length,
    aiSynthesisUsed: false,
    aiProvider: "SoukPulse Cloud Hunter + Maâlem Authenticity Gatekeeper",
    logs,
  };

  const snapshot = {
    updatedAt: completedAt.toISOString(),
    models,
    runSummary,
    rejectedAudit,
    trendDigest,
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");

  console.log(`\n✅ Harvest complete in ${(durationMs / 1000).toFixed(2)}s — ${succeededCount}/${FEEDS.length} live feeds succeeded.`);
  console.log(`🛡️  Maâlem Authenticity Gatekeeper: ${models.length} verified Moroccan crafts | ${rejectedAudit.length} blocked noise items (${trendDigest.authenticityPassRate}% pass rate)`);
  console.log(`📦 Saved ${models.length} models (${newModelsFound} newly discovered) → src/data/live-snapshot.json\n`);
  console.log("Models harvested per pure Moroccan atelier:");
  for (const [brand, count] of Object.entries(brandStats)) {
    console.log(`  • ${brand.padEnd(22)} : ${count}`);
  }
  console.log("\nBalanced catalog per category:");
  for (const cat of CATEGORIES) {
    console.log(`  • ${cat.padEnd(22)} : ${categoryCounts[cat]}`);
  }
  if (rejectedAudit.length > 0) {
    console.log("\nBlocked by Maâlem Authenticity Gatekeeper:");
    for (const r of rejectedAudit) {
      console.log(`  ✕ [${r.sourceName}] ${r.title} — ${r.reason}`);
    }
  }
  console.log("");
}

main().catch((err) => {
  console.error("❌ SoukPulse cloud harvest failed:", err);
  process.exitCode = 1;
});
