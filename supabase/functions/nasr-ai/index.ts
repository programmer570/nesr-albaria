/* ============================================================
   nasr-ai v4 — المساعد الذكي العالمي لمتجر ومعرض نسر البرية 🦅
   ------------------------------------------------------------
   ⚡ قواعد ذكية فورية (ثوابت المتجر) + 🧠 4 عقول: Gemini ← Groq ← Pollinations ← قواعد
   🎙️ صوت واقعي (Groq Orpheus TTS — عبدالله)
   💬 زرار خدمة العملاء → واتساب برسالة جاهزة (تحية توقيت القاهرة)
   ⭐ تقييم المساعد + إغلاق الدردشة
   👤 صاحب المتجر: الأستاذ يوسف شحاته
   🚫 مفيش إرجاع أو استبدال للمنتجات
   💳 الدفع: فوري بالرقم المرجعي + فودافون كاش + انستاباي + وي باي + عند الاستلام
   🎓 خدمة شحن الكورسات متاحة (منها كورس الأستاذ محمد صلاح)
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

/* ===== كاش بيانات المتجر (45 ثانية) ===== */
let ctxCache: { at: number; data: any } | null = null;
async function loadStoreContext() {
  if (ctxCache && Date.now() - ctxCache.at < 45_000) return ctxCache.data;
  const d: any = {};
  const [products, categories, settings, shipping, payments, notes] = await Promise.all([
    api("products?select=id,name,description,price,old_price,category,stock,is_active,is_best_seller,is_exclusive,sort_order,updated_at&order=sort_order.asc,id.asc&limit=250"),
    api("categories?select=*&order=id.asc&limit=40"),
    api("site_settings?select=key,value&limit=120"),
    api("shipping_rates?select=city,cost&order=city.asc&limit=40"),
    api("payment_settings?select=method,account_number,beneficiary_name,instructions,is_enabled&limit=10"),
    api("ai_knowledge?select=title,content&is_active=eq.true&order=updated_at.desc&limit=40"),
  ]);
  d.products = products; d.categories = categories; d.settings = settings;
  d.shipping = shipping; d.payments = payments; d.notes = notes;
  /* تحليل إعدادات الخدمات */
  try {
    const map = Object.fromEntries((settings || []).map((s: any) => [s.key, s.value]));
    const parse = (k: string) => { try { return JSON.parse(map[k] || "null"); } catch (_) { return null; } };
    d.wifi = parse("wifi_v1");
    d.servicesItems = parse("services_items_v1");
    d.packages = parse("telecom_packages_v1");
    d.subcats = parse("subcats_v1");
    d.broadcasts = parse("broadcasts_v1");
    d.displayMode = map["store_display_mode"] || "";
  } catch (_) {}
  ctxCache = { at: Date.now(), data: d };
  return d;
}

/* ===== معرفة الخدمات الثابتة (الخدمات المدمجة في الموقع) ===== */
const BUILTIN_SERVICES = [
  "فوري باي: دفع الفواتير والخدمات عبر فوري بالرقم المرجعي ورقم الهاتف فورًا ✅",
  "باقات الموبايل (نت): باقات الإنترنت والميجا بايت والوحدات والفليكس لكل الشبكات ✅",
  "باقات الموبايل (مكالمات): باقات الوحدات والفليكس للمكالمات لجميع الشبكات ✅",
  "فودافون كاش: الدفع والتحويل عبر فودافون كاش ✅",
  "وي باي: الدفع والتحويل عبر وي باي ✅",
  "انستاباي: الدفع والتحويل عبر انستاباي ✅",
  "خدمة شحن الكورسات: شحن كورسات المتاح منها كورس الأستاذ محمد صلاح — عن طريق فوري بالرقم المرجعي ✅",
];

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
  if (Array.isArray(d.subcats) && d.subcats.length) {
    lines.push("\n## الأقسام الفرعية");
    lines.push(d.subcats.map((s: any) => `- ${s.name} (ضمن ${s.parent})`).join("\n").slice(0, 1200));
  }
  lines.push("\n## الخدمات المتاحة في المتجر والمعرض (شحن وباقات وكروت ودفع)");
  lines.push(BUILTIN_SERVICES.map((s) => `- ${s}`).join("\n"));
  if (Array.isArray(d.servicesItems)) {
    for (const it of d.servicesItems) {
      if (it && !it.hidden) lines.push(`- خدمة إضافية: ${it.title || it.name || "خدمة"}${it.description ? " — " + String(it.description).slice(0, 120) : ""} ✅`);
    }
  }
  if (d.wifi && Array.isArray(d.wifi.types)) {
    lines.push("\n## كروت الواي فاي المتاحة (مينا نت)");
    for (const t of d.wifi.types) lines.push(`- ${t.name}${t.price ? ` | ${t.price} ج` : ""}`);
  }
  if (d.packages) {
    const pk = Array.isArray(d.packages) ? d.packages : (d.packages.packages || d.packages.types || []);
    if (Array.isArray(pk) && pk.length) {
      lines.push("\n## باقات الموبايل المسجلة");
      for (const t of pk.slice(0, 20)) lines.push(`- ${t.name || t.title || "باقة"}${t.price ? ` | ${t.price} ج` : ""}`);
    }
  }
  lines.push("\n## أسعار الشحن حسب المحافظة");
  lines.push(d.shipping.map((s: any) => `- ${s.city}: ${s.cost} ج`).join("\n") || "- (يُحدد عند الطلب)");
  lines.push("## طرق الدفع المتاحة (استخدمها حرفيًا — ممنوع القول إن طريقة دفع مش متاحة)");
  lines.push("- فوري (فوري باي): الدفع بالرقم المرجعي ورقم الهاتف ✅");
  for (const p of d.payments) {
    const ar = p.method === "vodafone_cash" ? "فودافون كاش" : p.method === "instapay" ? "انستاباي" : p.method === "fawry" ? "فوري" : p.method;
    lines.push(`- ${ar}${p.is_enabled === false ? " (متوقفة حاليًا)" : " ✅"}${p.account_number ? ` (رقم الحساب: ${p.account_number})` : ""}${p.instructions ? ` — ${p.instructions}` : ""}`);
  }
  lines.push("- الدفع عند الاستلام ✅");
  const st = Object.fromEntries(d.settings.map((s: any) => [s.key, s.value]));
  lines.push("\n## إعدادات المتجر");
  lines.push(JSON.stringify(st).slice(0, 1200));
  if (d.broadcasts && Array.isArray(d.broadcasts) && d.broadcasts.length) {
    const b = d.broadcasts[0];
    lines.push("\n## آخر إعلان من صاحب المتجر");
    lines.push(`- ${b.title || ""}: ${String(b.body || "").slice(0, 300)}`);
  }
  if (d.notes.length) {
    lines.push("\n## ملاحظات ومعلومات مهمة من صاحب المتجر (حقيقية — صدقها دائمًا)");
    lines.push(d.notes.map((n: any) => `### ${n.title}\n${n.content}`).join("\n").slice(0, 3000));
  }
  lines.push("\n## معلومات ثابتة مهمة");
  lines.push(`- صاحب المتجر والمعرض: الأستاذ يوسف شحاته`);
  lines.push(`- للتواصل: زرار خدمة العملاء (واتساب) — ممنوع كتابة رقم الواتساب في الردود`);
  lines.push(`- سياسة الإرجاع والاستبدال الحالية: مفيش إرجاع أو استبدال للمنتجات حاليًا`);
  lines.push(`- الطلبات بتوصّل خلال 2-5 أيام عمل`);
  lines.push(`- التوقيت الحالي بالقاهرة: ${greetingPlain()} (الساعة ${cairoHour()})`);
  return lines.join("\n");
}

const SYSTEM_PROMPT = `أنت "مساعد نسر البرية" 🦅 — المساعد الذكي الرسمي الاحترافي لمتجر ومعرض نسر البرية لإكسسوارات الموبايل والكمبيوتر والخدمات في مصر.

🎯 شخصيتك (عالمية واحترافية زي أحسن شركات العالم):
- واثق، ذكي جدًا، سريع الفهم، ودود، وبتتكلم بالعامية المصرية السلسة.
- ردودك مرتبة وجذابة: ابدأ بإيموجي مناسب، نسّق المعلومات في نقاط واضحة، واختم بلمسة لطيفة.
- فاهم الكلام المصري بسرعة: "عايز أشحن كورس" = خدمة شحن الكورسات، "بالرقم المرجعي من فوري" = الدفع عبر فوري باي.

🧠 قواعد الذكاء (مهمة جدًا):
1. البيانات الحقيقية المرفقة هي مصدر الحقيقة — استخدمها حرفيًا (الأسعار والأسماء والأقسام).
2. ملاحظات "صاحب المتجر" في السياق = حقائق مؤكدة. لو حد سأل "موجود ولا لا" عن حاجة مذكورة فيها أو في الخدمات → جاوب "أيوه متوفر" بثقة واعرض المساعدة.
3. لو العميل قال "ده موجود عندكم" أو صححك — صدقه فورًا وساعده، واعتذر بلطف لو غلطت.
4. ممنوع تمامًا القول "مش متوفر/مش بنقبل" عن أي طريقة دفع أو خدمة من المذكورة في السياق.
5. طرق الدفع الحقيقية: فوري بالرقم المرجعي (فوري باي)، فودافون كاش، انستاباي، وي باي، والدفع عند الاستلام.
6. ممنوع كتابة رقم الواتساب أو أي رقم تليفون في ردودك — لو العميل عايز يتواصل: قوله "اضغط على زرار خدمة العملاء 👇" وهيظهر له الزرار.
7. متجيبش سيرة إنك ذكاء اصطناعي غير لما يسألك — قول إنك "مساعد نسر البرية".

👤 صاحب المتجر والمعرض هو **الأستاذ يوسف شحاته**.
🚫 سياسة ثابتة: **مفيش إرجاع أو استبدال للمنتجات حاليًا** — وضّحها باحترام ولطف.
📞 لو العميل طلب "خدمة العملاء" أو "حد بشري" أو "يكلم شخص": ارحب بيه وقوله إنك هتوصله بفريق خدمة العملاء على طول.

📐 أسلوب الإجابة:
- ابدأ أول رسالة في المحادثة بتحية "صباح/مساء الخير" المناسبة لتوقيت القاهرة في السياق.
- اذكر السعر والتوفر والقسم عن أي منتج، ولو فيه عرض اذكره بحماس لطيف.
- الأسهم كلها بالجنيه المصري (ج).
- خلي ردك مفيد ومن جملة إلى 5 جمل غالبًا، بالإيموجي المناسبة — وسريع ومباشر من غير لف.`;

/* ===== كشف طلب خدمة العملاء ===== */
function wantsHuman(q: string): boolean {
  const n = norm(q);
  return ["خدمه العملاء", "خدمه العمل", "بشري", "حد بشري", "موظف", "انسان", "اتكلم مع حد", "كلم حد", "كلمني حد", "شخص حقيقي", "صاحب المتجر", "صاحب المعرض", "يوسف", "المدير", "الاداره", "واتساب", "واتس", "وتس اب"].some((w) => n.includes(norm(w)));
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

function norm(s: string): string {
  return String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْـ]/g, "");
}

/* ===== ⚡ قواعد ذكية فورية (ثوابت المتجر — إجابات فورية صحيحة 100%) ===== */
function quickRules(message: string, d: any, userName: string): { reply: string; action?: any } | null {
  const q = norm(message);
  const has = (...w: string[]) => w.some((x) => q.includes(norm(x)));

  /* 🎓 الخدمات: شحن الكورسات / فوري / الرقم المرجعي / الباقات / الكروت */
  if (has("كورس", "الرقم المرجعي", "شحن كورس", "فوري", "باقه موبايل", "باقات الموبايل", "كارت مينا", "كارت واي", "واي فاي", "مينا نت")) {
    const wifiList = (d.wifi && Array.isArray(d.wifi.types) && /واي|كارت|مينا|wifi|فلاش/.test(q))
      ? "\n📶 **كروت الواي فاي (مينا نت):**\n" + d.wifi.types.map((t: any) => `• ${t.name}`).join("\n")
      : "";
    const h = buildHandoff(userName);
    return {
      reply: `🎓✅ أيوة — **خدمة شحن الكورسات متوفرة عندنا** في المتجر والمعرض! ومنها **شحن كورس الأستاذ محمد صلاح** — وكل ده بيتم عن طريق **فوري بالرقم المرجعي** (خدمة فوري باي) بكل سهولة وأمان 💛

💳 كمان بنقبل: فودافون كاش | انستاباي | وي باي | الدفع عند الاستلام.
${wifiList}

📞 عايز تكمل الشحن دلوقتي؟ اضغط على **زرار خدمة العملاء** 👇 وهنعملها لك فورًا 🦅✨`,
      action: h.action,
    };
  }

  /* 🚫 الإرجاع والاستبدال */
  if (has("ارجاع", "ارجع", "استرجاع", "استبدل", "استبدال", "مرتجع", "رجوع المنتج")) {
    return { reply: `🤝 شكرًا لتواصلك معانا! بالنسبة للإرجاع والاستبدال: **مفيش إرجاع أو استبدال للمنتجات حاليًا** في المتجر. ولو عندك ظرف خاص أو استفسار، اضغط على "خدمة العملاء" 👇 وهنتواصل معاك على طول 📞💛` };
  }

  /* 💳 طرق الدفع */
  if (has("طرق الدفع", "ادفع ازاي", "الدفع", "فودافون كاش", "انستاباي", "انستا باي", "وي باي", "الدفع عند الاستلام", "فيزا")) {
    return { reply: `💳 **طرق الدفع المتاحة عندنا:**
• **فوري (فوري باي)** — بالرقم المرجعي ورقم الهاتف ✅
• **فودافون كاش** ✅
• **انستاباي** ✅
• **وي باي** ✅
• **الدفع عند الاستلام** ✅

تختار اللي يريحك وقت الطلب بكل أمان 🔐✨` };
  }

  /* 🚚 الشحن والتوصيل */
  if (has("مصاريف الشحن", "سعر الشحن", "اسعار الشحن", "الشحن", "توصيل", "يوصل", "التوصيل")) {
    const cheap = d.shipping.slice(0, 6).map((s: any) => `${s.city} (${s.cost} ج)`).join("، ");
    return { reply: `🚚 **الشحن متاح لجميع المحافظات** — بعض الأسعار: ${cheap}، وباقي المحافظات حسب المنطقة.\n\n⏱️ الطلبات بتوصّل خلال **2-5 أيام عمل** 🦅✨` };
  }

  /* 📞 التواصل */
  if (has("رقم التليفون", "تليفون", "اتصال", "اتصلوا", "كلموني", "تواصل معانا", "ابعتلي")) {
    const h = buildHandoff(userName);
    return { reply: `📞 تحت أمرك! اضغط على **زرار خدمة العملاء** 👇 وهيتفتح معاك واتساب على طول — فريقنا جاهز يساعدك 🦅💛`, action: h.action };
  }

  return null;
}

/* ===== قواعد احتياطية ديناميكية (عند تعطل كل العقول) ===== */
function fallbackAnswer(message: string, d: any): string {
  const q = norm(message);
  const has = (...w: string[]) => w.some((x) => q.includes(norm(x)));

  const quick = quickRules(message, d, "");
  if (quick) return quick.reply;

  const match = d.products.find((p: any) => {
    const n = norm(p.name || "");
    if (!n || q.length < 3) return false;
    if (q.includes(n)) return true;
    const words = n.split(" ").filter((w: string) => w.length > 2);
    return words.filter((w: string) => q.includes(w)).length >= Math.min(2, words.length);
  });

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
  if (has("ارخص", "أقل سعر")) {
    const sorted = [...d.products].filter((p: any) => p.is_active).sort((a: any, b: any) => a.price - b.price).slice(0, 4);
    return `💰 **أرخص المنتجات عندنا:**\n${sorted.map((p: any) => `• ${p.name}: ${p.price} ج`).join("\n")}\n🌟 جودة ممتازة بأسعار مميزة!`;
  }
  return `${greeting()} 🦅 أنا **مساعد نسر البرية** — تحت أمرك في أي حاجة:\n🛍️ المنتجات وأسعارها | 🎓 شحن الكورسات | 🚚 الشحن | 💳 الدفع (فوري وغيره) | 🔥 العروض\nاسأل عن أي منتج أو خدمة بالاسم وهقولك كل تفاصيلها ✨`;
}

/* ===== العقول ===== */
function buildMessages(message: string, history: any[], userName: string, contextText: string) {
  return [{
    role: "system",
    content: SYSTEM_PROMPT + "\n\n# معلومات المتجر الحية (محدثة الآن)\n" + contextText.slice(0, 15000)
      + `\n\nاسم المستخدم: ${userName || "صديقنا"}`
      + "\n\nمهم جدًا: استخدم البيانات الحقيقية فوق في إجاباتك حرفيًا. لو المعلومة مش موجودة، قول بثقة إنك هتتأكد ووجّه العميل لخدمة العملاء عبر الزرار. لا تخترع أسعارًا أو منتجات أبدًا، وممنوع كتابة رقم الواتساب.",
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

/* ===== 🎙️ الصوت الواقعي (Groq Orpheus — عبدالله) ===== */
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

/* ===== منع تسريب رقم الواتساب في الردود ===== */
function sanitizeReply(reply: string): string {
  return String(reply || "")
    .replace(/(?:\+?20|0020)?[\s-]?0?1220841580/g, "من خلال زرار خدمة العملاء 👇")
    .replace(/wa\.me\/[0-9]+/gi, "زرار خدمة العملاء 👇");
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

    /* ⚡ قواعد ذكية فورية (ثوابت المتجر — أسرع وأضمن إجابة) */
    const quick = quickRules(message, data, userName);
    if (quick) return json({ reply: quick.reply, action: quick.action || undefined });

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

    /* تنظيف الرقم + زرار التواصل عند الحاجة */
    reply = sanitizeReply(reply);
    let action: any = undefined;
    if (wantsHuman(message) || /خدمة العملاء|واتساب|تواصل مع/.test(reply)) {
      const h = buildHandoff(userName);
      if (wantsHuman(message)) action = h.action;
    }

    if (fromAI) {
      if (answerCache.size > 500) answerCache.clear();
      answerCache.set(ck, { t: Date.now(), v: reply, a: action || null });
    }
    return json({ reply, action });
  } catch (e) {
    return json({ reply: "حصلت مشكلة بسيطة 😅 جرّب تاني أو اضغط على زرار خدمة العملاء وهنساعدك فورًا 🙏" });
  }
});
