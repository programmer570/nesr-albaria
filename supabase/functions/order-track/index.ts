/* order-track — تتبّع الطلب للزوار برقم الطلب + رقم الهاتف (بدون تسجيل) */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: any, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let p: any = {}; try { p = await req.json(); } catch (_) {}
  const id = String(p.order_id || "").replace(/[^0-9]/g, "");
  const phone = String(p.phone || "").replace(/[^0-9+]/g, "");
  if (!id || !phone) return json({ error: "missing" }, 400);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${id}&select=id,status,city,created_at,total,notes`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } });
  const rows = await r.json().catch(() => []);
  const o = Array.isArray(rows) ? rows[0] : null;
  if (!o) return json({ error: "not_found" }, 404);
  const oPhone = String(o.notes || "").match(/(?:هاتف|تليفون|موبايل)[:,\s]*([+0-9]{10,15})/);
  const okPhone = oPhone && phone.replace(/[^0-9]/g, "").endsWith(oPhone[1].replace(/[^0-9]/g, "").slice(-9));
  if (!okPhone) return json({ error: "mismatch" }, 403);
  return json({ ok: true, order: { id: o.id, status: o.status, city: o.city, created_at: o.created_at, total: o.total } });
});
