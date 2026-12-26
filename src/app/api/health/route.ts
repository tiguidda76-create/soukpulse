import { NextResponse } from "next/server";
import { getDataset } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dataset = await getDataset();

    return NextResponse.json(
      {
        ok: true,
        blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
        cronSecretConfigured: Boolean(process.env.CRON_SECRET),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
        apifyConfigured: Boolean(process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN),
        firecrawlConfigured: Boolean(process.env.FIRECRAWL_API_KEY),
        storageMode: dataset.storageMode,
        updatedAt: dataset.updatedAt,
        totalModels: dataset.models.length,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Health check failed";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
