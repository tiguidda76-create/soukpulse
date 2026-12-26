import type {
  AgentId,
  AtelierCraftSpec,
  CraftCategoryId,
  CraftModel,
  CraftRegion,
  SocialSignalRef,
  SourceChannel,
} from "@/types/soukpulse";

export interface RawCraftInput {
  id: string;
  title: string;
  subtitle?: string;
  productType?: string;
  description?: string;
  tags?: string[];
  sourceName: string;
  sourceDomain: string;
  sourceChannel: SourceChannel;
  sourceUrl: string;
  imageUrl: string;
  priceUsd: number | null;
  priceMad?: number | null;
  discoveredAt?: string;
  publishedAt?: string;
  isLiveHunted: boolean;
  salonBadge?: string;
  socialSignal?: SocialSignalRef;
  huntedBy?: AgentId;
  categoryOverride?: CraftCategoryId;
}

const USD_TO_MAD = 10;

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8217;|&rsquo;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function matchCategoryText(text: string): CraftCategoryId | null {
  const t = normalizeText(text);

  const hasLampWord =
    /\b(lamp|lamps|lampe|lampes|light|lighting|luminaire|luminaires|pendant|pendants|suspension|suspensions|chandelier|lustre|sconce|sconces|applique|appliques|lantern|lanterns|lanterne|lanternes|lampshade|lamp shade|abajour|abat-jour|abat jour|photophore)\b/.test(
      t,
    );
  const hasRaffiaWord =
    /\b(raffia|raphia|doum|palm|palmier|rattan|rotin|wicker|osier|straw|paille|alfa|seagrass|fringe|frange)\b/.test(
      t,
    );
  const hasMetalLampWord =
    /\b(cuivre|copper|brass|laiton|maillechort|nickel|silvered|bronze|hammered|martele|perforated|ajoure|iron|fer forge|metal)\b/.test(
      t,
    );

  // 1. Raffia Lamps & Lighting
  if (
    (hasRaffiaWord && hasLampWord) ||
    /\b(suspension raphia|lampe raphia|abajour raphia|abat-jour raphia|raffia pendant|raffia lamp|raffia shade|palm lamp|doum lamp)\b/.test(
      t,
    )
  ) {
    return "raffia-lamps";
  }

  // 2. Cuivre & Brass Lamps
  if (
    (hasMetalLampWord && hasLampWord) ||
    /\b(cuivre|brass lamp|copper lamp|moroccan lantern|lanterne marocaine|wall sconce|wall light|pendant light|applique murale|suspension laiton|suspension cuivre|luminaire)\b/.test(
      t,
    )
  ) {
    return "cuivre-lamps";
  }

  // 3. Babouches & Footwear
  if (
    /\b(babouche|babouches|balgha|belgha|slipper|slippers|mule|mules|sandal|sandals|sandale|sandales|shoe|shoes|chaussure|chaussures|loafer|mocassin|espadrille|footwear)\b/.test(
      t,
    )
  ) {
    return "babouches";
  }

  // 4. Tabourets & Woodcraft (check before leather so leather poufs/armchairs land in seating)
  if (
    /\b(tabouret|tabourets|stool|stools|bench|benches|banc|pouf|poufs|ottoman|ottomans|chair|chairs|armchair|fauteuil|chaise|side table|coffee table|table basse|gueridon|banquette|footstool|seating|furniture)\b/.test(
      t,
    )
  ) {
    return "tabourets";
  }

  // 5. Leather Bags & Belts
  if (
    /\b(belt|belts|ceinture|ceintures|bag|bags|sac|sacs|tote|totes|clutch|clutches|pochette|crossbody|backpack|satchel|weekender|duffel|handbag|sling bag|wallet|portefeuille|saddlebag|leather|cuir)\b/.test(
      t,
    )
  ) {
    return "leather-bags-belts";
  }

  // 6. Rugs & Textiles
  if (
    /\b(rug|rugs|tapis|kilim|kelim|beni ourain|beni mrirt|beni m'rirt|azilal|boujad|boucherouite|berber|runner|carpet|handira|blanket|throw|plaid|bedspread|textile|atlas_standard|wool rug|bath mat)\b/.test(
      t,
    )
  ) {
    return "rugs";
  }

  // 7. Ceramics & Tadelakt
  if (
    /\b(ceramic|ceramics|ceramique|pottery|poterie|vase|vases|bowl|bowls|bol|bols|plate|plates|assiette|assiettes|tasse|tasses|mug|mugs|cup|cups|tamegroute|tajine|tagine|pitcher|carafe|urn|vessel|amphora|terracotta|tadelakt|zellige|tile|tiles|tableware|plat|saladier)\b/.test(
      t,
    )
  ) {
    return "ceramics";
  }

  // Secondary check for general lighting items without explicit metal/raffia cues
  if (hasLampWord) {
    return hasRaffiaWord ? "raffia-lamps" : "cuivre-lamps";
  }

  return null;
}

export function classifyCategory(
  title: string,
  productType: string,
  tags: string[],
  description: string,
): CraftCategoryId {
  // Priority 1: title + productType (highest signal, avoids noisy cross-sell copy in description)
  const primary = matchCategoryText(`${title} ${productType}`);
  if (primary) return primary;

  // Priority 2: tags
  if (tags.length > 0) {
    const tagMatch = matchCategoryText(tags.join(" "));
    if (tagMatch) return tagMatch;
  }

  // Priority 3: full text including cleaned description
  const cleanDesc = stripHtml(description).slice(0, 400);
  const fullMatch = matchCategoryText(`${title} ${productType} ${cleanDesc}`);
  if (fullMatch) return fullMatch;

  return "home-decor";
}

function buildAtelierSpec(
  category: CraftCategoryId,
  title: string,
  description: string,
): AtelierCraftSpec {
  const t = normalizeText(`${title} ${description}`);

  switch (category) {
    case "cuivre-lamps": {
      const isSconce = /\b(sconce|wall|applique)\b/.test(t);
      const isSilver = /\b(silver|nickel|maillechort|chrome)\b/.test(t);
      const isLantern = /\b(lantern|lanterne)\b/.test(t);
      const craftRegion: CraftRegion = isLantern || /\bfes\b/.test(t) ? "Fes" : "Marrakech";
      return {
        technique: isSconce
          ? "Hand-cut & chased sheet brass (Ciselure & Martelage)"
          : "Perforated & hand-hammered brass metalwork (Dinandier / N'hassia)",
        materials: isSilver
          ? ["Silvered brass (Maillechort)", "Hand-soldered ribs", "CE/UL E27 ceramic socket"]
          : ["0.8mm solid brushed brass", "Hand-chased copper rivets", "CE/UL E27 textile cord kit"],
        craftRegion,
        dimensionsHint: isSconce
          ? "H 32–42 cm × W 18–24 cm × D 12 cm"
          : "Ø 30–48 cm × H 35–55 cm (adjustable 1.5m drop)",
        estimatedHours: isSconce ? 11 : 18,
        difficulty: isLantern || !isSconce ? "Maâlem Master" : "Artisan",
        productionTip:
          "Use architectural linear perforations or smooth unlacquered brushed domes instead of heavy tourist filigree — EU/US interior designers pay 4× more for warm minimalist brass patinas with pre-wired CE/UL fittings.",
      };
    }

    case "raffia-lamps": {
      const isFringed = /\b(fringe|frange|boho|skirt|jupe)\b/.test(t);
      const isGiant = /\b(xl|large|giant|grand|chandelier|dome|cloche)\b/.test(t);
      return {
        technique: isFringed
          ? "Layered doum & Madagascar raffia fringe knotting over welded iron ribs"
          : "Tight spiral-coiled natural raffia weaving on lightweight iron dome frame",
        materials: [
          "Sun-dried natural raffia fiber",
          "Braided Moroccan doum palm",
          "Anti-rust white/black powder-coated wire frame",
        ],
        craftRegion: "Essaouira",
        dimensionsHint: isGiant
          ? "Ø 55–80 cm × H 40–65 cm (nestable flat-pack rim)"
          : "Ø 35–50 cm × H 30–45 cm",
        estimatedHours: isGiant ? 14 : 8,
        difficulty: "Artisan",
        productionTip:
          "Engineer collapsible or stackable wire frames so 6 shades nest inside one DHL box — shipping volume is the #1 barrier for Faire & NY NOW wholesale buyers.",
      };
    }

    case "rugs": {
      const isKilim = /\b(kilim|kelim|flatweave|hanbel)\b/.test(t);
      const isChecker = /\b(check|checker|grid|block|mapped|geometric)\b/.test(t);
      const isBoujad = /\b(boujad|azilal|pink|terracotta|sienna|red)\b/.test(t);
      const craftRegion: CraftRegion = isBoujad ? "Marrakech" : "Middle Atlas";
      return {
        technique: isKilim
          ? "Flat-woven Hanbel / Kilim shuttle weaving with natural vegetable dyes"
          : "High-density double-knotted Beni M'rirt / Beni Ourain live-wool pile",
        materials: [
          "100% live highland Atlas sheep wool",
          "Natural madder, pomegranate & walnut dyes",
          "Hand-twisted cotton warp",
        ],
        craftRegion,
        dimensionsHint: /\brunner\b/.test(t)
          ? "80 × 260 cm hallway runner"
          : "170 × 240 cm or 200 × 300 cm living-room standard",
        estimatedHours: isKilim ? 36 : 72,
        difficulty: "Maâlem Master",
        productionTip: isChecker
          ? "Asymmetrical organic checkerboards in unbleached ivory + espresso, sienna, or sage are outperforming classic diamond Beni Ourain by 2.4× at Beni Rugs and Maison&Objet."
          : "Triple-wash with natural Marseille soap and comb pile to a velvety low-shed sheen; include loom-origin card with weaver village name for boutique markup.",
      };
    }

    case "tabourets": {
      const isPouf = /\b(pouf|ottoman)\b/.test(t);
      const isWoodBench = /\b(bench|banc|table)\b/.test(t);
      return {
        technique: isPouf
          ? "Hand-stitched vegetable-tanned goat leather / wool-tufted upholstery"
          : "Mortise-and-tenon turned laurel/cedar frame with hand-twisted doum cord weaving",
        materials: isPouf
          ? ["Full-grain vegetable-tanned leather", "Heavy waxed cotton saddle stitching", "Hidden brass YKK zipper"]
          : ["Kiln-dried Moroccan laurel or Atlas cedar wood", "Tightly spun natural doum palm rope", "Matte beeswax finish"],
        craftRegion: isWoodBench ? "Essaouira" : "Marrakech",
        dimensionsHint: isWoodBench
          ? "L 100–120 cm × W 38 cm × H 45 cm"
          : "W 34–42 cm × D 34–42 cm × H 44–48 cm",
        estimatedHours: isWoodBench ? 12 : 7,
        difficulty: "Artisan",
        productionTip:
          "Kiln-dry laurel wood below 10% moisture before export so joints never crack in heated NY/Paris apartments; offer knock-down legs or compact nesting pairs for wholesale.",
      };
    }

    case "leather-bags-belts": {
      const isBelt = /\b(belt|ceinture)\b/.test(t);
      return {
        technique: isBelt
          ? "Hand-braided vegetable-tanned calf/goat leather with cast solid brass buckle"
          : "Saddle-stitched structured leather maroquinerie with raw hand-burnished edges",
        materials: [
          "Chouara tannery vegetable-tanned cow/goat hide (odor-neutralized)",
          "Solid sand-cast brass hardware",
          "Heavy waxed linen thread",
        ],
        craftRegion: "Fes",
        dimensionsHint: isBelt
          ? "Width 2.5–3.5 cm × Lengths 85 / 95 / 105 cm"
          : "W 32–42 cm × H 28–36 cm × D 14 cm",
        estimatedHours: isBelt ? 4 : 9,
        difficulty: isBelt ? "Standard" : "Artisan",
        productionTip:
          "Use modern mimosa/olive-leaf vegetable tanning (zero harsh odor!) and pair minimalist caramel, espresso, or oxblood hides with matte hammered brass buckles — Who's Next Paris buyers prioritize smell-free luxury leather.",
      };
    }

    case "babouches": {
      const isRaffia = /\b(raffia|raphia|straw|woven)\b/.test(t);
      const isSquare = /\b(square|carre|mule|berber)\b/.test(t);
      return {
        technique: isRaffia
          ? "Hand-crocheted raffia upper stitched onto cushioned leather-lined sole"
          : "Turn-shoe hand-lasted leather babouche with padded ergonomic insole & rubberized outdoor welt",
        materials: isRaffia
          ? ["Tightly woven natural raffia", "Soft goat-leather lining", "Thin crepe anti-slip outsole"]
          : ["Supple drum-dyed goat leather", "3mm memory-foam cushioned footbed", "Tunit/crepe street-wearable sole"],
        craftRegion: /\bfes\b/.test(t) ? "Fes" : "Marrakech",
        dimensionsHint: "EU 36–41 women's run / EU 40–45 unisex run (true-to-size last)",
        estimatedHours: 5,
        difficulty: "Artisan",
        productionTip: isSquare
          ? "Square-toe and sculpted indoor-outdoor mules with thin street-grade soles command $110–$185 in Paris & London vs $35 for traditional thin indoor slippers."
          : "Add a discreet 4mm cushioned insole and non-slip rubberized sole while keeping the foldable heel — turns a souvenir slipper into a daily luxury resort shoe.",
      };
    }

    case "ceramics": {
      const isTamegroute = /\b(tamegroute|green|emerald|vert)\b/.test(t);
      const isSculptural = /\b(vase|urn|vessel|amphora|fountain|sculpt)\b/.test(t);
      const craftRegion: CraftRegion = isTamegroute
        ? "Tamegroute"
        : isSculptural
          ? "Marrakech"
          : "Safi";
      return {
        technique: isTamegroute
          ? "Wheel-thrown river clay fired in wood kilns with copper-oxide emerald glaze"
          : "Hand-thrown stoneware/earthenware with organic hand-painted mineral pigments & matte glaze",
        materials: isTamegroute
          ? ["Draa Valley river clay", "Copper oxide & silica mineral glaze", "Food-safe lead-free firing"]
          : ["Local Safi/Ourika white clay", "Lead-free food-safe glaze", "12k gold luster or raw engobe rim"],
        craftRegion,
        dimensionsHint: isSculptural
          ? "H 26–38 cm × Ø 18–26 cm sculptural centerpiece"
          : "Ø 10–26 cm tableware / serving set",
        estimatedHours: isSculptural ? 8 : 4,
        difficulty: isSculptural ? "Maâlem Master" : "Standard",
        productionTip:
          "Certify lead-free food-safe glazes and embrace sculptural asymmetric silhouettes (LRNCE & Chabi Chic style) — hand-painted abstract botanical/stripe motifs achieve 5× retail markups.",
      };
    }

    case "home-decor":
    default: {
      const isMirror = /\b(mirror|miroir)\b/.test(t);
      const isBasket = /\b(basket|panier|hamper|tray|plateau)\b/.test(t);
      return {
        technique: isMirror
          ? "Hand-beaten brass or carved cedar frame with beveled glass"
          : isBasket
            ? "Spiral-coiled doum & raffia basketry with natural leather handles"
            : "Small-batch artisanal home accent crafted by Marrakech studio cooperatives",
        materials: isMirror
          ? ["Hand-worked brass sheet", "Recycled cedar backing", "4mm silvered mirror glass"]
          : ["Braided Moroccan doum palm", "Vegetable-tanned leather trim", "Natural cotton pom/stitch accents"],
        craftRegion: isBasket ? "Essaouira" : "Marrakech",
        dimensionsHint: isMirror ? "H 55–85 cm × W 40–60 cm" : "Ø 28–45 cm × H 18–35 cm",
        estimatedHours: 6,
        difficulty: "Standard",
        productionTip:
          "Bundle complementary pieces in curated sets of 3 (nested baskets, candleholders, or wall mirrors) to lift Faire minimum order values and simplify wholesale display.",
      };
    }
  }
}

const BASE_WORKSHOP_COST_MAD: Record<CraftCategoryId, [number, number]> = {
  "cuivre-lamps": [340, 820],
  "raffia-lamps": [140, 390],
  rugs: [950, 3900],
  tabourets: [220, 640],
  "leather-bags-belts": [150, 480],
  babouches: [110, 240],
  ceramics: [45, 290],
  "home-decor": [85, 340],
};

const BREAKOUT_KEYWORDS = [
  "checker",
  "checkerboard",
  "hammered",
  "scalloped",
  "fringed",
  "raffia",
  "raphia",
  "cuivre",
  "brass",
  "sconce",
  "tamegroute",
  "boujad",
  "m'rirt",
  "mrirt",
  "square toe",
  "braided",
  "tabouret",
  "doum",
  "sculptural",
  "beldi",
  "lantern",
  "babouche",
  "mule",
];

function computeWorkshopCostMad(
  category: CraftCategoryId,
  priceMad: number | null,
  hash: number,
): number {
  const [minCost, maxCost] = BASE_WORKSHOP_COST_MAD[category];
  const spread = maxCost - minCost;
  const baseline = minCost + (hash % (spread + 1));

  if (priceMad && priceMad > 0) {
    // Anchor realistically to product scale while staying within Moroccan workshop economics
    const scaled = Math.round(priceMad * 0.22);
    const blended = Math.round(baseline * 0.55 + scaled * 0.45);
    const clamped = Math.max(Math.round(minCost * 0.7), Math.min(Math.round(priceMad * 0.42), blended));
    return Math.max(30, Math.round(clamped / 5) * 5);
  }

  return Math.round(baseline / 5) * 5;
}

export function enrichCraftModel(input: RawCraftInput): CraftModel {
  const cleanDescription = stripHtml(input.description ?? "");
  const tags = (input.tags ?? [])
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && t.length <= 36)
    .slice(0, 8);

  const category =
    input.categoryOverride ??
    classifyCategory(input.title, input.productType ?? "", tags, cleanDescription);

  const priceUsd =
    input.priceUsd !== null && Number.isFinite(input.priceUsd) && input.priceUsd > 0
      ? Math.round(input.priceUsd)
      : null;

  const priceMad =
    input.priceMad !== undefined && input.priceMad !== null && input.priceMad > 0
      ? Math.round(input.priceMad)
      : priceUsd !== null
        ? Math.round(priceUsd * USD_TO_MAD)
        : null;

  const hash = stableHash(`${input.sourceDomain}:${input.title}:${category}`);
  const estWorkshopCostMad = computeWorkshopCostMad(category, priceMad, hash);

  const effectiveRetailMad = priceMad ?? Math.round(estWorkshopCostMad * 4.2);
  const rawMargin = effectiveRetailMad / Math.max(estWorkshopCostMad, 1);
  const marginMultiplier = Number(Math.max(1.8, Math.min(9.5, rawMargin)).toFixed(1));

  // Trend score (65 - 98)
  const lowerCombined = normalizeText(`${input.title} ${tags.join(" ")} ${cleanDescription}`);
  let score = 70 + (hash % 15); // 70 - 84 base

  let keywordHits = 0;
  for (const kw of BREAKOUT_KEYWORDS) {
    if (lowerCombined.includes(kw)) keywordHits += 1;
  }
  score += Math.min(9, keywordHits * 3);

  if (marginMultiplier >= 4.2) score += 4;
  if (input.salonBadge) score += 4;
  if (input.socialSignal) score += 4;

  const nowMs = Date.now();
  let isRecentPublish = false;
  if (input.publishedAt) {
    const pubMs = Date.parse(input.publishedAt);
    if (!Number.isNaN(pubMs)) {
      const ageDays = (nowMs - pubMs) / (1000 * 60 * 60 * 24);
      if (ageDays <= 120) {
        score += 4;
        isRecentPublish = true;
      }
    }
  }

  const trendScore = Math.max(65, Math.min(98, Math.round(score)));
  const isNewModel = isRecentPublish || trendScore >= 84 || /\b(new|2026|2025|limited|edition)\b/.test(lowerCombined);
  const isBreakout = trendScore >= 90 || (trendScore >= 85 && marginMultiplier >= 5.8);

  const atelierSpec = buildAtelierSpec(category, input.title, cleanDescription);

  const subtitle =
    input.subtitle?.trim() ||
    (cleanDescription.length > 18
      ? `${cleanDescription.slice(0, 118).trim()}${cleanDescription.length > 118 ? "…" : ""}`
      : `${atelierSpec.technique} — curated outlier benchmark from ${input.sourceName}.`);

  const finalTags =
    tags.length > 0
      ? tags
      : [
          atelierSpec.craftRegion,
          ...atelierSpec.materials.slice(0, 2).map((m) => m.split("(")[0].trim()),
        ];

  return {
    id: input.id,
    title: input.title.trim(),
    subtitle,
    category,
    sourceName: input.sourceName,
    sourceDomain: input.sourceDomain,
    sourceChannel: input.sourceChannel,
    sourceUrl: input.sourceUrl,
    imageUrl: input.imageUrl,
    priceUsd,
    priceMad,
    estWorkshopCostMad,
    marginMultiplier,
    trendScore,
    isNewModel,
    isBreakout,
    isLiveHunted: input.isLiveHunted,
    discoveredAt: input.discoveredAt ?? new Date().toISOString(),
    publishedAt: input.publishedAt,
    tags: finalTags,
    atelierSpec,
    salonBadge: input.salonBadge,
    socialSignal: input.socialSignal,
    huntedBy: input.huntedBy ?? "boutique-hunter",
  };
}
