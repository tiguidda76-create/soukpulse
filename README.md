# SoukPulse (سوق پالس) — Moroccan Artisanal Trend Radar & AI Hunter Swarm

**SoukPulse** is an autonomous, 24/7 cloud-hosted AI trend intelligence platform built specifically for Moroccan master craftsmen (*Maâlems*), ateliers, and artisanal export studios.

It deploys a coordinated **multi-agent AI hunter swarm** (led by **El-Maâlem Orchestrator**) that continuously scans Moroccan outlier concept brands, international trade salons, wholesale marketplaces, and viral social trends—categorizing new models and translating them into actionable workshop production briefs & MAD/USD margin calculators.

---

## Core Capabilities

### 1. Categorized Moroccan Craft Models Catalog
Real-time discovery across **8 authentic craft categories**:
- **Cuivre & Brass Lamps** (مصابيح النحاس) — hammered, pierced, dome & wall sconces
- **Raffia Lamps & Lighting** (مصابيح الرافيا) — fringed pendants, woven mushroom shades, natural & dyed chandeliers
- **Rugs & Textiles** (الزرابي والمنسوجات) — Beni Ourain checkerboards, Azilal abstract, Kilim Zanafi, Boujad
- **Tabourets & Woodcraft** (طابوري والخشب) — doum palm & eucalyptus stools, carved cedar benches, leather poufs
- **Leather Bags & Belts** (الحقائب والأحزمة الجلدية) — Fes vegetable-tanned totes, braided brass-buckle belts, bucket bags
- **Babouches & Footwear** (البلغة المغربية) — pointed Marrakech suede slippers, square-toe architectural mules, raffia loafers
- **Ceramics & Tadelakt** (الفخار والتادلاكت) — Tamegroute emerald glaze, Fez stoneware, sculptural Safi vases
- **Home Decor & Baskets** (ديكور وسلال) — Beldi blown glass, Sabra cactus silk cushions, palm baskets, brass mirrors

Every model includes an interactive **Maâlem Atelier Production Brief** (craft region, technique, materials, difficulty, estimated artisan hours, workshop tip) and an interactive **MAD / USD / EUR Wholesale & Retail Margin Calculator**.

### 2. Multi-Agent AI Hunter Team
- **El-Maâlem Orchestrator** (`orchestrator`) — Dispatches hunters in parallel, deduplicates discoveries, balances categories, scores Trend Velocity (0–100), and persists results to the cloud.
- **Outlier Boutique Hunter** (`boutique-hunter`) — Live HTTP JSON crawlers pulling real products, prices, and photos from **Chabi Chic**, **Moroccan Bazaar**, **LRNCE**, **Beni Rugs**, **Baba Souk**, **Tigmi Trading**, and **Casablanca Market**.
- **Trade Salon Scout** (`salon-hunter`) — Tracks **NY NOW**, **Who's Next Paris**, **Maison&Objet**, **Faire Wholesale**, and **Shoppe Object** collections & wholesale trends.
- **TikTok & IG Style Hunter** (`social-hunter`) — Tracks exploding Moroccan decor & craft hashtags (`#raffialamp`, `#moroccanbrass`, `#beniourain`, `#moroccanbabouche`, `#tamegroute`, etc.) and viral visual cues.
- **Atelier Cost & Spec Analyst** (`craft-analyst`) — Bilingual FR/EN classifier that calculates estimated Moroccan workshop costs (MAD), export margin multipliers, and production tips.

### 3. Zero-Laptop 24/7 Cloud Automation
Your laptop never needs to stay open:
- **Vercel Daily Cron** (`vercel.json`): Runs `GET /api/cron/hunt` automatically every day at `07:00 UTC` (08:00 Morocco time) and persists discoveries to **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`).
- **GitHub Actions 6-Hour Cloud Runner** (`.github/workflows/cloud-hunters.yml`): Runs `node scripts/cloud-hunt.mjs` every 6 hours (and on-demand via `workflow_dispatch`), refreshes `src/data/live-snapshot.json`, and commits automatically to `main` (triggering automatic Vercel redeployment).
- **On-Demand Mission Dispatch**: Click **Run AI Hunters** inside the dashboard at any time with an optional custom focus query (e.g., `"hammered brass sconces"` or `"raffia chandelier"`).

---

## Optional Environment Variables (Works Out-of-the-Box with Zero Keys)

SoukPulse works immediately with zero API keys via live boutique JSON feeds + public RSS/web signal discovery + deterministic Craft Analyst enrichment. You can optionally add any of these in Vercel Project Settings to supercharge AI synthesis:

| Variable | Purpose |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Automatically attached via Vercel Blob for persistent cloud dataset storage across serverless runs |
| `CRON_SECRET` | Secures `/api/cron/hunt` against unauthorized calls |
| `GEMINI_API_KEY` | Enables Gemini LLM trend synthesis inside `salon-social-hunter` |
| `OPENAI_API_KEY` | Alternative OpenAI LLM trend synthesis inside `salon-social-hunter` |

---

## Local Development

```bash
npm install
node scripts/cloud-hunt.mjs   # Harvest fresh live models from Moroccan outlier boutiques
npm run dev                   # Start dev server on http://localhost:3000
```
