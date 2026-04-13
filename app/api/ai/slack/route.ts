import { NextRequest, NextResponse } from "next/server";
import { analyzeSlackPaste, hasLlm } from "@/lib/llm";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  if (!hasLlm()) {
    return NextResponse.json(
      { error: "Set GEMINI_API_KEY or OPENAI_API_KEY in .env.local" },
      { status: 400 }
    );
  }
  const body = (await req.json()) as { text?: string };
  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  try {
    const analysis = await analyzeSlackPaste(text);
    return NextResponse.json({ analysis });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
