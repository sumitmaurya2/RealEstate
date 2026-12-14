import { csvCell } from "@/lib/security/csv";
import { requireManager } from "@/lib/auth";


export async function GET() {
  const { supabase, tenant } = await requireManager();
  const { count, error: countError } = await supabase.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id);
  if (countError) return new Response("Unable to count lead records for export.", { status: 500 });
  const exportLimit = 10_000;
  if ((count || 0) > exportLimit) return new Response("This workspace has more than 10,000 leads. Apply filters or use a scheduled report.", { status: 413 });

  const columns = ["Lead ID", "Customer", "Phone", "Email", "Source", "Stage", "Priority", "Assigned user ID", "Preferred location", "Listing purpose", "Budget min", "Budget max", "Created at", "Next follow-up"];
  const rows: string[][] = [columns.map(csvCell)];
  const pageSize = 1000;
  for (let offset = 0; offset < exportLimit; offset += pageSize) {
    const { data, error } = await supabase.from("leads")
      .select("lead_number,name,phone,email,source,stage_key,priority,assigned_to,preferred_location,listing_type,budget_min,budget_max,created_at,next_follow_up_at")
      .eq("tenant_id", tenant.id).order("created_at", { ascending: false }).range(offset, offset + pageSize - 1);
    if (error) return new Response("Unable to export leads.", { status: 500 });
    for (const lead of data || []) {
      rows.push([lead.lead_number, lead.name, lead.phone, lead.email, lead.source, lead.stage_key, lead.priority, lead.assigned_to, lead.preferred_location, lead.listing_type, lead.budget_min, lead.budget_max, lead.created_at, lead.next_follow_up_at].map(csvCell));
    }
    if ((data || []).length < pageSize) break;
  }
  const csv = rows.map((row) => row.join(",")).join("\r\n");
  const filename = `leads-${tenant.slug}-${new Date().toISOString().slice(0,10)}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
