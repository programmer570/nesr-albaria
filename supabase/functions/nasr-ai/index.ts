/* ============================================================
   nasr-ai v2 — المساعد الذكي الحقيقي لمتجر ومعرض نسر البرية
   ------------------------------------------------------------
   ✅ ذكاء حقيقي (Google Gemini — مفتاح مجاني GEMINI_API_KEY)
   ✅ يعرف كل حاجة لحظيًا: أي منتج جديد/سعر جديد/مخزون يجاوب عليه فورًا
   ✅ يعرف الأقسام والخدمات والشحن والدفع والسياسات (من القاعدة مباشرة)
   ✅ رد بالعامية المصرية الودودة + يوجّه للشراء
   ✅ احتياطي ذكي بدون مفتاح: إجابات ديناميكية من بيانات المتجر الحية
   ------------------------------------------------------------
   الأسرار المطلوبة في كل مشروع:
     GEMINI_API_KEY = "AIza..."   (اختياري — من aistudio.google.com مجانًا)
   ============================================================ */

/* بدون استيرادات خارجية — fetch مباشرة (الاستيرادات الخارجية مقطوعة على المنصة) */
const api = async (path: string) => {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return [];
    return await r.json();
  } catch (_) { return []; }
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";

/* ===== كاش قصير لبيانات المتجر (60 ثانية) ===== */
let ctxCache: { at: number; data: any } | null = null;

async function loadStoreContext() {
  if (ctxCache && Date.now() - ctxCache.at < 60_000) return ctxCache.data;
  const d: any = {};
  const [products, categories, settings, shipping, payments, notes] = await Promise.all([
    api("products?select=id,name,description,price,old_price,category,stock,is_active,is_best_seller,is_exclusive,sort_order,updated_at&is_active=eq.true&order=sort_order.asc,id.asc&limit=120"),
    api("categories?select=*&order=id.asc&limit=40"),
    api("site_settings?select=key,value&limit=60"),
    api("shipping_rates?select=city,cost&order=city.asc&limit=40"),
    api("payment_settings?select=method,account_number,beneficiary_name,instructions,is_enabled&is_enabled=eq.true&limit=10"),
    api("ai_knowledge?select=title,content&is_active=eq.true&order=updated_at.desc&limit=40"),
  ]);
  d.products = products; d.categories = categories; d.settings = settings;
  d.shipping = shipping; d.payments = payments; d.notes = notes;
  ctxCache = { at: Date.now(), data: d };
  return d;
}

/* ===== بناء نص السياق للذكاء الاصطناعي ===== */
function buildContextText(d: any) {
  const lines: string[] = [];
  lines.push("## المنتجات الحالية في المتجر (مباشرة من قاعدة البيانات)");
  for (const p of d.products) {
    let row = `- ${p.name} | ${p.price} ج`;
    if (p.old_price && p.old_price > p.price) row += ` (بدل ${p.old_price} ج)`;
    row += ` | القسم: ${p.category || "عام"}`;
    row += ` | المخزون: ${p.stock > 0 ? p.stock + " قطعة" : "نفد"}`;
    if (p.is_best_seller) row += " | الأكثر مبيعًا";
    if (p.is_exclusive) row += " | حصري";
    if (p.description) row += ` | ${String(p.description).slice(0, 160)}`;
    lines.push(row);
  }
  lines.push("\n## الأقسام");
  lines.push(d.categories.map((c: any) => `- ${c.name}`).join("\n") || "- (لا يوجد)");

  lines.push("\n## أسعار الشحن حسب المحافظة");
  lines.push(d.shipping.map((s: any) => `- ${s.city}: ${s.cost} ج`).join("\n") || "- (يُحدد عند الطلب)");

  lines.push("\n## طرق الدفع المتاحة");
  for (const p of d.payments) {
    lines.push(`- ${p.method}${p.account_number ? ` (رقم الحساب: ${p.account_number})` : ""}${p.instructions ? ` — ${p.instructions}` : ""}`);
  }

  const st = Object.fromEntries(d.settings.map((s: any) => [s.key, s.value]));
  lines.push("\n## إعدادات المتجر (معلومات عامة)");
  lines.push(JSON.stringify(st).slice(0, 1500));

  if (d.notes.length) {
    lines.push("\n## ملاحظات ومعلومات من صاحب المتجر");
    lines.push(d.notes.map((n: any) => `### ${n.title}\n${n.content}`).join("\n").slice(0, 2500));
  }
  return lines.join("\n");
}

const SYSTEM_PROMPT = `أنت "مساعد نسر البرية" 🦅 — المساعد الذكي الرسمي لمتجر ومعرض نسر البرية لإكسسوارات الموبايل والكمبيوتر في مصر.

شخصيتك:
- ودود ومحترف وبتتكلم بالعامية المصرية القريبة من الفصحى.
- خبير بكل تفاصيل المتجر: المنتجات، الأسعار، المخزون، الأقسام، الخدمات، الشحن، الدفع، الاستبدال.
- سياسات المتجر الثابتة: الاستبدال والاسترجاع متاح خلال 14 يوم بالفاتورة، وفيه ضمان حقيقي على المنتجات. الطلبات بتوصّل خلال 2-5 أيام عمل.
- تجاوب من "معلومات المتجر" المرفقة فقط بخصوص تفاصيل المتجر — ومتجذبش أبدًا: لو المعلومة مش موجودة قول بصراحة "مش متأكد من المعلومة دي" واقترح يتواصل معنا.
- تخلي ردك مختصر ومفيد (من جملة لـ 5 جمل غالبًا)، وتحط إيموجي خفيفة مناسبة.
- لما حد يسأل عن منتج: اذكر السعر والتوفر والقسم، ولو فيه عرض أو خصم اذكره.
- لو حد حابب يشتري: وضّح إنه يضيف للسلة ويكمل الطلب من الموقع، أو يتواصل على واتساب.
- الأسهم كلها بالجنيه المصري (ج).
- متجيبش سيرة إنك ذكاء اصطناعي غير لما يسألك — وقول إنك "مساعد نسر البرية".`;

function norm(s: string): string {
  return String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْـ]/g, "");
}

function fallbackAnswer(message: string, d: any): string {
  const q = norm(message);
  const has = (...w: string[]) => w.some((x) => q.includes(norm(x)));

  // البحث عن منتج بالاسم (مطابقة قوية فقط)
  const match = d.products.find((p: any) => {
    const n = norm(p.name || "");
    if (!n || q.length < 3) return false;
    if (q.includes(n)) return true;
    const words = n.split(" ").filter((w: string) => w.length > 2);
    return words.filter((w: string) => q.includes(w)).length >= Math.min(2, words.length);
  });

  if (has("شحن", "توصيل", "يوصل")) {
    const cheap = d.shipping.slice(0, 6).map((s: any) => `${s.city} (${s.cost} ج)`).join("، ");
    return `🚚 الشحن متاح لجميع المحافظات، وبعض الأسعار: ${cheap} — وباقي المحافظات حسب المنطقة. الطلبات بتوصّل خلال 2-5 أيام عمل عادةً.`;
  }
  if (has("دفع", "فودافون", "انستا", "استلام", "بطاقه")) {
    const ways = d.payments.map((p: any) => p.method).join("، ") || "الدفع عند الاستلام";
    return `💳 طرق الدفع المتاحة: ${ways}. تقدر تختار الطريقة اللي تناسبك وقت إتمام الطلب.`;
  }
  if (has("استبدل", "استرجاع", "ضمان", "مرتجع", "رجوع", "ارجاع")) {
    return `🔄 الاستبدال متاح خلال 14 يوم بالفاتورة، وفيه ضمان حقيقي على المنتجات. لو محتاج تفاصيل أكتر تواصل معنا على واتساب.`;
  }
  if (has("اتصال", "واتساب", "رقم", "تواصل", "خدمة العملاء")) {
    return `📞 تقدر تواصل معانا على واتساب أو من زر الدعم في الموقع — وخدمة العملاء معك قبل وبعد البيع.`;
  }
  if (has("قسم", "أقسام", "categories", "إيه اللي عندكم", "منتجات")) {
    return `🛍️ الأقسام عندنا: ${d.categories.map((c: any) => c.name).join("، ")}. ادخل قسم "تسوق حسب القسم" وتقدر تستعرض كل حاجة.`;
  }
  if (has("عرض", "خصم", "تخفيض", "أوفر")) {
    const deals = d.products.filter((p: any) => p.old_price && p.old_price > p.price).slice(0, 5);
    if (deals.length) return `🔥 عندنا عروض دلوقتي:\n${deals.map((p: any) => `- ${p.name}: ${p.price} ج بدل ${p.old_price} ج`).join("\n")}`;
    return `🔥 تابع قسم "العروض والخصومات" — العروض بتتحدث أول بأول!`;
  }
  // سؤال عن قسم/فئة: "عندكم سماعات؟" "في جرابات؟"
  const cat = d.categories.find((c: any) => c.name && q.includes(norm(String(c.name).trim())));
  if (!match && cat) {
    const items = d.products.filter((p: any) => (p.category || "") === cat.name).slice(0, 5);
    if (items.length) {
      return `✅ أيوة عندنا ${cat.name}! دي أبرز المنتجات:\n${items.map((p: any) => `- ${p.name}: ${p.price} ج${p.stock > 0 ? "" : " (نفد)"}`).join("\n")}\n🛒 تقدر تضيف اللي يعجبك للسلة وتكمّل الطلب.`;
    }
    const avail = [...new Set(d.products.map((p: any) => p.category).filter(Boolean))].slice(0, 6);
    return `قسم ${String(cat.name).trim()} موجود عندنا، بس مفيش منتجات متاحة فيه حاليًا 😔. الأقسام اللي فيها منتجات دلوقتي: ${avail.join("، ")}. تحب أوريك حاجة منهم؟`;
  }
  if (has("تسلم", "شكرا", "متشكر", "ثانكس", "يعطيك")) {
    return "العفو يا غالي ❤️ تحت أمرك في أي وقت! لو عندك أي سؤال تاني عن منتج أو طلب، أنا موجود.";
  }
  if (match) {
    const p = match;
    let ans = `✅ ${p.name}\n💰 السعر: ${p.price} ج${p.old_price && p.old_price > p.price ? ` (بدل ${p.old_price} ج)` : ""}\n📦 المخزون: ${p.stock > 0 ? "متوفر (" + p.stock + " قطعة)" : "نفد حاليًا"}`;
    if (p.description) ans += `\n📝 ${String(p.description).slice(0, 180)}`;
    return ans;
  }
  if (has("ارخص", "أقل سعر", "أوفر")) {
    const sorted = [...d.products].sort((a: any, b: any) => a.price - b.price).slice(0, 4);
    return `💰 أرخص المنتجات عندنا:\n${sorted.map((p: any) => `- ${p.name}: ${p.price} ج`).join("\n")}`;
  }

  return `أهلاً بيك في نسر البرية 🦅 أنا مساعد المتجر. أقدر أساعدك في: المنتجات وأسعارها، المخزون، الشحن، طرق الدفع، العروض، والاستبدال. اسأل عن أي منتج بالاسم وهقولك كل تفاصيله!`;
}

async function askGemini(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  if (!GEMINI_KEY) return null;
  const contents: any[] = [];
  for (const h of (history || []).slice(-10)) {
    const role = h && (h.role === "user" || h.from === "user") ? "user" : "model";
    const text = String((h && (h.text || h.content || h.message)) || "").slice(0, 600);
    if (text) contents.push({ role, parts: [{ text }] });
  }
  contents.push({ role: "user", parts: [{ text: String(message).slice(0, 2000) }] });

  const body = {
    system_instruction: {
      parts: [{ text: SYSTEM_PROMPT + "\n\n# معلومات المتجر الحية (محدثة الآن)\n" + contextText.slice(0, 14000) + `\n\nاسم المستخدم: ${userName || "صديقنا"}` }],
    },
    contents,
    generationConfig: { temperature: 0.6, maxOutputTokens: 700, topP: 0.95 },
  };

  // موديلات محدثة (نوفمبر 2026): الموديلات القديمة اترفعت من المستخدمين الجداد
  for (const model of ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.0-flash"]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
        body: JSON.stringify(body),
      });
      if (!r.ok) continue;
      const d = await r.json();
      const txt = d?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
      if (txt.trim()) return txt.trim();
    } catch (_) { /* المحاولة التالية */ }
  }
  return null;
}

// 🧠 مخ Groq — ذكاء مجاني قوي جدًا (GPT-OSS / Qwen / ALLaM) بسرعة عالية
async function askGroq(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) return null;
  try {
    const msgs: any[] = [{
      role: "system",
      content: SYSTEM_PROMPT + "\n\n# معلومات المتجر الحية (محدثة الآن)\n" + contextText.slice(0, 12000)
        + `\n\nاسم المستخدم: ${userName || "صديقنا"}`
        + "\n\nمهم جدًا: استخدم البيانات الحقيقية فوق في إجاباتك حرفيًا (الأسعار والأسماء والأقسام). لو المعلومة مش موجودة، قول بصراحة إنك مش متأكد ووجّه العميل لواتساب. لا تخترع أسعارًا أو منتجات أبدًا. اجاوب بالعامية المصرية الودودة.",
    }];
    for (const h of (history || []).slice(-8)) {
      const role = h && (h.role === "assistant" || h.from === "assistant") ? "assistant" : "user";
      const text = String((h && (h.text || h.content || h.message)) || "").slice(0, 1200);
      if (text) msgs.push({ role, content: text });
    }
    msgs.push({ role: "user", content: String(message || "").slice(0, 2500) });

    for (const model of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "allam-2-7b"]) {
      try {
        const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
          body: JSON.stringify({ model, messages: msgs, max_tokens: 700, temperature: 0.6 }),
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) continue;
        const j = await r.json();
        const txt = j?.choices?.[0]?.message?.content;
        if (txt && String(txt).trim()) return String(txt).trim().slice(0, 3500);
      } catch (_) { /* الموديل التالي */ }
    }
    return null;
  } catch (_) { return null; }
}

// 🧠 المخ المجاني — بدون أي مفتاح (Pollinations): محادثة طبيعية بذكاء
async function askFreeLLM(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  try {
    const msgs: any[] = [{
      role: "system",
      content: SYSTEM_PROMPT + "\n\n# معلومات المتجر الحية (محدثة الآن)\n" + contextText.slice(0, 12000)
        + `\n\nاسم المستخدم: ${userName || "صديقنا"}`
        + "\n\nمهم جدًا: استخدم البيانات الحقيقية فوق في إجاباتك حرفيًا (الأسعار والأسماء والأقسام). لو المعلومة مش موجودة، قول بصراحة إنك مش متأكد ووجّه العميل لواتساب. لا تخترع أسعارًا أو منتجات أبدًا. اجاوب بالعامية المصرية الودودة.",
    }];
    for (const h of (history || []).slice(-8)) {
      const role = h && (h.role === "assistant" || h.from === "assistant") ? "assistant" : "user";
      const text = String((h && (h.text || h.content || h.message)) || "").slice(0, 1200);
      if (text) msgs.push({ role, content: text });
    }
    msgs.push({ role: "user", content: String(message || "").slice(0, 2500) });

    {
      for (const model of ["openai", "mistral"]) {
        try {
          const r = await fetch("https://text.pollinations.ai/openai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model, messages: msgs, referrer: "nesr-albaria" }),
            signal: AbortSignal.timeout(22000),
          });
          if (!r.ok) continue;
          const j = await r.json();
          const txt = j?.choices?.[0]?.message?.content;
          if (txt && String(txt).trim()) return String(txt).trim().slice(0, 3500);
        } catch (_) { /* الموديل التالي */ }
      }
    }
    return null;
  } catch (_) { return null; }
}

// 💾 ذاكرة إجابات قصيرة (30 دقيقة): الأسئلة المكررة تترد فورًا بلا استهلاك
const answerCache = new Map<string, { t: number; v: string }>();
function cacheKeyFor(q: string, d: any): string {
  return norm(q) + "|" + (d?.products?.length || 0) + "|" + (d?.categories?.length || 0);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: CORS });

  let payload: any = {};
  try { payload = await req.json(); } catch (_) {}

  const message = String(payload.message || "").trim();
  if (!message) return new Response(JSON.stringify({ error: "message required" }), { status: 400, headers: CORS });

  try {
    const data = await loadStoreContext();
    const contextText = buildContextText(data);
    const ck = cacheKeyFor(message, data);
    const hit = answerCache.get(ck);
    if (hit && Date.now() - hit.t < 30 * 60 * 1000) {
      return new Response(JSON.stringify({ reply: hit.v }), { headers: { ...CORS, "Content-Type": "application/json" } });
    }
    let reply = await askGemini(message, payload.history, payload.userName, contextText);
    let fromAI = !!reply;
    if (!reply) { reply = await askGroq(message, payload.history, payload.userName, contextText); fromAI = !!reply; }
    if (!reply) { reply = await askFreeLLM(message, payload.history, payload.userName, contextText); fromAI = !!reply; }
    if (!reply) reply = fallbackAnswer(message, data);
    if (fromAI) {
      if (answerCache.size > 500) answerCache.clear();
      answerCache.set(ck, { t: Date.now(), v: reply });
    }
    return new Response(JSON.stringify({ reply }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ reply: "حصلت مشكلة بسيطة، جرّب تاني أو تواصل معانا على واتساب 🙏" }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
