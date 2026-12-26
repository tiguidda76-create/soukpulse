import type {
  CraftCategoryId,
  CraftModel,
  OrchestratorTrendDigest,
  RejectedItemAudit,
} from "@/types/soukpulse";

export interface AuthenticityEvaluationInput {
  title: string;
  subtitle?: string;
  description?: string;
  sourceName: string;
  sourceDomain: string;
  category: CraftCategoryId;
  tags?: string[];
  imageUrl: string;
}

export interface AuthenticityEvaluationResult {
  accepted: boolean;
  score: number;
  reason: string;
}

export const TRUSTED_MOROCCAN_DOMAINS: Record<string, string> = {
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

const CATEGORY_SIGNAL_PATTERNS: Record<CraftCategoryId, { regex: RegExp; label: string }> = {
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

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeDomain(domain: string): string {
  return domain.toLowerCase().replace(/^www\./, "").trim();
}

function firstMatchLabel(re: RegExp, text: string): string | null {
  const m = text.match(re);
  return m ? m[0].trim() : null;
}

export function evaluateMoroccanAuthenticity(
  input: AuthenticityEvaluationInput,
): AuthenticityEvaluationResult {
  const imgUrl = (input.imageUrl ?? "").trim();
  if (!imgUrl || (!imgUrl.startsWith("http://") && !imgUrl.startsWith("https://"))) {
    return {
      accepted: false,
      score: 0,
      reason: "Blocked missing or invalid product image URL",
    };
  }

  const lowerImg = imgUrl.toLowerCase();
  if (lowerImg.includes("images.unsplash.com") || lowerImg.includes("unsplash.com/photo")) {
    return {
      accepted: false,
      score: 0,
      reason: "Blocked generic stock photography (images.unsplash.com prohibited)",
    };
  }

  const imgPath = lowerImg.split("?")[0].split("#")[0];
  if (imgPath.endsWith(".heic") || imgPath.endsWith(".heif") || imgPath.endsWith(".svg")) {
    return {
      accepted: false,
      score: 0,
      reason: "Blocked unsupported image format (.heic/.svg)",
    };
  }

  const titleNorm = normalizeText(input.title ?? "");
  if (titleNorm.length < 2) {
    return {
      accepted: false,
      score: 0,
      reason: "Blocked malformed or empty product title",
    };
  }

  const tagsNorm = normalizeText((input.tags ?? []).join(" "));
  const subtitleNorm = normalizeText(input.subtitle ?? "");
  const descNorm = normalizeText((input.description ?? "").slice(0, 600));
  const headText = `${titleNorm} ${tagsNorm} ${subtitleNorm}`;
  const fullText = `${headText} ${descNorm}`;

  const cleanDomain = normalizeDomain(input.sourceDomain ?? "");
  const trustedAtelierName = TRUSTED_MOROCCAN_DOMAINS[cleanDomain];
  const isTrustedAtelier = Boolean(trustedAtelierName);

  // 1. Hard reject unmistakable non-Moroccan origins/designers anywhere in full text
  const strictOriginMatch = firstMatchLabel(STRICT_ORIGIN_FULLTEXT_RE, fullText);
  if (strictOriginMatch) {
    return {
      accepted: false,
      score: 8,
      reason: `Rejected non-Moroccan origin/style ("${strictOriginMatch}")`,
    };
  }

  // 2. Hard reject broader non-Moroccan styles in title/tags/subtitle (and fullText if not a trusted Moroccan atelier)
  const broadOriginMatch = firstMatchLabel(
    NON_MOROCCAN_TITLE_RE,
    isTrustedAtelier ? headText : fullText,
  );
  if (broadOriginMatch) {
    return {
      accepted: false,
      score: 12,
      reason: `Rejected non-Moroccan vintage/foreign style ("${broadOriginMatch}")`,
    };
  }

  // 3. Hard reject food / grocery / consumables
  const foodMatch = firstMatchLabel(FOOD_TITLE_RE, headText);
  if (foodMatch) {
    return {
      accepted: false,
      score: 6,
      reason: `Rejected food/grocery consumable ("${foodMatch}")`,
    };
  }

  // Reject edible chocolate while allowing chocolate-brown wool/leather colorways
  if (/\b(chocolate|chocolat)\b/i.test(headText) && !CRAFT_COLOR_CONTEXT_RE.test(headText)) {
    return {
      accepted: false,
      score: 6,
      reason: 'Rejected food/grocery consumable ("chocolate")',
    };
  }

  // Also reject obvious pantry consumables even if only in description when untrusted
  if (
    !isTrustedAtelier &&
    /\b(tapenade|olive\s+oil|harissa|gourmet\s+food|preserves|jam|cookie|chocolate\s+bar)\b/i.test(descNorm)
  ) {
    return {
      accepted: false,
      score: 8,
      reason: "Rejected non-craft culinary/pantry listing",
    };
  }

  // 4. Hard reject cosmetics, scents, scented candles, plumbing, apparel & wall art
  // Note: allow brass "candle sconce" / "candle holder" / "tealight", reject scented wax candles ("bougie", "parfum", "scented candle")
  const miscMatch = firstMatchLabel(COSMETIC_MISC_TITLE_RE, headText);
  if (miscMatch) {
    return {
      accepted: false,
      score: 10,
      reason: `Rejected non-craft category item ("${miscMatch}")`,
    };
  }

  if (/\bshower\b/i.test(titleNorm) && !/\b(lamp|light|pendant|sconce|lantern|chandelier)\b/i.test(titleNorm)) {
    return {
      accepted: false,
      score: 10,
      reason: 'Rejected plumbing/bath fixture ("shower")',
    };
  }

  const cosmeticCreamMatch = firstMatchLabel(COSMETIC_CREAM_RE, fullText);
  if (cosmeticCreamMatch) {
    return {
      accepted: false,
      score: 9,
      reason: `Rejected cosmetic/skincare item ("${cosmeticCreamMatch}")`,
    };
  }

  // Bare "cream" in title without any craft/color noun context
  if (/\bcream\b/i.test(titleNorm) && !CRAFT_COLOR_CONTEXT_RE.test(headText)) {
    return {
      accepted: false,
      score: 11,
      reason: 'Rejected suspected cosmetic item ("cream")',
    };
  }

  // Reject plain European wine glasses while preserving Moroccan beldi tea glasses
  if (/\b(wine\s*glass|stemware|goblet)\b/i.test(fullText) && !/\bbeldi\b/i.test(fullText)) {
    return {
      accepted: false,
      score: 14,
      reason: "Rejected non-Beldi European wine glassware",
    };
  }

  // 5. Positive Verification Scoring (82 - 99)
  const hasMoroccanOriginSignal = MOROCCAN_ORIGIN_SIGNAL_RE.test(fullText);
  const categoryPattern = CATEGORY_SIGNAL_PATTERNS[input.category];
  const hasCategorySignal = categoryPattern ? categoryPattern.regex.test(fullText) : false;

  // Reject items from non-verified domains that lack verifiable Moroccan artisanal signals
  if (!isTrustedAtelier && !hasMoroccanOriginSignal) {
    return {
      accepted: false,
      score: 28,
      reason: `Unverified source ("${input.sourceName}") lacks Moroccan craft provenance signals`,
    };
  }

  if (!isTrustedAtelier && !hasCategorySignal) {
    return {
      accepted: false,
      score: 34,
      reason: "Lacks authentic Moroccan craft material or technique signals",
    };
  }

  let score = isTrustedAtelier ? 86 : 82;
  const reasons: string[] = [];

  if (isTrustedAtelier) {
    reasons.push(`Verified pure-Moroccan atelier (${trustedAtelierName})`);
  } else {
    reasons.push(`Moroccan craft provenance (${input.sourceName})`);
  }

  if (hasMoroccanOriginSignal) {
    score += 5;
  }

  if (hasCategorySignal && categoryPattern) {
    score += 5;
    reasons.push(categoryPattern.label);
  }

  // Bonus for rich explicit artisanal craft cues (materials/cities/methods)
  const craftCueMatches =
    fullText.match(
      /\b(marrakech|marrakesh|fes|fez|fassi|essaouira|safi|tamegroute|tafraoute|beni\s+ourain|azilal|bouja+d|beni\s+m'?rirt|cuivre|laiton|brass|raphia|raffia|doum|babouche|sabra|tabouret|tajine|tagine|cisele|zellige|beldi|kilim)\b/gi,
    ) ?? [];
  const uniqueCues = new Set(craftCueMatches.map((c) => c.toLowerCase()));
  if (uniqueCues.size >= 3) {
    score += 3;
  } else if (uniqueCues.size >= 2) {
    score += 2;
  } else if (uniqueCues.size === 1) {
    score += 1;
  }

  const finalScore = Math.max(82, Math.min(99, Math.round(score)));

  return {
    accepted: true,
    score: finalScore,
    reason: reasons.join(" • "),
  };
}

const MATERIAL_BUCKETS: Array<{ name: string; regex: RegExp }> = [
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

const CATEGORY_PRIORITY: CraftCategoryId[] = [
  "cuivre-lamps",
  "raffia-lamps",
  "babouches",
  "leather-bags-belts",
  "tabourets",
  "rugs",
  "ceramics",
  "home-decor",
];

const CATEGORY_DISPLAY_NAMES: Record<CraftCategoryId, string> = {
  "cuivre-lamps": "Cuivre & Brass Lamps",
  "raffia-lamps": "Raffia Lamps",
  rugs: "Atlas Rugs",
  tabourets: "Tabourets & Poufs",
  "leather-bags-belts": "Fes Leather Goods",
  babouches: "Babouches",
  ceramics: "Moroccan Ceramics",
  "home-decor": "Copperware & Doum Decor",
};

function buildWhyProduceNow(model: CraftModel): string {
  const retailPart = model.priceUsd ? `$${model.priceUsd} export retail` : "premium export retail";
  const costPart = `~${model.estWorkshopCostMad} MAD workshop COGS`;
  const region = model.atelierSpec.craftRegion;

  switch (model.category) {
    case "cuivre-lamps":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Strong US/EU hospitality demand for ${region} hand-chiseled brass fixtures with CE/UL sockets.`;
    case "raffia-lamps":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Lightweight flat-pack ${region} raffia silhouettes dominate viral resort lighting reorders.`;
    case "babouches":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Elevated ${region} signature leather babouches with street-ready soles scale cleanly for direct & Faire orders.`;
    case "leather-bags-belts":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Odor-neutralized ${region} vegetable-tanned maroquinerie captures high Paris & NYC boutique markups.`;
    case "tabourets":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Compact ${region} Beldi stools and unstuffed leather ottomans optimize air-freight economics.`;
    case "rugs":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). High-ticket ${region} live-wool Berber looms command top gallery margins in NY & London.`;
    case "ceramics":
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). Lead-free ${region} hand-painted tableware drives repeat concept-store sets.`;
    default:
      return `${model.marginMultiplier.toFixed(1)}× margin (${costPart} vs ${retailPart}). High-velocity ${region} artisanal accent ready for bundled Faire wholesale runs.`;
  }
}

export function buildOrchestratorTrendDigest(
  models: CraftModel[],
  rejectedAudit: RejectedItemAudit[],
): OrchestratorTrendDigest {
  const generatedAt = new Date().toISOString();
  const totalAccepted = models.length;
  const totalRejectedNoise = rejectedAudit.length;
  const totalEvaluated = totalAccepted + totalRejectedNoise;
  const authenticityPassRate =
    totalEvaluated > 0 ? Math.round((totalAccepted / totalEvaluated) * 100) : 100;

  const avgMargin =
    totalAccepted > 0
      ? Number(
          (
            models.reduce((acc, m) => acc + (Number.isFinite(m.marginMultiplier) ? m.marginMultiplier : 4.2), 0) /
            totalAccepted
          ).toFixed(1),
        )
      : 4.8;

  // Tally category counts
  const catCounts = new Map<CraftCategoryId, number>();
  for (const m of models) {
    catCounts.set(m.category, (catCounts.get(m.category) ?? 0) + 1);
  }
  const topCategories = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([catId, count]) => `${CATEGORY_DISPLAY_NAMES[catId]} (${count})`);

  // Select top 4 highest-impact Moroccan craft pieces across distinct categories
  const impactScore = (m: CraftModel): number =>
    m.trendScore * 0.55 + m.marginMultiplier * 6.2 + (m.authenticityScore ?? 90) * 0.2;

  const bestByCategory = new Map<CraftCategoryId, CraftModel>();
  for (const m of models) {
    const current = bestByCategory.get(m.category);
    if (!current || impactScore(m) > impactScore(current)) {
      bestByCategory.set(m.category, m);
    }
  }

  const prioritizedCandidates: CraftModel[] = [];
  for (const catId of CATEGORY_PRIORITY) {
    const pick = bestByCategory.get(catId);
    if (pick) prioritizedCandidates.push(pick);
  }

  // Keep highest-impact 4 while honoring the core craft priority order
  const topFour = prioritizedCandidates
    .slice(0, 6)
    .sort((a, b) => impactScore(b) - impactScore(a))
    .slice(0, 4);

  const topProductionPicks = topFour.map((m) => ({
    modelId: m.id,
    title: m.title,
    category: m.category,
    sourceName: m.sourceName,
    marginMultiplier: m.marginMultiplier,
    estWorkshopCostMad: m.estWorkshopCostMad,
    retailUsd: m.priceUsd,
    whyProduceNow: buildWhyProduceNow(m),
  }));

  // Tally top 8 real craft materials from models
  const materialCounts = new Map<string, number>();
  for (const m of models) {
    const corpus = `${m.title} ${m.subtitle} ${m.tags.join(" ")} ${m.atelierSpec.materials.join(" ")} ${m.atelierSpec.technique}`;
    for (const bucket of MATERIAL_BUCKETS) {
      if (bucket.regex.test(corpus)) {
        materialCounts.set(bucket.name, (materialCounts.get(bucket.name) ?? 0) + 1);
      }
    }
  }

  const trendingMaterials = Array.from(materialCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }));

  const headline = `${totalAccepted} Verified Moroccan Crafts Active — ${avgMargin}× Avg Export Margin Across 8 Atelier Categories`;
  const executiveSummary =
    totalRejectedNoise > 0
      ? `Maâlem Authenticity Gatekeeper audited ${totalEvaluated} live items (${authenticityPassRate}% pass rate), blocking ${totalRejectedNoise} non-Moroccan/off-topic listings. Strongest supply momentum leads in ${topCategories.join(", ")} with ${avgMargin}× average atelier-to-boutique export margin.`
      : `100% pure Moroccan craft stream verified (${totalAccepted} authentic pieces across 11 pure-Moroccan ateliers, 0 off-topic items passed). Top volume & margin momentum leads in ${topCategories.join(", ")} averaging ${avgMargin}× export markup.`;

  return {
    generatedAt,
    headline,
    executiveSummary,
    topProductionPicks,
    trendingMaterials,
    authenticityPassRate,
    totalRejectedNoise,
  };
}
