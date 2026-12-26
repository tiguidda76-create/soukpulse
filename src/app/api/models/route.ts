import { NextResponse } from "next/server";
import { getDataset } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dataset = await getDataset();
    return NextResponse.json(dataset, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load SoukPulse dataset";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
