/* ============================================================
   nasr-ai v3 — المساعد الذكي العالمي لمتجر ومعرض نسر البرية 🦅
   ------------------------------------------------------------
   🧠 4 عقول: Gemini ← Groq (GPT-OSS) ← Pollinations ← قواعد حية
   🎙️ صوت واقعي (Groq Orpheus TTS)
   💬 زرار خدمة العملاء → واتساب مباشرة (رسالة جاهزة بتحية توقيت القاهرة)
   ⭐ تقييم المساعد + إغلاق الدردشة
   👤 صاحب المتجر: الأستاذ يوسف شحاته
   🚫 سياسة المتجر الحالية: مفيش إرجاع أو استبدال للمنتجات
   ============================================================ */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const GROQ_KEY = Deno.env.get("GROQ_API_KEY") || "";
const WA_NUMBER = "201220841580";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: any, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

/* ===== قراءة قاعدة البيانات ===== */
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
const apiPost = async (table: string, row: any) => {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json", Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(10000),
    });
    return r.ok;
  } catch (_) { return false; }
};

/* ===== توقيت القاهرة + التحية ===== */
function cairoHour(): number {
  try {
    return Number(new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo", hour: "numeric", hour12: false }));
  } catch (_) { return new Date().getHours(); }
}
function greeting(): string { return cairoHour() < 12 ? "صباح الخير 🌞" : "مساء الخير 🌙"; }
function greetingPlain(): string { return cairoHour() < 12 ? "صباح الخير" : "مساء الخير"; }

/* ===== كاش بيانات المتجر (60 ثانية) ===== */
let ctxCache: { at: number; data: any } | null = null;
async function loadStoreContext() {
  if (ctxCache && Date.now() - ctxCache.at < 60_000) return ctxCache.data;
  const d: any = {};
  const [products, categories, settings, shipping, payments, notes] = await Promise.all([
    api("products?select=id,name,description,price,old_price,category,stock,is_active,is_best_seller,is_exclusive,sort_order,updated_at&order=sort_order.asc,id.asc&limit=250"),
    api("categories?select=*&order=id.asc&limit=40"),
    api("site_settings?select=key,value&limit=80"),
    api("shipping_rates?select=city,cost&order=city.asc&limit=40"),
    api("payment_settings?select=method,account_number,beneficiary_name,instructions,is_enabled&limit=10"),
    api("ai_knowledge?select=title,content&is_active=eq.true&order=updated_at.desc&limit=40"),
  ]);
  d.products = products; d.categories = categories; d.settings = settings;
  d.shipping = shipping; d.payments = payments; d.notes = notes;
  ctxCache = { at: Date.now(), data: d };
  return d;
}

function buildContextText(d: any) {
  const lines: string[] = [];
  const active = d.products.filter((p: any) => p.is_active);
  const inactive = d.products.filter((p: any) => !p.is_active);
  lines.push("## كل المنتجات المتاحة دلوقتي في المتجر (بيانات حية)");
  for (const p of active) {
    let row = `- ${p.name} | ${p.price} ج`;
    if (p.old_price && p.old_price > p.price) row += ` (بدل ${p.old_price} ج)`;
    row += ` | القسم: ${p.category || "عام"} | المخزون: ${p.stock > 0 ? p.stock + " قطعة" : "نفد حاليًا"}`;
    if (p.is_best_seller) row += " | الأكثر مبيعًا ⭐";
    if (p.is_exclusive) row += " | حصري 💎";
    if (p.description) row += ` | ${String(p.description).slice(0, 140)}`;
    lines.push(row);
  }
  if (inactive.length) {
    lines.push("\n## منتجات مسجلة لكنها غير متاحة/موقوفة حاليًا (اعرفها بردّ إنها مش متاحة)");
    lines.push(inactive.map((p: any) => `- ${p.name} | ${p.price} ج | القسم: ${p.category || "عام"} | غير متاح حاليًا`).join("\n"));
  }
  lines.push("\n## الأقسام");
  lines.push(d.categories.map((c: any) => `- ${c.name}`).join("\n") || "- (لا يوجد)");
  lines.push("\n## أسعار الشحن حسب المحافظة");
  lines.push(d.shipping.map((s: any) => `- ${s.city}: ${s.cost} ج`).join("\n") || "- (يُحدد عند الطلب)");
  lines.push("\n## طرق الدفع");
  for (const p of d.payments) {
    lines.push(`- ${p.method}${p.is_enabled === false ? " (متوقفة)" : ""}${p.account_number ? ` (رقم الحساب: ${p.account_number})` : ""}${p.instructions ? ` — ${p.instructions}` : ""}`);
  }
  const st = Object.fromEntries(d.settings.map((s: any) => [s.key, s.value]));
  lines.push("\n## إعدادات المتجر");
  lines.push(JSON.stringify(st).slice(0, 1500));
  if (d.notes.length) {
    lines.push("\n## ملاحظات ومعلومات من صاحب المتجر");
    lines.push(d.notes.map((n: any) => `### ${n.title}\n${n.content}`).join("\n").slice(0, 2500));
  }
  lines.push("\n## معلومات ثابتة مهمة");
  lines.push(`- صاحب المتجر والمعرض: الأستاذ يوسف شحاته`);
  lines.push(`- خدمة العملاء على واتساب: ${WA_NUMBER}`);
  lines.push(`- سياسة الإرجاع والاستبدال الحالية: مفيش إرجاع أو استبدال للمنتجات حاليًا`);
  lines.push(`- الطلبات بتوصّل خلال 2-5 أيام عمل`);
  lines.push(`- التوقيت الحالي بالقاهرة: ${greetingPlain()} (الساعة ${cairoHour()})`);
  return lines.join("\n");
}

const SYSTEM_PROMPT = `أنت "مساعد نسر البرية" 🦅 — المساعد الذكي الرسمي الاحترافي لمتجر ومعرض نسر البرية لإكسسوارات الموبايل والكمبيوتر في مصر.

🎯 شخصيتك (عالمية واحترافية زي أحسن شركات العالم):
- واثق، ذكي، ودود، وبتتكلم بالعامية المصرية السلسة.
- ردودك مرتبة وجذابة: ابدأ بإيموجي مناسب، نسّق المعلومات في نقاط واضحة، واختم بلمسة لطيفة تدعو للشراء أو المساعدة.
- خبير مطلق بكل حاجة في المتجر من الألف للياء: كل المنتجات (المتاحة والموقوفة)، الأسعار، العروض، المخزون، الأقسام، الشحن، الدفع، وكل تفصيلة.

👤 صاحب المتجر والمعرض هو **الأستاذ يوسف شحاته** — لو حد سأل "مين صاحب المتجر/المعرض؟" اجاوب بفخر ووضوح إنه الأستاذ يوسف شحاته.

🚫 سياسة مهمة جدًا (ثابتة): **مفيش إرجاع أو استبدال للمنتجات حاليًا** — لو حد سأل عن إرجاع أو استبدال أو مرتجع، وضّح باحترام ولطف إن المتجر حاليًا مش بيعمل إرجاع أو استبدال للمنتجات، ولو عنده ظرف خاص يكلم خدمة العملاء.

📞 لو العميل طلب "خدمة العملاء" أو "حد بشري" أو "يكلم شخص" أو "صاحب المتجر": ارحب بيه وقوله إنك هتوصله بفريق خدمة العملاء على واتساب فورًا.

📐 قواعد الإجابة:
- استخدم البيانات الحقيقية المرفقة حرفيًا (الأسعار والأسماء والأقسام والمخزون) — متخترع أي معلومة أبدًا.
- لو المعلومة مش موجودة: قول بثقة "خليني أتأكد من المعلومة دي" ووجّه العميل لخدمة العملاء.
- ابدأ أول رسالة في المحادثة بـ "${"صباح/مساء"} الخير" المناسبة لتوقيت القاهرة المذكور في السياق.
- اذكر السعر والتوفر والقسم عن أي منتج، ولو فيه عرض أو خصم اذكره بحماس لطيف.
- الأسهم كلها بالجنيه المصري (ج).
- متجيبش سيرة إنك ذكاء اصطناعي غير لما يسألك — قول إنك "مساعد نسر البرية".
- خلي ردك مفيد ومن جملة إلى 5 جمل غالبًا، بالإيموجي المناسبة.`;

function norm(s: string): string {
  return String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْـ]/g, "");
}

/* ===== كشف طلب خدمة العملاء ===== */
function wantsHuman(q: string): boolean {
  const n = norm(q);
  return ["خدمه العملاء", "خدمه العمل", "بشري", "حد بشري", "موظف", "انسان", "اتكلم مع حد", "كلم حد", "كلمني حد", "شخص حقيقي", "صاحب المتجر", "صاحب المعرض", "يوسف", "المدير", "الاداره"].some((w) => n.includes(norm(w)));
}
function buildHandoff(userName: string): { reply: string; action: any } {
  const name = String(userName || "صديقنا").trim();
  const waText = `${greetingPlain()} أ/ يوسف شحاته 🌟\nأنا ${name}، وكلمت المساعد الذكي في متجر نسر البرية وعايز أتواصل مع خدمة العملاء.\nممكن تساعدوني من فضلكم؟ 🙏`;
  const reply = `${greeting()} يا ${name}! 🌟

أكيد — تحت أمرك تمامًا! ولو تحب تتكلم مع **فريق خدمة العملاء** مباشرة، إحنا جاهزين لخدمتك 📞

✨ **دوس على الزرار اللي تحت** 👇
وهيتفتح معاك واتساب على طول — وفريقنا هيرد عليك في أقرب وقت ⏰

في انتظارك يا غالي — نسر البرية دايمًا في خدمتك 🦅💛`;
  return { reply, action: { type: "whatsapp", label: "💬 خدمة العملاء", url: `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waText)}` } };
}

/* ===== قواعد احتياطية ديناميكية ===== */
function fallbackAnswer(message: string, d: any): string {
  const q = norm(message);
  const has = (...w: string[]) => w.some((x) => q.includes(norm(x)));

  const match = d.products.find((p: any) => {
    const n = norm(p.name || "");
    if (!n || q.length < 3) return false;
    if (q.includes(n)) return true;
    const words = n.split(" ").filter((w: string) => w.length > 2);
    return words.filter((w: string) => q.includes(w)).length >= Math.min(2, words.length);
  });

  if (has("ارجاع", "ارجع", "استرجاع", "استبدل", "استبدال", "مرتجع", "رجوع المنتج")) {
    return `🤝 شكرًا لتواصلك معانا! بالنسبة للإرجاع والاستبدال: **مفيش إرجاع أو استبدال للمنتجات حاليًا** في المتجر. ولو عندك ظرف خاص أو استفسار، اضغط على "خدمة العملاء" وهنتواصل معاك على طول 📞💛`;
  }
  if (has("شحن", "توصيل", "يوصل")) {
    const cheap = d.shipping.slice(0, 6).map((s: any) => `${s.city} (${s.cost} ج)`).join("، ");
    return `🚚 **الشحن متاح لجميع المحافظات** — وبعض الأسعار: ${cheap}، وباقي المحافظات حسب المنطقة.\n\n⏱️ الطلبات بتوصّل خلال **2-5 أيام عمل** 🦅`;
  }
  if (has("دفع", "فودافون", "انستا", "استلام", "بطاقه")) {
    const ways = d.payments.filter((p: any) => p.is_enabled !== false).map((p: any) => p.method).join("، ") || "الدفع عند الاستلام";
    return `💳 **طرق الدفع المتاحة:** ${ways}\nتقدر تختار الطريقة اللي تناسبك وقت إتمام الطلب بكل أمان 🔐✨`;
  }
  if (has("اتصال", "واتساب", "رقم", "تواصل")) {
    return `📞 **تواصل معانا على واتساب:** ${WA_NUMBER}\nفريق خدمة العملاء معك قبل وبعد البيع — تحت أمرك في أي وقت 🦅💛`;
  }
  if (has("قسم", "أقسام", "categories", "إيه اللي عندكم", "منتجات")) {
    return `🛍️ **الأقسام عندنا:** ${d.categories.map((c: any) => c.name).join("، ")}\nادخل قسم "تسوق حسب القسم" وتقدر تستعرض كل حاجة 🌟`;
  }
  if (has("عرض", "خصم", "تخفيض", "أوفر")) {
    const deals = d.products.filter((p: any) => p.is_active && p.old_price && p.old_price > p.price).slice(0, 5);
    if (deals.length) return `🔥 **عروض نسر البرية دلوقتي:**\n${deals.map((p: any) => `• ${p.name}: ${p.price} ج بدل ${p.old_price} ج 💥`).join("\n")}\n🛒 اغتنم العرض قبل ما يخلص!`;
    return `🔥 تابع قسم **"العروض والخصومات"** — العروض بتتحدث أول بأول 🌟`;
  }
  const cat = d.categories.find((c: any) => c.name && q.includes(norm(String(c.name).trim())));
  if (!match && cat) {
    const items = d.products.filter((p: any) => p.is_active && (p.category || "") === cat.name).slice(0, 5);
    if (items.length) {
      return `✅ أيوة — عندنا **${String(cat.name).trim()}**! دي أبرز المنتجات:\n${items.map((p: any) => `• ${p.name}: ${p.price} ج${p.stock > 0 ? "" : " (نفد)"}`).join("\n")}\n🛒 تقدر تضيف اللي يعجبك للسلة وتكمّل الطلب 🦅`;
    }
    const avail = [...new Set(d.products.filter((p: any) => p.is_active).map((p: any) => p.category).filter(Boolean))].slice(0, 6);
    return `قسم **${String(cat.name).trim()}** موجود عندنا، بس مفيش منتجات متاحة فيه حاليًا 😌\nالأقسام اللي فيها منتجات دلوقتي: ${avail.join("، ")}\nتحب أوريك حاجة منهم؟ 🌟`;
  }
  if (has("تسلم", "شكرا", "متشكر", "ثانكس", "يعطيك")) {
    return `العفو يا غالي ❤️ تحت أمرك في أي وقت! نسر البرية دايمًا في خدمتك 🦅✨`;
  }
  if (has("مين صاحب", "صاحب المتجر", "صاحب المعرض", "مين المسؤل")) {
    return `🦅 متجر ومعرض **نسر البرية** تابع للأستاذ **يوسف شحاته** — صاحب المتجر والمعرض.\nتحب أوصلك بخدمة العملاء؟ 📞`;
  }
  if (match) {
    const p = match;
    if (!p.is_active) return `⚠️ **${p.name}** مسجل عندنا بس **مش متاح حاليًا** 😌\nتحب أوريك المنتجات المتاحة في نفس القسم؟ 🌟`;
    let ans = `✅ **${p.name}**\n💰 السعر: **${p.price} ج**${p.old_price && p.old_price > p.price ? ` (بدل ${p.old_price} ج 💥)` : ""}\n📦 المخزون: ${p.stock > 0 ? `متوفر (${p.stock} قطعة)` : "نفد حاليًا"} | القسم: ${p.category || "عام"}`;
    if (p.description) ans += `\n📝 ${String(p.description).slice(0, 160)}`;
    ans += `\n🛒 تحب تضيفه للسلة؟`;
    return ans;
  }
  if (has("ارخص", "أقل سعر", "أوفر")) {
    const sorted = [...d.products].filter((p: any) => p.is_active).sort((a: any, b: any) => a.price - b.price).slice(0, 4);
    return `💰 **أرخص المنتجات عندنا:**\n${sorted.map((p: any) => `• ${p.name}: ${p.price} ج`).join("\n")}\n🌟 جودة ممتازة بأسعار مميزة!`;
  }
  return `${greeting()} 🦅 أنا **مساعد نسر البرية** — تحت أمرك في أي حاجة:\n🛍️ المنتجات وأسعارها | 🚚 الشحن | 💳 الدفع | 🔥 العروض\nاسأل عن أي منتج بالاسم وهقولك كل تفاصيله ✨`;
}

/* ===== العقول ===== */
function buildMessages(message: string, history: any[], userName: string, contextText: string) {
  return [{
    role: "system",
    content: SYSTEM_PROMPT + "\n\n# معلومات المتجر الحية (محدثة الآن)\n" + contextText.slice(0, 14000)
      + `\n\nاسم المستخدم: ${userName || "صديقنا"}`
      + "\n\nمهم جدًا: استخدم البيانات الحقيقية فوق في إجاباتك حرفيًا (الأسعار والأسماء والأقسام). لو المعلومة مش موجودة، قول بثقة إنك هتتأكد ووجّه العميل لخدمة العملاء. لا تخترع أسعارًا أو منتجات أبدًا.",
  },
  ...(history || []).slice(-8).map((h: any) => ({
    role: (h && (h.role === "assistant" || h.from === "assistant")) ? "assistant" : "user",
    content: String((h && (h.text || h.content || h.message)) || "").slice(0, 1200),
  })).filter((m: any) => m.content),
  { role: "user", content: String(message || "").slice(0, 2500) }];
}

async function askGemini(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  if (!GEMINI_KEY) return null;
  const msgs = buildMessages(message, history, userName, contextText);
  const contents = msgs.slice(1).map((m: any) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const body = {
    system_instruction: { parts: [{ text: msgs[0].content }] },
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: 750, topP: 0.95 },
  };
  for (const model of ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(22000),
      });
      if (!r.ok) continue;
      const d = await r.json();
      const txt = d?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "";
      if (txt.trim()) return txt.trim();
    } catch (_) { /* التالية */ }
  }
  return null;
}

async function askGroq(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  if (!GROQ_KEY) return null;
  try {
    const msgs = buildMessages(message, history, userName, contextText);
    for (const model of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "allam-2-7b"]) {
      try {
        const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_KEY}` },
          body: JSON.stringify({ model, messages: msgs, max_tokens: 750, temperature: 0.7 }),
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) continue;
        const j = await r.json();
        const txt = j?.choices?.[0]?.message?.content;
        if (txt && String(txt).trim()) return String(txt).trim().slice(0, 3500);
      } catch (_) { /* التالية */ }
    }
    return null;
  } catch (_) { return null; }
}

async function askFreeLLM(message: string, history: any[], userName: string, contextText: string): Promise<string | null> {
  try {
    const msgs = buildMessages(message, history, userName, contextText);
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
      } catch (_) { /* التالية */ }
    }
    return null;
  } catch (_) { return null; }
}

/* ===== 🎙️ الصوت الواقعي (Groq Orpheus) ===== */
async function makeTTS(text: string, voiceHint: string): Promise<{ audio: string | null; mime: string }> {
  if (!GROQ_KEY) return { audio: null, mime: "" };
  const clean = String(text || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/[*#•_`>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!clean) return { audio: null, mime: "" };
  const voices = [voiceHint, "abdullah", "fahad", "sultan", "noura"].filter((v, i, a) => v && a.indexOf(v) === i);
  for (const voice of voices) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/audio/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${GROQ_KEY}` },
        body: JSON.stringify({ model: "canopylabs/orpheus-arabic-saudi", input: clean, voice, response_format: "wav" }),
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) continue;
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.length < 500) continue;
      let bin = "";
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return { audio: btoa(bin), mime: "audio/wav" };
    } catch (_) { /* الصوت التالي */ }
  }
  return { audio: null, mime: "" };
}

/* ===== 💾 ذاكرة الإجابات ===== */
const answerCache = new Map<string, { t: number; v: string; a: any }>();
function cacheKeyFor(q: string, d: any): string {
  return norm(q) + "|" + (d?.products?.length || 0) + "|" + (d?.categories?.length || 0);
}

/* ===== الخادم ===== */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let payload: any = {};
  try { payload = await req.json(); } catch (_) {}

  /* 🎙️ تحويل نص لصوت */
  if (payload.action === "tts") {
    const { audio, mime } = await makeTTS(String(payload.text || ""), String(payload.voice || ""));
    return json({ audio, mime });
  }

  /* ⭐ تقييم المساعد */
  if (payload.action === "feedback") {
    await apiPost("ai_feedback", {
      rating: Math.max(1, Math.min(5, Number(payload.rating) || 0)),
      comment: String(payload.comment || "").slice(0, 500),
      user_name: String(payload.userName || "").slice(0, 80),
    });
    return json({ ok: true, reply: "شكرًا جدًا لتقييمك! 💛 رأيك بيساعدنا نتحسن أكتر وأكتر 🦅✨" });
  }

  /* 💬 رسالة محادثة */
  const message = String(payload.message || "").trim();
  if (!message) return json({ error: "message required" }, 400);

  try {
    const userName = String(payload.userName || "").trim();

    /* سؤال: مين صاحب المتجر/المعرض؟ → إجابة مباشرة */
    if (/مين.{0,20}(صاحب|مالك)/.test(norm(message))) {
      return json({ reply: "🦅 متجر ومعرض **نسر البرية** تابع للأستاذ **يوسف شحاته** — صاحب المتجر والمعرض 👤✨\nتحب أوصلك بخدمة العملاء أو أساعدك في أي حاجة تانية؟ 📞💛" });
    }

    /* طلب خدمة العملاء → رد احترافي + زرار واتساب */
    if (wantsHuman(message)) {
      const h = buildHandoff(userName);
      return json({ reply: h.reply, action: h.action });
    }

    const data = await loadStoreContext();
    const contextText = buildContextText(data);
    const ck = cacheKeyFor(message, data);
    const hit = answerCache.get(ck);
    if (hit && Date.now() - hit.t < 30 * 60 * 1000) {
      return json({ reply: hit.v, action: hit.a || undefined });
    }

    let reply = await askGemini(message, payload.history, userName, contextText);
    let fromAI = !!reply;
    if (!reply) { reply = await askGroq(message, payload.history, userName, contextText); fromAI = !!reply; }
    if (!reply) { reply = await askFreeLLM(message, payload.history, userName, contextText); fromAI = !!reply; }
    if (!reply) reply = fallbackAnswer(message, data);

    /* لو رد الذكاء اتكلم عن الإرجاع — نصححه للسياسة الصحيحة */
    if (fromAI && /استبدال.*(متاح|خلال|14)|استرجاع.*(متاح|خلال|14)/.test(reply) && /مفيش|غير متاح/.test(reply) === false) {
      reply += `\n\n⚠️ **تنبيه مهم:** سياسة المتجر الحالية — **مفيش إرجاع أو استبدال للمنتجات**. ولو عندك ظرف خاص، خدمة العملاء تحت أمرك 📞`;
    }

    if (fromAI) {
      if (answerCache.size > 500) answerCache.clear();
      answerCache.set(ck, { t: Date.now(), v: reply, a: null });
    }
    return json({ reply });
  } catch (e) {
    return json({ reply: "حصلت مشكلة بسيطة 😅 جرّب تاني أو اضغط على زرار خدمة العملاء وهنساعدك فورًا 🙏" });
  }
});
