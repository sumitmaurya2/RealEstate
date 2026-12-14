import Link from "next/link";
import { BarChart3, Building2, CalendarClock, ClipboardList, Users } from "lucide-react";
import { requireManager } from "@/lib/auth";
import { localDateTimeToIso } from "@/lib/date-time";
import { Button } from "@/components/ui/button";

type CountRow = { source?: string; stage_key?: string; label?: string; status?: string; reason?: string; count: number };
type AgentRow = { agent_id: string | null; agent_name: string; leads: number; converted: number };
type PropertyRow = { property_id: string; property_title: string; interest_count: number; visit_count: number };
type ReportMetrics = {
  period: { start_at: string; end_at: string };
  leads: { total: number; new: number; qualified: number; converted: number; converted_in_period: number; lost: number; by_source: CountRow[]; by_stage: CountRow[]; by_agent: AgentRow[]; conversion_by_source: Array<{ source: string; leads: number; converted: number }> };
  properties: { total: number; available: number; sold: number; rented: number; published: number };
  operations: { pending_tasks: number; overdue_tasks: number; upcoming_visits: number; completed_visits: number; visits_by_status: CountRow[]; tasks_by_status: CountRow[] };
  property_performance: PropertyRow[];
  lost_reasons: CountRow[];
};

function dateInZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function shiftDate(dateValue: string, days: number) {
  const date = new Date(`${dateValue}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function BarRows({ rows, labelKey }: { rows: Array<Record<string, unknown>>; labelKey: string }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.count || row.leads || 0)));
  return <div className="mt-4 grid gap-3">{rows.map((row, index) => { const value = Number(row.count || row.leads || 0); return <div key={`${String(row[labelKey] || "row")}-${index}`}><div className="flex justify-between gap-3 text-sm"><span className="truncate text-ink">{String(row[labelKey] || "Other")}</span><span className="font-semibold tabular-nums text-ink">{value}</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-[#b59a66]" style={{ width: `${Math.max(0, Math.min(100, value / max * 100))}%` }}/></div></div>; })}{!rows.length && <p className="text-sm text-muted">No records in this period.</p>}</div>;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; error?: string }> }) {
  const [{ supabase, tenant }, params] = await Promise.all([requireManager(), searchParams]);
  const today = dateInZone(new Date(), tenant.timezone || "Asia/Kolkata");
  const to = /^\d{4}-\d{2}-\d{2}$/.test(params.to || "") ? params.to! : today;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(params.from || "") ? params.from! : shiftDate(to, -29);
  let report: ReportMetrics | null = null;
  let reportError: string | null = null;
  try {
    if (from > to) throw new Error("Start date must be on or before end date.");
    const startAt = localDateTimeToIso(`${from}T00:00`, tenant.timezone || "Asia/Kolkata");
    const endAt = localDateTimeToIso(`${shiftDate(to, 1)}T00:00`, tenant.timezone || "Asia/Kolkata");
    const { data, error } = await supabase.rpc("get_tenant_report_metrics", { target_tenant_id: tenant.id, start_at: startAt, end_at: endAt });
    if (error) throw new Error(error.message);
    report = data as ReportMetrics;
  } catch (error) { reportError = error instanceof Error ? error.message : "Unable to load report metrics."; }
  const exportQuery = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const metrics = report;
  const conversionRate = metrics?.leads.total ? metrics.leads.converted / metrics.leads.total * 100 : 0;
  const cards = [
    { label: "Total leads", value: metrics?.leads.total ?? "—", caption: "Created in selected period", icon: Users },
    { label: "New leads", value: metrics?.leads.new ?? "—", caption: "Currently in New Lead stage", icon: Users },
    { label: "Qualified leads", value: metrics?.leads.qualified ?? "—", caption: "Currently qualified", icon: BarChart3 },
    { label: "Cohort conversions", value: metrics?.leads.converted ?? "—", caption: `${conversionRate.toFixed(1)}% of leads created in period`, icon: BarChart3 },
    { label: "Conversions in period", value: metrics?.leads.converted_in_period ?? "—", caption: "Converted date falls in selected period", icon: BarChart3 },
    { label: "Lost leads", value: metrics?.leads.lost ?? "—", caption: "Marked lost in selected period", icon: Users },
    { label: "Total properties", value: metrics?.properties.total ?? "—", caption: `${metrics?.properties.available ?? 0} currently available`, icon: Building2 },
    { label: "Sold properties", value: metrics?.properties.sold ?? "—", caption: "Current property status", icon: Building2 },
    { label: "Rented properties", value: metrics?.properties.rented ?? "—", caption: "Current property status", icon: Building2 },
    { label: "Pending tasks", value: metrics?.operations.pending_tasks ?? "—", caption: "Open tasks and follow-ups", icon: ClipboardList },
    { label: "Overdue tasks", value: metrics?.operations.overdue_tasks ?? "—", caption: "Open tasks past due", icon: ClipboardList },
    { label: "Upcoming site visits", value: metrics?.operations.upcoming_visits ?? "—", caption: "Future appointments", icon: CalendarClock },
    { label: "Completed site visits", value: metrics?.operations.completed_visits ?? "—", caption: "Completed visit records", icon: CalendarClock },
  ];
  return <div><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Business intelligence</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Analytics & reports</h1><p className="mt-2 text-sm text-muted">Aggregates are calculated from tenant database records, not demonstration data.</p></div><Button href={`/api/admin/reports/export?${exportQuery}`} variant="secondary">Export report CSV</Button></div>
    <form className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4"><label className="field-label">From<input type="date" name="from" defaultValue={from} className="field-input"/></label><label className="field-label">To<input type="date" name="to" defaultValue={to} className="field-input"/></label><Button type="submit">Apply dates</Button><span className="text-xs text-muted">Workspace timezone: {tenant.timezone || "Asia/Kolkata"} · Maximum range: 366 days</span></form>
    {reportError && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Report unavailable: {reportError}. Apply migration 0003 and confirm report permissions before using analytics.</p>}
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, caption, icon: Icon })=><article key={label} className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-muted">{label}</p><span className="flex size-9 items-center justify-center rounded-xl bg-sand text-gold-dark"><Icon size={17}/></span></div><p className="mt-5 font-display text-3xl font-semibold tabular-nums text-ink">{value}</p><p className="mt-1 text-xs text-muted">{caption}</p></article>)}</div>
    {metrics && <><div className="mt-6 grid gap-5 xl:grid-cols-2"><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Lead sources</h2><p className="mt-1 text-sm text-muted">Where enquiries originated during the selected period.</p><BarRows rows={(metrics.leads.by_source || []) as unknown as Array<Record<string, unknown>>} labelKey="source"/></section><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Pipeline distribution</h2><p className="mt-1 text-sm text-muted">Lead records created in the selected period, grouped by current stage.</p><BarRows rows={(metrics.leads.by_stage || []) as unknown as Array<Record<string, unknown>>} labelKey="label"/></section></div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2"><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Agent performance</h2><p className="mt-1 text-sm text-muted">Lead workload and conversions for assigned agents.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="py-3">Agent</th><th className="py-3 text-right">Leads</th><th className="py-3 text-right">Converted</th><th className="py-3 text-right">Rate</th></tr></thead><tbody>{metrics.leads.by_agent.map((agent) => <tr key={agent.agent_id || "unassigned"} className="border-b border-line last:border-0"><td className="py-3 font-medium text-ink">{agent.agent_name}</td><td className="py-3 text-right tabular-nums">{agent.leads}</td><td className="py-3 text-right tabular-nums">{agent.converted}</td><td className="py-3 text-right tabular-nums">{agent.leads ? `${(agent.converted / agent.leads * 100).toFixed(1)}%` : "0%"}</td></tr>)}{!metrics.leads.by_agent.length && <tr><td colSpan={4} className="py-5 text-center text-muted">No assigned leads in this period.</td></tr>}</tbody></table></div></section>
        <section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Conversion by lead source</h2><p className="mt-1 text-sm text-muted">Share of leads created in the selected period that have converted.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="py-3">Source</th><th className="py-3 text-right">Leads</th><th className="py-3 text-right">Converted</th><th className="py-3 text-right">Rate</th></tr></thead><tbody>{metrics.leads.conversion_by_source.map((source) => <tr key={source.source} className="border-b border-line last:border-0"><td className="py-3 font-medium capitalize text-ink">{source.source.replaceAll("_", " ")}</td><td className="py-3 text-right tabular-nums">{source.leads}</td><td className="py-3 text-right tabular-nums">{source.converted}</td><td className="py-3 text-right tabular-nums">{source.leads ? `${(source.converted / source.leads * 100).toFixed(1)}%` : "0%"}</td></tr>)}{!metrics.leads.conversion_by_source.length && <tr><td colSpan={4} className="py-5 text-center text-muted">No source conversion records in this period.</td></tr>}</tbody></table></div></section>
        <section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Property performance</h2><p className="mt-1 text-sm text-muted">Customer interest and site visit volume by property.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="py-3">Property</th><th className="py-3 text-right">Interest</th><th className="py-3 text-right">Visits</th></tr></thead><tbody>{metrics.property_performance.map((property) => <tr key={property.property_id} className="border-b border-line last:border-0"><td className="max-w-[260px] truncate py-3 font-medium text-ink">{property.property_title}</td><td className="py-3 text-right tabular-nums">{property.interest_count}</td><td className="py-3 text-right tabular-nums">{property.visit_count}</td></tr>)}{!metrics.property_performance.length && <tr><td colSpan={3} className="py-5 text-center text-muted">No property interest or visits recorded.</td></tr>}</tbody></table></div></section></div>
      <div className="mt-5 grid gap-5 xl:grid-cols-4"><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-lg font-semibold text-ink">Operational overview</h2><dl className="mt-4 grid gap-3 text-sm">{[["Pending tasks",metrics.operations.pending_tasks],["Overdue tasks",metrics.operations.overdue_tasks],["Upcoming site visits",metrics.operations.upcoming_visits],["Completed site visits",metrics.operations.completed_visits]].map(([label,value])=><div key={String(label)} className="flex justify-between border-b border-line pb-2"><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums text-ink">{value}</dd></div>)}</dl></section><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-lg font-semibold text-ink">Follow-up / task report</h2><BarRows rows={(metrics.operations.tasks_by_status || []) as unknown as Array<Record<string, unknown>>} labelKey="status"/></section><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-lg font-semibold text-ink">Site visit report</h2><BarRows rows={(metrics.operations.visits_by_status || []) as unknown as Array<Record<string, unknown>>} labelKey="status"/></section><section className="rounded-3xl border border-line bg-white p-6"><h2 className="font-display text-lg font-semibold text-ink">Lost lead reasons</h2><BarRows rows={(metrics.lost_reasons || []) as unknown as Array<Record<string, unknown>>} labelKey="reason"/></section></div>
      <div className="mt-5 flex flex-wrap gap-3"><Button href="/admin/automation" variant="secondary">Automation rules</Button><Button href="/admin/communications" variant="secondary">Communication history</Button><Button href="/admin/integrations" variant="secondary">Integration settings</Button><Link href="/admin/notifications" className="rounded-full px-4 py-2.5 text-sm font-semibold text-gold-dark hover:bg-white">View notifications</Link></div>
    </>}
  </div>;
}
