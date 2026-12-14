import { csvCell } from "@/lib/security/csv";
import { requireManager } from "@/lib/auth";
import { localDateTimeToIso } from "@/lib/date-time";

function addSection(rows: unknown[][], title: string, columns: string[], data: Array<Record<string, unknown>>) {
  rows.push([title], columns);
  for (const row of data) rows.push(columns.map((column) => row[column]));
  rows.push([]);
}

export async function GET(request: Request) {
  const { supabase, tenant } = await requireManager();
  const url = new URL(request.url);
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    return new Response("Provide valid from and to dates.", { status: 400 });
  }
  const nextDay = new Date(`${to}T00:00:00Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  try {
    const startAt = localDateTimeToIso(`${from}T00:00`, tenant.timezone || "Asia/Kolkata");
    const endAt = localDateTimeToIso(`${nextDay.toISOString().slice(0, 10)}T00:00`, tenant.timezone || "Asia/Kolkata");
    const { data, error } = await supabase.rpc("get_tenant_report_metrics", { target_tenant_id: tenant.id, start_at: startAt, end_at: endAt });
    if (error) {
      console.error("Report export RPC failed", error.message);
      return new Response("Report export is temporarily unavailable.", { status: 500, headers: { "Cache-Control": "no-store" } });
    }
    const report = data as Record<string, unknown>;
    const leads = (report.leads || {}) as Record<string, unknown>;
    const operations = (report.operations || {}) as Record<string, unknown>;
    const rows: unknown[][] = [["ElvoraGo workspace report", tenant.name], ["Period", `${from} to ${to}`], ["Workspace timezone", tenant.timezone || "Asia/Kolkata"], []];
    rows.push(["Metric", "Value"]);
    const properties = (report.properties || {}) as Record<string, unknown>;
    for (const [key, value] of Object.entries({ ...leads, ...properties, ...operations })) {
      if (!Array.isArray(value) && (typeof value === "string" || typeof value === "number")) rows.push([key, value]);
    }
    rows.push([]);
    addSection(rows, "Leads by source", ["source", "count"], (leads.by_source || []) as Array<Record<string, unknown>>);
    addSection(rows, "Pipeline stages", ["stage_key", "label", "count"], (leads.by_stage || []) as Array<Record<string, unknown>>);
    addSection(rows, "Agent performance", ["agent_name", "leads", "converted"], (leads.by_agent || []) as Array<Record<string, unknown>>);
    addSection(rows, "Conversion by source", ["source", "leads", "converted"], (leads.conversion_by_source || []) as Array<Record<string, unknown>>);
    addSection(rows, "Property performance", ["property_title", "interest_count", "visit_count"], (report.property_performance || []) as Array<Record<string, unknown>>);
    addSection(rows, "Visits by status", ["status", "count"], (operations.visits_by_status || []) as Array<Record<string, unknown>>);
    addSection(rows, "Tasks by status", ["status", "count"], (operations.tasks_by_status || []) as Array<Record<string, unknown>>);
    addSection(rows, "Lost lead reasons", ["reason", "count"], (report.lost_reasons || []) as Array<Record<string, unknown>>);
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(csv, { headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tenant.slug}-report-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    console.error("Report export failed", error instanceof Error ? error.message : "Unknown error");
    return new Response("Could not create the requested report export.", { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
