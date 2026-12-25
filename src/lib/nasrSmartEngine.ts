import type { Product, StoreBundle } from '../types';
import { formatPrice } from './supabase';
import { buildWhatsAppUrl } from './storeData';

export interface SmartAssistantResult {
  reply: string;
  action?: { type: 'whatsapp' | 'route'; label: string; url?: string; route?: 'services' | 'wifi' | 'showroom' | 'track' };
  suggestedProducts?: Product[];
  source: 'local-smart';
}

function normAr(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cairoHour(): number {
  try {
    return Number(
      new Date().toLocaleString('en-US', {
        timeZone: 'Africa/Cairo',
        hour: 'numeric',
        hour12: false,
      }),
    );
  } catch {
    return new Date().getHours();
  }
}

function cairoGreeting(): string {
  return cairoHour() < 12 ? 'صباح الفل' : 'مساء الفل';
}

function buildHandoffAction(userName: string, placeLabel: string) {
  const name = (userName || 'يا غالي').trim();
  const text = `${cairoGreeting()} أ/ يوسف شحاته، أنا ${name} وكلمت مساعد ${placeLabel} وعايز أتواصل مع خدمة العملاء.`;
  return {
    type: 'whatsapp' as const,
    label: 'كلّمنا على واتساب',
    url: buildWhatsAppUrl(text),
  };
}

function formatProductLine(p: Product, isExh: boolean): string {
  if (isExh) {
    const pct =
      p.old_price && p.old_price > p.price
        ? ` — عليه خصم ${Math.round(((p.old_price - p.price) / p.old_price) * 100)}%`
        : '';
    return `• **${p.name}** (${p.category || 'عام'})${pct}${p.stock <= 0 ? ' — مش موجود دلوقتي' : ''}`;
  }
  const oldTxt = p.old_price && p.old_price > p.price ? ` بدل ${formatPrice(p.old_price)}` : '';
  return `• **${p.name}** — ${formatPrice(p.price)}${oldTxt}${p.stock <= 0 ? ' (خلصان دلوقتي)' : ''}`;
}

export function answerWithSmartEngine(
  message: string,
  bundle: StoreBundle,
  userName?: string | null,
): SmartAssistantResult {
  const q = normAr(message);
  const tokens = q.split(' ').filter((w) => w.length >= 2);
  const isExh = bundle.storeDisplayMode === 'exhibition';
  const placeLabel = isExh ? 'معرض نسر البرية' : 'متجر نسر البرية';
  const activeProducts = bundle.products.filter((p) => p.is_active !== false);
  const has = (...words: string[]) => words.some((w) => q.includes(normAr(w)));
  const nameTag = userName && userName.trim() && userName !== 'حسابي' ? ` يا **${userName.trim()}**` : ' يا غالي';

  const handoff = buildHandoffAction(userName || 'زائر', placeLabel);

  // 1. Greeting only (natural Egyptian Arabic)
  if (/^(سلام|السلام|اهلا|مرحبا|هاي|صباح|مساء|ازيك|عامل ايه|الو|هالو|hi|hello|hey)/.test(q) && tokens.length <= 4) {
    return {
      reply: isExh
        ? `${cairoGreeting()}${nameTag}! منوّر **${placeLabel}**.\nأنا هنا عشان أساعدك بسرعة — اسألني عن أي منتج أو قسم، العروض اللي موجودة، كروت الواي فاي (**مينا نت**)، الخدمات، أو طرق الدفع.\nولو عجبك أي حاجة هوصلك بـ **واتساب** على طول!`
        : `${cairoGreeting()}${nameTag}! منوّر **${placeLabel}**.\nأقدر أساعدك في أي حاجة:\n• البحث عن أي منتج أو قسم وسعره\n• كروت الواي فاي (**مينا نت**)\n• شحن الكورسات (زي **كورس الأستاذ محمد صلاح**) وفوري باي\n• أسعار الشحن للمحافظات وطرق الدفع\n\nقولي بتدور على إيه وأنا هجيبهولك فوراً!`,
      source: 'local-smart',
    };
  }

  // 2. Owner / identity
  if (has('مين صاحب', 'صاحب المتجر', 'صاحب المعرض', 'مالك المتجر', 'مالك المعرض', 'يوسف شحاته', 'المسؤول', 'owner', 'who')) {
    return {
      reply: `**${placeLabel}** الرسمي بتاع الأستاذ **يوسف شحاته**.\nلو حابب تتواصل معاه أو مع فريق خدمة العملاء مباشرة، دوس على الزرار اللي تحت وهنرد عليك على طول على واتساب.`,
      action: handoff,
      source: 'local-smart',
    };
  }

  // 3. Human / Customer Service handoff
  if (
    has(
      'خدمه العملاء',
      'بشري',
      'موظف',
      'انسان',
      'اتكلم مع حد',
      'شخص حقيقي',
      'واتساب',
      'واتس',
      'تليفون',
      'اتصال',
      'رقمك',
      'التواصل',
      'اكلم حد',
      'شكوي',
      'whatsapp',
      'contact',
      'support',
    )
  ) {
    return {
      reply: `تحت أمرك${nameTag}!\nدوس على الزرار اللي تحت وهيدخلك على طول على **واتساب** بتاع **${placeLabel}**، وإحنا هنرد عليك في أسرع وقت.`,
      action: handoff,
      source: 'local-smart',
    };
  }

  // 4. Shipping / Delivery / Tracking (STRICTLY separated in Exhibition mode!)
  if (
    has(
      'شحن',
      'توصيل',
      'مصاريف',
      'يوصل',
      'ايام',
      'محافظه',
      'القاهره',
      'الجيزه',
      'الاسكندريه',
      'المنيا',
      'اسيوط',
      'طنطا',
      'سوهاج',
      'تتبع',
      'اوردر',
      'طلبي',
      'فين الطلب',
      'حاله الطلب',
      'shipping',
      'delivery',
      'track',
    )
  ) {
    if (isExh) {
      return {
        reply: `بص يا غالي، إحنا حالياً شغالين بـ **وضع المعرض** يعني زي كتالوج للعرض بس — فمفيش شحن أو توصيل من خلال الموقع.\nلو عجبك أي منتج وعايز تسأل عن سعره أو تحجزه أو تستفسر عن أي تفصيلة، دوس على زرار **واتساب** اللي تحت وهنظبطلك كل حاجة!`,
        action: handoff,
        source: 'local-smart',
      };
    }

    if (has('تتبع', 'اوردر', 'طلبي', 'فين الطلب', 'حاله الطلب', 'track')) {
      return {
        reply: `سهلة خالص! تقدر تتابع طلبك في أي وقت من صفحة **تتبع الطلب** برقم الطلب ورقم موبايلك من غير حتى ما تسجل دخول.`,
        action: { type: 'route', label: 'افتح صفحة تتبع الطلب', route: 'track' },
        source: 'local-smart',
      };
    }

    const matchedGov = bundle.shippingRates.find((r) => q.includes(normAr(r.city)));
    if (matchedGov) {
      return {
        reply: `الشحن لـ **${matchedGov.city}** بـ **${formatPrice(matchedGov.cost)}**.\nوبيوصل لباب بيتك في خلال **2 لـ 5 أيام عمل**، وتقدر تتابع طلبك خطوة بخطوة من الموقع.`,
        action: { type: 'route', label: 'تتبع طلبك دلوقتي', route: 'track' },
        source: 'local-smart',
      };
    }

    const sample = bundle.shippingRates
      .slice(0, 8)
      .map((r) => `• ${r.city}: **${formatPrice(r.cost)}**`)
      .join('\n');
    return {
      reply: `عندنا شحن لكل محافظات مصر وبيوصل خلال **2 لـ 5 أيام عمل**:\n${sample || '• السعر بيتحدد على حسب محافظتك وقت الطلب.'}\n\nقولي إنت من محافظة إيه وأنا هقولك السعر بالظبط!`,
      source: 'local-smart',
    };
  }

  // 5. Wi-Fi Cards (MenaNet)
  if (has('واي فاي', 'مينا نت', 'مينا', 'wifi', 'كروت نت', 'كارت نت', 'كارت واي', 'كروت واي')) {
    const cards = bundle.wifiConfig.types || [];
    const listText = cards.length
      ? cards
          .map((c) => `• **${c.name}**${!isExh && c.price ? ` — ${formatPrice(Number(c.price))}` : ''}`)
          .join('\n')
      : 'تقدر تشوف كل كروت مينا نت من صفحة كروت الواي فاي.';
    return {
      reply: `أيوة طبعاً! دي **كروت الواي فاي المتاحة (مينا نت — صلاحية 30 يوم):**\n${listText}\n\nدوس على الزرار اللي تحت عشان تشوف كل الكروت وتستفسر على واتساب.`,
      action: { type: 'route', label: 'افتح صفحة كروت الواي فاي', route: 'wifi' },
      source: 'local-smart',
    };
  }

  // 6. Courses & Fawry Pay
  if (has('كورس', 'كورسات', 'محمد صلاح', 'الرقم المرجعي', 'فوري', 'فواتير', 'شحن رصيد', 'باقات', 'باقه')) {
    const locks = bundle.walletWithdrawLocks;
    const lockNote =
      locks.builtin_vfcash || locks.builtin_wepay || locks.builtin_instapay
        ? '\n\nخلي بالك بس: في بعض خدمات المحافظ موقوفة مؤقتاً دلوقتي — بص على صفحة الخدمات عشان تعرف الموجود.'
        : '';
    return {
      reply: `أيوة عندنا! تقدر تدفع وتشحن **الكورسات التعليمية** (ومنها **كورس الأستاذ محمد صلاح**) عن طريق **فوري باي بالرقم المرجعي** بكل سهولة.\n\nوكمان موجود عندنا:\n• فوري باي ودفع الفواتير\n• باقات الموبايل (نت ومكالمات لكل الشبكات)\n• فودافون كاش / وي باي / إنستاباي${lockNote}`,
      action: { type: 'route', label: 'افتح صفحة الخدمات', route: 'services' },
      source: 'local-smart',
    };
  }

  // 7. Return / Exchange Policy
  if (has('ارجاع', 'ارجع', 'استرجاع', 'استبدل', 'استبدال', 'مرتجع', 'ضمان', 'return', 'refund')) {
    return {
      reply: isExh
        ? `بصراحة ووضوح: سياسة **${placeLabel}** إن **مفيش إرجاع أو استبدال للمنتجات حالياً**، بس بنفحص كل حاجة كويس أوي قبل ما تتسلم.\nلو عندك أي سؤال أو حالة خاصة، كلمنا على واتساب من الزرار اللي تحت.`
        : `بصراحة ووضوح: سياسة **${placeLabel}** حالياً إن **مفيش إرجاع أو استبدال للمنتجات**، بس بنفحص كل منتج كويس جداً قبل ما يطلعلك عشان يوصلك تمام.\nلو في أي استفسار تاني دوس على الزرار اللي تحت وكلمنا على واتساب.`,
      action: handoff,
      source: 'local-smart',
    };
  }

  // 8. Payment methods (KEPT intact in BOTH modes as requested!)
  if (has('طرق الدفع', 'ادفع ازاي', 'الدفع', 'فودافون كاش', 'انستاباي', 'انستا باي', 'وي باي', 'عند الاستلام', 'فيزا', 'payment', 'pay')) {
    return {
      reply: `**طرق الدفع المعتمدة في ${placeLabel}:**\n• **فوري باي** (بالرقم المرجعي)\n• **فودافون كاش**\n• **إنستاباي (InstaPay)**\n• **وي باي (WE Pay)**\n• **الدفع عند الاستلام**\n\nاختار الطريقة اللي تريحك، ولو محتاج أي مساعدة إحنا على واتساب في أي وقت.`,
      action: { type: 'route', label: 'شوف الخدمات وطرق الدفع', route: 'services' },
      source: 'local-smart',
    };
  }

  // 9. Ask about price in Exhibition mode
  if (isExh && has('بكام', 'سعر', 'اسعار', 'price', 'cost')) {
    // Still search products below if there are product keywords!
    const stripped = tokens.filter((w) => !['بكام', 'سعر', 'اسعار', 'ده', 'دي', 'ايه', 'لو', 'سمحت', 'ممكن'].includes(w));
    if (stripped.length === 0) {
      return {
        reply: `عشان إحنا في **وضع المعرض**، الأسعار وتفاصيل الحجز بنقولهالك مباشرة على **واتساب** عشان نديك أجدد سعر.\nقولي اسم المنتج اللي عجبك أو دوس على الزرار اللي تحت وهنرد عليك فوراً!`,
        action: handoff,
        source: 'local-smart',
      };
    }
  }

  // 10. Offers / Exclusive / Best Sellers / Cheapest
  if (has('عرض', 'عروض', 'خصم', 'خصومات', 'تخفيض', 'اوفر', 'offer', 'discount', 'deal')) {
    const deals = activeProducts.filter((p) => p.old_price && p.old_price > p.price).slice(0, 4);
    if (deals.length) {
      return {
        reply: `دي **أحلى العروض اللي موجودة دلوقتي في ${placeLabel}:**\n${deals.map((p) => formatProductLine(p, isExh)).join('\n')}\n\nدوس على أي منتج تحت عشان تشوف صوره وتفاصيله!`,
        suggestedProducts: deals,
        source: 'local-smart',
      };
    }
  }

  if (has('حصري', 'حصريه', 'مميز', 'exclusive')) {
    const excl = activeProducts.filter((p) => p.is_exclusive).slice(0, 4);
    if (excl.length) {
      return {
        reply: `دي **أبرز الحاجات الحصرية الموجودة عندنا:**\n${excl.map((p) => formatProductLine(p, isExh)).join('\n')}`,
        suggestedProducts: excl,
        source: 'local-smart',
      };
    }
  }

  if (has('الاكثر مبيعا', 'اكثر مبيعا', 'ترند', 'مشهور', 'مطلوب', 'best')) {
    const best = activeProducts.filter((p) => p.is_best_seller).slice(0, 4);
    if (best.length) {
      return {
        reply: `دي **أكتر حاجات الناس بتطلبها دلوقتي:**\n${best.map((p) => formatProductLine(p, isExh)).join('\n')}`,
        suggestedProducts: best,
        source: 'local-smart',
      };
    }
  }

  if (has('ارخص', 'اقل سعر', 'رخيص', 'ميزانيه', 'cheap')) {
    const cheapest = [...activeProducts].sort((a, b) => a.price - b.price).slice(0, 4);
    if (cheapest.length) {
      return {
        reply: isExh
          ? `دي **اختيارات اقتصادية ممتازة متوفرة في المعرض:**\n${cheapest.map((p) => formatProductLine(p, true)).join('\n')}\n\nدوس على أي واحد واستفسر عن سعره على واتساب!`
          : `دي **أقل الأسعار الموجودة عندنا دلوقتي:**\n${cheapest.map((p) => formatProductLine(p, false)).join('\n')}`,
        suggestedProducts: cheapest,
        source: 'local-smart',
      };
    }
  }

  // 11. Broadcasts / latest news
  if (has('جديد', 'اخبار', 'اشعار', 'اعلان')) {
    const bc = bundle.broadcasts[0];
    if (bc) {
      return {
        reply: `آخر خبر من إدارة **${placeLabel}**:\n**${bc.title || 'تنويه'}**\n${bc.body}`,
        source: 'local-smart',
      };
    }
  }

  // 12. Thanks
  if (has('شكرا', 'تسلم', 'متشكر', 'ثانكس', 'يعطيك العافيه', 'حبيبي', 'برافو', 'ممتاز', 'thanks', 'thank')) {
    return {
      reply: `العفو${nameTag}، ده واجبي! أي وقت تحتاج أي حاجة من **${placeLabel}** أنا موجود هنا على طول.`,
      source: 'local-smart',
    };
  }

  // 13. Browse all products / catalog question
  if (has('الموجود', 'عندكم ايه', 'المنتجات', 'الكتالوج', 'اقسام', 'الاقسام', 'products')) {
    const cats = bundle.categories.map((c) => c.name).filter(Boolean).slice(0, 8);
    const sampleProds = activeProducts.slice(0, 4);
    return {
      reply: `عندنا في **${placeLabel}** دلوقتي **${activeProducts.length} منتج** متقسمين على **${bundle.categories.length} أقسام**${cats.length ? `:\n${cats.map((c) => `• ${c}`).join('\n')}` : ''}\n\nقولي اسم المنتج أو القسم اللي بتدور عليه وأنا هعرضهولك فوراً!`,
      suggestedProducts: sampleProds,
      source: 'local-smart',
    };
  }

  // 14. Live Category match
  const matchedCat = bundle.categories.find(
    (c) => c.name && normAr(c.name).length >= 2 && q.includes(normAr(c.name)),
  );
  if (matchedCat) {
    const items = activeProducts
      .filter((p) => normAr(p.category || '') === normAr(matchedCat.name))
      .slice(0, 4);
    if (items.length) {
      return {
        reply: `أيوة طبعاً! عندنا قسم **${matchedCat.name}** — شوف دول من أبرز الموجودين:\n${items.map((p) => formatProductLine(p, isExh)).join('\n')}\n\nدوس على أي منتج تحت عشان تشوفه بالتفصيل.`,
        suggestedProducts: items,
        source: 'local-smart',
      };
    }
  }

  // 15. Smart token-scoring search across all products
  const stopWords = new Set([
    'عندكم', 'موجود', 'عايز', 'ابحث', 'بكام', 'سعر', 'ممكن', 'وريني', 'فيه', 'هل',
    'ايه', 'اللي', 'من', 'في', 'عن', 'علي', 'هو', 'هي', 'لو', 'سمحت', 'انا', 'عاوز',
  ]);
  const queryWords = tokens.filter((w) => !stopWords.has(w) && w.length >= 2);
  if (queryWords.length > 0) {
    const scored = activeProducts
      .map((p) => {
        const hay = normAr(`${p.name} ${p.category || ''} ${p.subcat || ''} ${p.description || ''}`);
        const nameNorm = normAr(p.name);
        let score = 0;
        for (const w of queryWords) {
          if (nameNorm.includes(w)) score += 3;
          else if (hay.includes(w)) score += 1;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.p);

    if (scored.length > 0) {
      return {
        reply: isExh
          ? `لقيتلك **${scored.length}** ${scored.length === 1 ? 'حاجة مناسبة' : 'حاجات مناسبة'} في **${placeLabel}**:\n${scored.map((p) => formatProductLine(p, true)).join('\n')}\n\nدوس على أي منتج تحت عشان تشوف صوره وتستفسر عنه على واتساب.`
          : `لقيتلك **${scored.length}** ${scored.length === 1 ? 'حاجة مطابقة' : 'حاجات مطابقة'} في **${placeLabel}**:\n${scored.map((p) => formatProductLine(p, false)).join('\n')}\n\nدوس على الكارت اللي تحت عشان تشوف الصور والمواصفات وتطلبه.`,
        suggestedProducts: scored,
        source: 'local-smart',
      };
    }
  }

  // 16. Helpful default overview in natural Egyptian Arabic
  return {
    reply: isExh
      ? `${cairoGreeting()}${nameTag}! مفيش نتيجة بالظبط لكلامك، بس إحنا عندنا في **${placeLabel}** دلوقتي **${activeProducts.length} منتج** في **${bundle.categories.length} أقسام**، و**${bundle.wifiConfig.types.length} باقات واي فاي (مينا نت)**، وكمان خدمات فوري والكورسات.\n\nجرّب تسأل مثلاً: *"إيه العروض؟"* أو *"كروت الواي فاي"* أو اكتب اسم أي منتج، أو دوس على **واتساب** تحت وهنساعدك على طول.`
      : `${cairoGreeting()}${nameTag}! ملقتش تطابق بالظبط لكلامك، بس إحنا عندنا دلوقتي **${activeProducts.length} منتج** في **${bundle.categories.length} أقسام**، و**${bundle.wifiConfig.types.length} باقات واي فاي (مينا نت)**، وكمان خدمات **فوري باي وشحن الكورسات**.\n\nجرّب تسأل مثلاً: *"إيه العروض؟"* أو *"كروت الواي فاي"* أو *"الشحن للقاهرة"* أو اكتب اسم أي منتج، أو كلمنا على واتساب من الزرار اللي تحت.`,
    action: handoff,
    source: 'local-smart',
  };
}
