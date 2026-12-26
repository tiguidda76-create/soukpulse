import { NextResponse } from "next/server";
import { runHunterSwarm } from "@/lib/hunters/orchestrator";
import type { CraftCategoryId } from "@/types/soukpulse";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface HuntRequestBody {
  focusQuery?: unknown;
  category?: unknown;
}

const VALID_CATEGORIES = new Set<CraftCategoryId | "all">([
  "all",
  "cuivre-lamps",
  "raffia-lamps",
  "rugs",
  "tabourets",
  "leather-bags-belts",
  "babouches",
  "ceramics",
  "home-decor",
]);

export async function POST(request: Request) {
  try {
    let focusQuery: string | undefined;
    let category: CraftCategoryId | "all" | undefined;

    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        const body = (await request.json()) as HuntRequestBody;
        if (typeof body.focusQuery === "string" && body.focusQuery.trim().length > 0) {
          focusQuery = body.focusQuery.trim().slice(0, 120);
        }
        if (
          typeof body.category === "string" &&
          VALID_CATEGORIES.has(body.category as CraftCategoryId | "all")
        ) {
          category = body.category as CraftCategoryId | "all";
        }
      } catch {
        // Ignore empty or malformed JSON body and run a default full swarm hunt
      }
    }

    const { dataset, summary } = await runHunterSwarm({
      trigger: "manual",
      focusQuery,
      category,
    });

    return NextResponse.json(
      { ok: true, summary, dataset },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI Hunter Swarm run failed";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
