"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import CsvDropZone from "@/components/CsvDropZone";
import { countIssuesFromJiraCsv } from "@/lib/jiraCsv";
import type { ManualTicket, SprintInsights, SlackAnalysis, TeamMember, TicketStatus } from "@/lib/types";
import { useEccStorage } from "@/lib/useEccStorage";

/** Single clean block: white clay card + typography only (no colored chrome). */
function SoftSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="clay-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="section-title">{title}</h2>
          <p className="section-desc">{description}</p>
        </div>
        {action}
      </div>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function KpiCard({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="clay-surface p-5 sm:p-6">
      <p className="label-upper">{title}</p>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</p>
      {sub ? <p className="mt-2 text-sm leading-snug text-slate-500">{sub}</p> : null}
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
  const [csvStats, setCsvStats] = useState<{
    issueCount: number;
    parsed: boolean;
  } | null>(null);
  const [pendingCsv, setPendingCsv] = useState<string | null>(null);
  const [slackPaste, setSlackPaste] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [newMemberName, setNewMemberName] = useState("");
  const [ticketKey, setTicketKey] = useState("");
  const [ticketSummary, setTicketSummary] = useState("");
  const [ticketUrl, setTicketUrl] = useState("");

  /** CSV rows (all statuses) + manual tracker rows (all statuses). */
  const trackedTicketsKpi =
    (csvStats?.parsed ? csvStats.issueCount : 0) + state.tickets.length;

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
      const { issueCount, parsed } = countIssuesFromJiraCsv(text);
      setCsvStats({ issueCount, parsed });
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
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
        <p className="text-sm text-slate-500">Loading workspace…</p>
      </div>
    );
  }

  const health =
    sprintInsights != null ? `${Math.round(sprintInsights.sprintHealthPercent)}%` : "—";

  return (
    <div className="relative mx-auto max-w-[1200px] px-4 pb-20 pt-12 sm:px-6 lg:px-8">
      <header className="animate-fade-in clay-surface px-6 py-10 sm:px-10">
        <p className="text-sm font-medium text-violet-600">Manager Executive Dashboard</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 sm:text-[2.4rem] sm:leading-tight">
          Operations Hub
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-500">
          Manual export → AI analysis. No browser automation — upload CSV, paste Slack, track tickets and
          1:1 notes locally.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="mt-8 rounded-3xl border border-rose-200/80 bg-rose-50/90 px-5 py-4 text-sm text-rose-950 shadow-clay-sm backdrop-blur-sm"
        >
          <p className="font-medium">Something went wrong</p>
          <p className="mt-1 break-words font-mono text-[13px] leading-relaxed text-rose-900/95">{error}</p>
        </div>
      ) : null}

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Sprint health (last run)" value={health} sub={lastCsvName ?? undefined} />
        <KpiCard
          title="Tracked tickets"
          value={String(trackedTicketsKpi)}
          sub={
            lastCsvName
              ? csvStats?.parsed === false
                ? "No Status column in CSV — manual list only"
                : "All statuses in CSV + manual list"
              : "Upload CSV to count from export (all statuses)"
          }
        />
        <KpiCard title="Team members" value={String(state.team.length)} sub="1:1 notes" />
        <KpiCard title="Slack pulse" value={slackAnalysis ? "Analyzed" : "—"} sub="Paste & analyze" />
      </section>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_min(320px,100%)] lg:items-start lg:gap-10">
        <div className="flex flex-col gap-8">
          <SoftSection
            title="Jira sprint analyzer"
            description="Export your board to CSV from Jira, then drop the file here."
            action={
              sprintLoading ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-violet-100/80 px-3 py-1.5 text-xs font-medium text-violet-800">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-600" />
                  Analyzing…
                </span>
              ) : null
            }
          >
            <CsvDropZone onCsvText={onDropCsv} disabled={sprintLoading} />
            {pendingCsv && (
              <p className="mt-4 text-xs text-slate-500">
                Loaded {lastCsvName} ({pendingCsv.length.toLocaleString()} chars)
              </p>
            )}
            <AnimatePresence mode="wait">
              {sprintInsights && (
                <motion.div
                  key="sprint-insights"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-8 space-y-6"
                >
                  <div className="rounded-3xl bg-gradient-to-br from-sky-100/90 via-white to-violet-100/80 p-8 text-center shadow-clay-sm md:text-left">
                    <p className="label-upper text-slate-500">Sprint health</p>
                    <p className="mt-3 text-5xl font-semibold tabular-nums tracking-tight text-slate-950">
                      {Math.round(sprintInsights.sprintHealthPercent)}%
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Insight title="Critical bottlenecks" body={sprintInsights.criticalBottlenecks} />
                    <Insight title="Planning accuracy" body={sprintInsights.planningAccuracy} />
                    <Insight title="Risks" body={sprintInsights.risks} />
                    <Insight title="Managerial action items" body={sprintInsights.managerialActionItems} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </SoftSection>

          <SoftSection
            title="Slack pulse"
            description="Copy messages from Slack (web or desktop) and paste below."
          >
            <textarea
              className="input-soft min-h-[150px] w-full resize-y font-sans disabled:opacity-60"
              placeholder="Paste conversation…"
              value={slackPaste}
              onChange={(e) => setSlackPaste(e.target.value)}
              disabled={slackLoading}
            />
            <button
              type="button"
              onClick={() => void runSlackAnalysis()}
              disabled={slackLoading}
              className="mt-4 inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-orange-400 to-amber-400 px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-orange-200/80 disabled:opacity-50"
            >
              {slackLoading ? "Analyzing…" : "Analyze with AI"}
            </button>
            <AnimatePresence mode="wait">
              {slackAnalysis && (
                <motion.div
                  key="slack-out"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28 }}
                  className="mt-8 space-y-4"
                >
                  <div className="clay-inset p-5">
                    <p className="label-upper">Summary</p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {slackAnalysis.summary}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-orange-200/60 bg-orange-50/70 p-5 shadow-clay-sm">
                    <p className="label-upper text-orange-800/90">Action items for me</p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {slackAnalysis.actionItemsForMe}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </SoftSection>

          <SoftSection
            title="Jira ticket tracker"
            description="Quick link to your dashboard — update statuses here after you work in Jira."
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label className="min-w-0 flex-1 text-sm font-medium text-slate-600">
                Personal / team dashboard URL
                <input
                  className="input-soft mt-2 block w-full"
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
                  className="inline-flex shrink-0 items-center justify-center rounded-2xl border border-blue-200 bg-sky-50/90 px-5 py-2.5 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-sky-100/90"
                >
                  Open in Jira
                </a>
              ) : null}
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <input
                className="input-soft font-mono text-sm"
                placeholder="PROJ-123"
                value={ticketKey}
                onChange={(e) => setTicketKey(e.target.value)}
              />
              <input
                className="input-soft sm:col-span-2 text-sm"
                placeholder="Short summary"
                value={ticketSummary}
                onChange={(e) => setTicketSummary(e.target.value)}
              />
              <input
                className="input-soft sm:col-span-3 text-sm"
                placeholder="Issue URL (optional)"
                value={ticketUrl}
                onChange={(e) => setTicketUrl(e.target.value)}
              />
              <button
                type="button"
                onClick={addTicket}
                className="rounded-2xl border border-slate-200 bg-white/90 px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-violet-200 hover:bg-violet-50/60"
              >
                Add ticket
              </button>
            </div>

            <ul className="mt-8 divide-y divide-slate-200/80 rounded-3xl border border-slate-200/80 bg-white/60 shadow-inner">
              {state.tickets.length === 0 ? (
                <li className="px-5 py-12 text-center text-sm text-slate-500">
                  No tickets yet — add keys you care about.
                </li>
              ) : (
                state.tickets.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-col gap-3 px-5 py-5 transition-colors hover:bg-white/90 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-sm font-semibold text-blue-600">{t.key}</span>
                      <p className="mt-0.5 text-sm text-slate-700">{t.summary}</p>
                      {t.url ? (
                        <a
                          href={t.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-medium text-violet-600 underline-offset-2 hover:underline"
                        >
                          Open issue
                        </a>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        className="input-soft py-2 text-sm"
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
                        className="rounded-xl px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </SoftSection>
        </div>

        <aside className="lg:sticky lg:top-10">
          <SoftSection
            title="Team & 1:1 notes"
            description="Stored in this browser (localStorage)."
          >
            <div className="flex gap-2">
              <input
                className="input-soft min-w-0 flex-1 text-sm"
                placeholder="New member"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addMember()}
              />
              <button
                type="button"
                onClick={addMember}
                className="shrink-0 rounded-2xl border border-orange-200/80 bg-orange-50/90 px-4 py-2.5 text-sm font-semibold text-orange-800 shadow-sm transition hover:bg-orange-100/90"
              >
                Add
              </button>
            </div>
            <ul className="mt-6 max-h-[min(60vh,520px)] space-y-4 overflow-y-auto pr-1">
              {state.team.map((m: TeamMember) => (
                <li key={m.id} className="clay-inset p-4">
                  <p className="font-semibold text-slate-900">{m.name}</p>
                  <textarea
                    className="input-soft mt-3 min-h-[88px] w-full resize-y text-sm"
                    placeholder="Notes for next 1:1…"
                    value={m.notesForNext}
                    onChange={(e) => updateMemberNotes(m.id, e.target.value)}
                  />
                </li>
              ))}
            </ul>
          </SoftSection>
        </aside>
      </div>
    </div>
  );
}

function Insight({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-violet-200/40 bg-violet-50/40 p-5 shadow-clay-sm backdrop-blur-sm">
      <p className="label-upper text-violet-700/90">{title}</p>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">{body}</p>
    </div>
  );
}
