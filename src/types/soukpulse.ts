export type CraftCategoryId =
  | "cuivre-lamps"
  | "raffia-lamps"
  | "rugs"
  | "tabourets"
  | "leather-bags-belts"
  | "babouches"
  | "ceramics"
  | "home-decor";

export type SourceChannel =
  | "outlier-website"
  | "trade-salon"
  | "tiktok"
  | "instagram"
  | "faire-wholesale";

export type AgentId =
  | "orchestrator"
  | "boutique-hunter"
  | "salon-hunter"
  | "social-hunter"
  | "craft-analyst";

export type CraftRegion =
  | "Marrakech"
  | "Fes"
  | "Essaouira"
  | "Safi"
  | "Middle Atlas"
  | "Tamegroute"
  | "Taroudant"
  | "Tetouan";

export interface CategoryMeta {
  id: CraftCategoryId;
  label: string;
  arabicLabel: string;
  shortLabel: string;
  description: string;
  primaryRegions: CraftRegion[];
  avgMarginX: number;
  accentHex: string;
}

export interface AtelierCraftSpec {
  technique: string;
  materials: string[];
  craftRegion: CraftRegion;
  dimensionsHint: string;
  estimatedHours: number;
  difficulty: "Standard" | "Artisan" | "Maâlem Master";
  productionTip: string;
}

export interface SocialSignalRef {
  platform: "TikTok" | "Instagram" | "Pinterest";
  hashtag: string;
  handle?: string;
  velocityLabel: string;
}

export interface CraftModel {
  id: string;
  title: string;
  subtitle: string;
  category: CraftCategoryId;
  sourceName: string;
  sourceDomain: string;
  sourceChannel: SourceChannel;
  sourceUrl: string;
  imageUrl: string;
  priceUsd: number | null;
  priceMad: number | null;
  estWorkshopCostMad: number;
  marginMultiplier: number;
  trendScore: number; // 0 - 100
  isNewModel: boolean;
  isBreakout: boolean;
  isLiveHunted: boolean;
  discoveredAt: string; // ISO
  publishedAt?: string; // ISO
  tags: string[];
  atelierSpec: AtelierCraftSpec;
  salonBadge?: string; // e.g., "NY NOW Featured", "Who's Next Paris", "Faire Top Seller"
  socialSignal?: SocialSignalRef;
  huntedBy: AgentId;
}

export interface AgentProfile {
  id: AgentId;
  name: string;
  arabicTitle: string;
  role: string;
  mission: string;
  targets: string[];
  cadence: string;
  status: "idle" | "hunting" | "analyzing" | "completed" | "error";
  lastRunAt: string;
  totalDiscovered: number;
  accentColor: string;
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  agentId: AgentId;
  agentName: string;
  level: "info" | "success" | "signal" | "warn";
  message: string;
  source?: string;
  itemsFound?: number;
}

export interface SalonEvent {
  id: string;
  name: string;
  city: string;
  dates: string;
  status: "Live Radar" | "Upcoming" | "Recap Analyzed";
  focusCategories: CraftCategoryId[];
  website: string;
  keyTakeaway: string;
  outlierExhibitors: string[];
  hotMaterials: string[];
  wholesalePriceBandUsd: string;
}

export interface OutlierBrand {
  id: string;
  name: string;
  origin: string;
  domain: string;
  url: string;
  feedType: "shopify-json" | "woocommerce-api" | "web-radar";
  feedUrl?: string;
  specialty: CraftCategoryId[];
  positioning: "Accessible Luxury" | "Ultra-Luxury Design" | "Wholesale Outlier" | "Concept Store";
  priceIndex: "$$" | "$$$" | "$$$$";
  salonPresence: string[];
  lastCrawledAt?: string;
  liveItemCount?: number;
}

export interface SocialTrendSignal {
  id: string;
  platform: "TikTok" | "Instagram";
  hashtag: string;
  title: string;
  category: CraftCategoryId;
  growthPct: number;
  signalStrength: "Exploding" | "Rising Fast" | "Steady Demand";
  visualCues: string[];
  topCreators: string[];
  searchUrl: string;
  atelierOpportunity: string;
  detectedAt: string;
}

export interface HuntRunSummary {
  runId: string;
  startedAt: string;
  completedAt: string;
  trigger: "manual" | "vercel-cron" | "github-actions" | "seed-live";
  durationMs: number;
  sourcesScanned: number;
  sourcesSucceeded: number;
  totalModels: number;
  newModelsFound: number;
  aiSynthesisUsed: boolean;
  aiProvider: string;
  logs: AgentLogEntry[];
}

export interface SoukPulseDataset {
  updatedAt: string;
  storageMode: "vercel-blob" | "git-snapshot" | "runtime-cache";
  models: CraftModel[];
  socialTrends: SocialTrendSignal[];
  salons: SalonEvent[];
  outlierBrands: OutlierBrand[];
  agents: AgentProfile[];
  recentRuns: HuntRunSummary[];
}
