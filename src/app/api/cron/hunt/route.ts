import { NextResponse } from "next/server";
import { runHunterSwarm } from "@/lib/hunters/orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && cronSecret.trim().length > 0) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized cron invocation" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  try {
    const { summary } = await runHunterSwarm({ trigger: "vercel-cron" });
    return NextResponse.json(
      { ok: true, summary },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scheduled cron hunt failed";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
