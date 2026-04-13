import { NextRequest, NextResponse } from "next/server";
import { generateSprintInsightsFromCsv, hasLlm } from "@/lib/llm";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  if (!hasLlm()) {
    return NextResponse.json(
      { error: "Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local" },
      { status: 400 }
    );
  }
  const body = (await req.json()) as { csvText?: string };
  const csvText = body.csvText?.trim();
  if (!csvText) {
    return NextResponse.json({ error: "csvText is required" }, { status: 400 });
  }
  try {
    const insights = await generateSprintInsightsFromCsv(csvText);
    return NextResponse.json({ insights });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
