"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useMemo, useState } from "react";
import CsvDropZone from "@/components/CsvDropZone";
import { countOpenIssuesFromJiraCsv } from "@/lib/jiraCsv";
import type { ManualTicket, SprintInsights, SlackAnalysis, TeamMember, TicketStatus } from "@/lib/types";
import { useEccStorage } from "@/lib/useEccStorage";

function KpiCard({
  title,
  value,
  sub,
  accent,
}: {
  title: string;
  value: string;
  sub?: string;
  accent: "blue" | "orange";
}) {
  const ring = accent === "blue" ? "ring-accent-blue/30" : "ring-accent-orange/30";
  return (
    <div className={`card-border p-5 ring-1 ${ring}`}>
      <p className="text-xs uppercase tracking-wider text-[#8b949e]">{title}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
      {sub ? <p className="mt-1 text-sm text-[#8b949e]">{sub}</p> : null}
    </div>
  );
}

const STATUS_LABEL: Record<TicketStatus, string> = {
  backlog: "Backlog",
  in_progress: "In progress",
  review: "Review",
  done: "Done",
  blocked: "Blocked",
};

export default function Dashboard() {
  const { ready, state, setTeam, setJiraDashboardUrl, setTickets } = useEccStorage();

  const [sprintLoading, setSprintLoading] = useState(false);
  const [slackLoading, setSlackLoading] = useState(false);
  const [sprintInsights, setSprintInsights] = useState<SprintInsights | null>(null);
  const [slackAnalysis, setSlackAnalysis] = useState<SlackAnalysis | null>(null);
  const [lastCsvName, setLastCsvName] = useState<string | null>(null);
  /** Count from last Jira CSV when `parsed` is true (found Status + issue rows). */
  const [csvOpenStats, setCsvOpenStats] = useState<{
    nonDone: number;
    parsed: boolean;
  } | null>(null);
  const [pendingCsv, setPendingCsv] = useState<string | null>(null);
  const [slackPaste, setSlackPaste] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [newMemberName, setNewMemberName] = useState("");
  const [ticketKey, setTicketKey] = useState("");
  const [ticketSummary, setTicketSummary] = useState("");
  const [ticketUrl, setTicketUrl] = useState("");

  const manualOpenTickets = useMemo(
    () => state.tickets.filter((t) => t.status !== "done").length,
    [state.tickets]
  );

  const openTicketsKpi =
    (csvOpenStats?.parsed ? csvOpenStats.nonDone : 0) + manualOpenTickets;

  const runSprintAnalysis = useCallback(
    async (csvText: string) => {
      if (!csvText.trim()) {
        setError("CSV is empty.");
        return;
      }
      setSprintLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/ai/sprint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csvText }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Sprint analysis failed");
          return;
        }
        setSprintInsights(data.insights as SprintInsights);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Sprint analysis failed");
      } finally {
        setSprintLoading(false);
      }
    },
    []
  );

  const onDropCsv = useCallback(
    (text: string, fileName: string) => {
      setLastCsvName(fileName);
      setPendingCsv(text);
      setSprintInsights(null);
      const { nonDoneCount, parsed } = countOpenIssuesFromJiraCsv(text);
      setCsvOpenStats({ nonDone: nonDoneCount, parsed });
      void runSprintAnalysis(text);
    },
    [runSprintAnalysis]
  );

  const runSlackAnalysis = async () => {
    if (!slackPaste.trim()) {
      setError("Paste a Slack conversation first.");
      return;
    }
    setSlackLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/slack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: slackPaste }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Slack analysis failed");
        return;
      }
      setSlackAnalysis(data.analysis as SlackAnalysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Slack analysis failed");
    } finally {
      setSlackLoading(false);
    }
  };

  const addMember = () => {
    const name = newMemberName.trim();
    if (!name) return;
    setNewMemberName("");
    setTeam([
      ...state.team,
      { id: crypto.randomUUID(), name, notesForNext: "" },
    ]);
  };

  const updateMemberNotes = (id: string, notesForNext: string) => {
    setTeam(state.team.map((m) => (m.id === id ? { ...m, notesForNext } : m)));
  };

  const addTicket = () => {
    const key = ticketKey.trim().toUpperCase();
    if (!key) return;
    const summary = ticketSummary.trim() || key;
    const url = ticketUrl.trim() || undefined;
    setTicketKey("");
    setTicketSummary("");
    setTicketUrl("");
    const row: ManualTicket = {
      id: crypto.randomUUID(),
      key,
      summary,
      url,
      status: "backlog",
    };
    setTickets([...state.tickets, row]);
  };

  const updateTicket = (id: string, patch: Partial<ManualTicket>) => {
    setTickets(state.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTicket = (id: string) => {
    setTickets(state.tickets.filter((t) => t.id !== id));
  };

  if (!ready) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-[#8b949e]">
        Loading…
      </div>
    );
  }

  const health =
    sprintInsights != null ? `${Math.round(sprintInsights.sprintHealthPercent)}%` : "—";

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <header className="border-b border-surface-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-accent-blue">
          Manager Executive Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Operations Hub</h1>
        <p className="mt-1 max-w-2xl text-sm text-[#8b949e]">
          Manual export → AI analysis. No browser automation — upload CSV, paste Slack, track tickets
          and 1:1 notes locally.
        </p>
      </header>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-900/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Sprint health (last run)" value={health} sub={lastCsvName ?? undefined} accent="blue" />
        <KpiCard
          title="Tracked tickets (open)"
          value={String(openTicketsKpi)}
          sub={
            lastCsvName
              ? csvOpenStats?.parsed === false
                ? "No Status column in CSV — manual list only"
                : "CSV (not Done) + manual list"
              : "Excludes Done — upload CSV to count from export"
          }
          accent="orange"
        />
        <KpiCard title="Team members" value={String(state.team.length)} sub="1:1 notes" accent="blue" />
        <KpiCard
          title="Slack pulse"
          value={slackAnalysis ? "Analyzed" : "—"}
          sub="Paste & analyze"
          accent="orange"
        />
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <section className="card-border p-6 ring-1 ring-accent-blue/20">
            <h2 className="text-lg font-semibold">Jira sprint analyzer</h2>
            <p className="mt-1 text-sm text-[#8b949e]">
              Export your board to CSV from Jira, then drop the file here.
            </p>
            <div className="mt-4">
              <CsvDropZone onCsvText={onDropCsv} disabled={sprintLoading} />
            </div>
            {pendingCsv && (
              <p className="mt-3 text-xs text-[#6e7681]">
                Loaded {lastCsvName} ({pendingCsv.length.toLocaleString()} chars)
              </p>
            )}
            <AnimatePresence mode="wait">
              {sprintInsights && (
                <motion.div
                  key="sprint-insights"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-6 space-y-4"
                >
                  <div className="rounded-xl border border-accent-blue/30 bg-gradient-to-br from-accent-blue/10 to-transparent p-6 text-center md:text-left">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-blue">
                      Sprint health
                    </p>
                    <p className="mt-2 text-5xl font-bold tabular-nums text-[#e6edf3]">
                      {Math.round(sprintInsights.sprintHealthPercent)}%
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Insight title="Critical bottlenecks" body={sprintInsights.criticalBottlenecks} accent="orange" />
                    <Insight title="Planning accuracy" body={sprintInsights.planningAccuracy} accent="blue" />
                    <Insight title="Risks" body={sprintInsights.risks} accent="orange" />
                    <Insight title="Managerial action items" body={sprintInsights.managerialActionItems} accent="blue" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="card-border p-6">
            <h2 className="text-lg font-semibold">Slack pulse</h2>
            <p className="mt-1 text-sm text-[#8b949e]">
              Copy messages from Slack (web or desktop) and paste below.
            </p>
            <textarea
              className="mt-4 min-h-[140px] w-full rounded-lg border border-surface-border bg-black/35 p-3 font-sans text-sm text-[#e6edf3] placeholder:text-[#484f58]"
              placeholder="Paste conversation…"
              value={slackPaste}
              onChange={(e) => setSlackPaste(e.target.value)}
              disabled={slackLoading}
            />
            <button
              type="button"
              onClick={() => void runSlackAnalysis()}
              disabled={slackLoading}
              className="mt-3 rounded-lg bg-accent-orange/90 px-4 py-2 text-sm font-medium text-black transition hover:bg-accent-orange disabled:opacity-50"
            >
              {slackLoading ? "Analyzing…" : "Analyze with AI"}
            </button>
            <AnimatePresence mode="wait">
              {slackAnalysis && (
                <motion.div
                  key="slack-out"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="mt-6 space-y-4"
                >
                  <div className="rounded-lg border border-surface-border bg-black/25 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-blue">Summary</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#c9d1d9]">
                      {slackAnalysis.summary}
                    </p>
                  </div>
                  <div className="rounded-lg border border-accent-orange/30 bg-accent-orange/5 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-orange">
                      Action items for me
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#c9d1d9]">
                      {slackAnalysis.actionItemsForMe}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="card-border p-6">
            <h2 className="text-lg font-semibold">Jira ticket tracker</h2>
            <p className="mt-1 text-sm text-[#8b949e]">
              Quick link to your dashboard — update statuses here after you work in Jira.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm">
                <span className="text-[#8b949e]">Personal / team dashboard URL</span>
                <input
                  className="mt-1 w-full rounded-md border border-surface-border bg-black/30 px-3 py-2 text-sm"
                  placeholder="https://…/secure/Dashboard.jspa"
                  value={state.jiraDashboardUrl}
                  onChange={(e) => setJiraDashboardUrl(e.target.value)}
                />
              </label>
              {state.jiraDashboardUrl ? (
                <a
                  href={state.jiraDashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center justify-center rounded-md border border-accent-blue/50 bg-accent-blue/10 px-4 py-2 text-sm font-medium text-accent-blue hover:bg-accent-blue/20"
                >
                  Open in Jira
                </a>
              ) : null}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <input
                className="rounded-md border border-surface-border bg-black/30 px-3 py-2 font-mono text-sm"
                placeholder="PROJ-123"
                value={ticketKey}
                onChange={(e) => setTicketKey(e.target.value)}
              />
              <input
                className="sm:col-span-2 rounded-md border border-surface-border bg-black/30 px-3 py-2 text-sm"
                placeholder="Short summary"
                value={ticketSummary}
                onChange={(e) => setTicketSummary(e.target.value)}
              />
              <input
                className="sm:col-span-3 rounded-md border border-surface-border bg-black/30 px-3 py-2 text-sm"
                placeholder="Issue URL (optional)"
                value={ticketUrl}
                onChange={(e) => setTicketUrl(e.target.value)}
              />
              <button
                type="button"
                onClick={addTicket}
                className="rounded-md border border-surface-border bg-surface-raised px-4 py-2 text-sm hover:border-accent-blue/40"
              >
                Add ticket
              </button>
            </div>

            <ul className="mt-6 divide-y divide-surface-border">
              {state.tickets.length === 0 ? (
                <li className="py-6 text-sm text-[#8b949e]">No tickets yet — add keys you care about.</li>
              ) : (
                state.tickets.map((t) => (
                  <li key={t.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="font-mono text-accent-blue">{t.key}</span>
                      <p className="text-sm text-[#c9d1d9]">{t.summary}</p>
                      {t.url ? (
                        <a href={t.url} target="_blank" rel="noreferrer" className="text-xs text-accent-orange hover:underline">
                          Open issue
                        </a>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        className="rounded-md border border-surface-border bg-black/30 px-2 py-1.5 text-sm"
                        value={t.status}
                        onChange={(e) =>
                          updateTicket(t.id, { status: e.target.value as TicketStatus })
                        }
                      >
                        {(Object.keys(STATUS_LABEL) as TicketStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeTicket(t.id)}
                        className="text-xs text-red-400 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="card-border p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#8b949e]">
              Team & 1:1 notes
            </h2>
            <p className="mt-2 text-xs text-[#6e7681]">Stored in this browser (localStorage).</p>
            <div className="mt-4 flex gap-2">
              <input
                className="flex-1 rounded-md border border-surface-border bg-black/30 px-3 py-2 text-sm"
                placeholder="New member"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addMember()}
              />
              <button
                type="button"
                onClick={addMember}
                className="rounded-md border border-accent-orange/50 bg-accent-orange/10 px-3 py-2 text-sm text-accent-orange"
              >
                Add
              </button>
            </div>
            <ul className="mt-4 space-y-4">
              {state.team.map((m: TeamMember) => (
                <li key={m.id}>
                  <p className="font-medium">{m.name}</p>
                  <textarea
                    className="mt-2 min-h-[72px] w-full resize-y rounded-md border border-surface-border bg-black/30 p-2 text-sm text-[#c9d1d9]"
                    placeholder="Notes for next 1:1…"
                    value={m.notesForNext}
                    onChange={(e) => updateMemberNotes(m.id, e.target.value)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Insight({
  title,
  body,
  accent,
}: {
  title: string;
  body: string;
  accent: "blue" | "orange";
}) {
  const border = accent === "blue" ? "border-accent-blue/25" : "border-accent-orange/25";
  return (
    <div className={`rounded-lg border ${border} bg-black/25 p-4`}>
      <p
        className={`text-xs font-semibold uppercase tracking-wide ${
          accent === "blue" ? "text-accent-blue" : "text-accent-orange"
        }`}
      >
        {title}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[#c9d1d9]">{body}</p>
    </div>
  );
}
