import type { SlackAnalysis, SprintInsights } from "./types";

function getGeminiKey() {
  return process.env.GEMINI_API_KEY?.trim();
}

function getOpenAIKey() {
  return process.env.OPENAI_API_KEY?.trim();
}

async function geminiGenerate(prompt: string, model: string): Promise<string> {
  const key = getGeminiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini error ${res.status}: ${t.slice(0, 500)}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
  return text.trim();
}

async function openaiGenerate(prompt: string, model: string): Promise<string> {
  const key = getOpenAIKey();
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`OpenAI error ${res.status}: ${t.slice(0, 500)}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

async function complete(prompt: string): Promise<string> {
  const geminiKey = getGeminiKey();
  if (geminiKey) {
    return geminiGenerate(prompt, process.env.GEMINI_MODEL || "gemini-1.5-flash");
  }
  return openaiGenerate(prompt, process.env.OPENAI_MODEL || "gpt-4o-mini");
}

function hasLlm(): boolean {
  return Boolean(getGeminiKey() || getOpenAIKey());
}

export { hasLlm };

export async function generateSprintInsightsFromCsv(csvText: string): Promise<SprintInsights> {
  const prompt = `You are an engineering manager coach. The user exported a Jira CSV (issues / board export). The CSV includes ALL workflow states: Done, In Progress, Blocked, Review, To Do, etc. Do NOT ignore Done items — completion rate and throughput are essential.

For "sprintHealthPercent" (0–100), weigh the full picture holistically: share of work completed (Done / closed), items still in progress, blocked or at risk, carry-over, and scope. A sprint with many items Done and few blockers should score higher than one with many stuck items, even if some work remains open.

Analyze status distribution, bottlenecks, and flow. Return ONLY valid JSON with these exact keys:
{
  "sprintHealthPercent": <number 0-100 — overall sprint health>,
  "criticalBottlenecks": "<paragraph: main bottlenecks and why>",
  "planningAccuracy": "<paragraph: how well planning matched reality; carry-over, scope creep, estimates>",
  "risks": "<paragraph: delivery and team risks>",
  "managerialActionItems": "<bullet-style paragraph: concrete next steps for the manager>"
}

CSV (may be truncated):
${csvText.slice(0, 120000)}`;

  const raw = await complete(prompt);
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const jsonStr = jsonMatch ? jsonMatch[0] : raw;
  const parsed = JSON.parse(jsonStr) as SprintInsights;
  return {
    sprintHealthPercent: Math.min(100, Math.max(0, Number(parsed.sprintHealthPercent) || 0)),
    criticalBottlenecks: String(parsed.criticalBottlenecks || ""),
    planningAccuracy: String(parsed.planningAccuracy || ""),
    risks: String(parsed.risks || ""),
    managerialActionItems: String(parsed.managerialActionItems || ""),
  };
}

export async function analyzeSlackPaste(threadText: string): Promise<SlackAnalysis> {
  const prompt = `You are an assistant for a people manager. Below is text pasted from a Slack conversation (may include names, threads, emoji).

Return ONLY valid JSON:
{
  "summary": "<concise summary: decisions, blockers, tone, who needs what>",
  "actionItemsForMe": "<bullet list or short paragraphs: ONLY action items that the manager reading this should personally do — follow-ups, approvals, unblocks, 1:1s>"
}

Slack paste:
${threadText.slice(0, 100000)}`;

  const raw = await complete(prompt);
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const jsonStr = jsonMatch ? jsonMatch[0] : raw;
  const parsed = JSON.parse(jsonStr) as SlackAnalysis;
  return {
    summary: String(parsed.summary || ""),
    actionItemsForMe: String(parsed.actionItemsForMe || ""),
  };
}
