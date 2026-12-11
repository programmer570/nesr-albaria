/* ============================================================
   phone-auth — تسجيل حسابات برقم الموبايل (بدون SMS — مجاني)
   ------------------------------------------------------------
   POST {action:"register", phone:"01xxxxxxxxx", password, name}
   POST {action:"check",    phone}
   ينشئ مستخدم حقيقي في Supabase Auth بحقل phone مؤكد مباشرة
   (phone_confirm:true — بدون أي مزود SMS مدفوع)
   ============================================================ */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: any, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

function normPhone(v: string): string | null {
  let d = String(v || "").replace(/[^0-9+]/g, "");
  if (d.startsWith("+20")) d = "0" + d.slice(3);
  else if (d.startsWith("0020")) d = "0" + d.slice(4);
  else if (d.startsWith("20")) d = "0" + d.slice(2);
  else if (/^1[0125][0-9]{8}$/.test(d)) d = "0" + d;
  return /^01[0125][0-9]{8}$/.test(d) ? d : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let p: any = {};
  try { p = await req.json(); } catch (_) {}

  const phone = normPhone(p.phone || "");
  if (!phone) return json({ error: "invalid_phone" }, 400);

  if (p.action === "check") {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "GET", headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    });
    return json({ ok: true });
  }

  if (p.action === "register") {
    const password = String(p.password || "");
    const name = String(p.name || "").trim().slice(0, 60);
    if (password.length < 6) return json({ error: "weak_password" }, 400);
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        password,
        phone_confirm: true,
        user_metadata: { full_name: name, phone_number: phone },
        app_metadata: { provider: "phone", providers: ["phone"] },
      }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return json({ ok: true, phone });
    const msg = String(d?.msg || d?.message || "");
    if (r.status === 422 && /already|exists/i.test(msg)) return json({ error: "exists" }, 409);
    return json({ error: "server", detail: msg.slice(0, 120) }, 500);
  }
  return json({ error: "unknown_action" }, 400);
});
