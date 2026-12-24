/* AI Benar shared checks: small pure functions used by the collector and the rules.
   They touch no page and send nothing, so they can be tested on their own (see tests/). */
(() => {
  // Registrable domain: "evil.co.uk" and "bank.co.uk" are different sites,
  // as are "a.github.io" and "b.github.io". Country domains with a common second
  // level (com.my, go.id, sch.id, or.th) follow one general rule, and a short list
  // covers shared hosting and a few others. Everything else compares the last two labels.
  const TWO_LEVEL = new Set(["github.io", "gitlab.io", "netlify.app", "vercel.app", "herokuapp.com", "pages.dev", "workers.dev", "web.app", "my.id", "web.id", "biz.id", "desa.id", "in.th", "mi.th"]);
  const COUNTRY = /^(co|com|org|net|gov|gob|gouv|gub|edu|ac|go|or|ne|sch|mil|nhs|police|ltd|plc)\.[a-z]{2}$/;
  const regDomain = h => {
    const p = h.replace(/^www\./, "").split("."); if (p.length <= 2) return p.join(".");
    if (p.slice(-3).join(".") === "s3.amazonaws.com") return p.slice(-4).join(".");
    const last2 = p.slice(-2).join(".");
    return TWO_LEVEL.has(last2) || COUNTRY.test(last2) ? p.slice(-3).join(".") : last2;
  };

  /* Consent words. JavaScript's \b only knows English letters, so words in other
     scripts (and accented Vietnamese) are matched without it. */
  const either = (a, b) => new RegExp(`\\b(?:${a})\\b|${b}`, "i");
  const WORDS = {
    accept: either("accept|agree|allow(?: all)?|i agree|got it|ok(?:ay)?|continue|understand|yes,? i|setuju|terima|benarkan|izinkan|akzeptieren|accepter|aceptar|aceitar|accetta|zustimmen|alle akzeptieren", "chấp nhận|đồng ý|ยอมรับ|ยินยอม|ตกลง|قبول|أوافق|موافق|동의|수락|허용|接受|同意|允许|允許|許可"),
    reject: either("reject|decline|deny|refuse|disagree|no,? thanks|necessary only|only necessary|essential only|only essential|strictly necessary only|do not accept|don.?t accept|continue without|tolak|tidak setuju|hanya (?:yang )?(?:perlu|diperlukan|penting)|ablehnen|refuser|rechazar|rejeitar|rifiuta|nur notwendige", "từ chối|không (?:đồng ý|chấp nhận)|chỉ (?:cookie )?cần thiết|ปฏิเสธ|ไม่ยอมรับ|ไม่ยินยอม|เฉพาะที่จำเป็น|رفض|غير موافق|لا أوافق|الضرورية فقط|거부|거절|동의하지 ?않|필수만|필수 쿠키만|拒绝|拒絕|拒否|不同意|不接受|同意しない|[仅僅只](?:限|接受)?必[要需]|必要なもののみ"),
    settings: either("settings|preferences|manage|customi[sz]e|options|choices|more info|learn more|details|tetapan|pengaturan|setelan|einstellungen|paramètres|configurar|personali[sz]za", "cài đặt|t[uù][yỳ] chỉnh|ตั้งค่า|إعدادات|설정|设置|設定|管理"),
    cookie: either("cookies?|consent|tracking|personal data|privacy|gdpr|pdpa|datenschutz|kuki|persetujuan|privasi|data peribadi|data pribadi", "quyền riêng tư|dữ liệu cá nhân|คุกกี้|ความเป็นส่วนตัว|ข้อมูลส่วนบุคคล|ملفات تعريف الارتباط|كوكيز|الخصوصية|쿠키|개인정보|隐私|隱私|个人信息|個人資料|個人情報|クッキー"),
    privacyLink: /privacy|data protection|privasi|datenschutz|confidentialit|privacidad|privacidade|perlindungan data|riêng tư|bảo mật|ความเป็นส่วนตัว|คุ้มครองข้อมูล|الخصوصية|개인정보|隐私|隱私|プライバシー|個人情報/i,
  };

  /* Privacy notice: which items that GDPR Article 13 always asks for does an English notice
     seem not to mention? https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng (Article 13(1)(a), (c), (2)(a), (b), (d))
     UK version: https://www.legislation.gov.uk/eur/2016/679/article/13
     It looks for words, so it cannot tell whether what the notice says is right or complete.
     Items owed only in some cases (recipients, transfers, a data protection officer, automated decisions) are left out. */
  const ITEMS = [
    ["how to contact the organisation", /[\w.+-]+@[\w-]+\.\w|contact (us|details|information)|write to us|\bby (post|email|e-mail)\b|get in touch/i],
    ["why personal data is used (the purposes)", /\bpurposes?\b|(why|how) we (use|collect|process)|we (will )?(use|process|collect) (your|personal|this|the) [^.]{0,80}\b(to|for|so)\b|used? (to|for)\b/i],
    ["the legal basis", /(legal|lawful) (basis|bases|grounds?)|legitimate interests?|article 6|performance of (a|the|our) contract|legal obligation|based on (your )?consent|public task/i],
    ["how long data is kept", /retention|retain(ed|s)?\b|how long|(keep|kept|store[ds]?|hold|held)\b[^.]{0,80}\b(for|until|as long|no longer|period|years?|months?|days?)\b|no longer (than )?(necessary|needed|required)|delet(e|ed) (it |them )?after/i],
    ["people’s rights over their data", /(your|you have|data subject|individual) ?(the |a |certain |data protection |privacy |legal )*rights?\b|right (to|of) (access|erasure|rectif|object|request|be forgotten|portab|restrict)|subject access request/i],
    ["the right to complain to a regulator", /complain|supervisory authority|information commission|\bico\b|data protection (authority|commission)|lodge a/i],
  ];
  function readNotice(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim(), words = t ? t.split(" ").length : 0;
    if (words < 250) return { words, readable: false, reason: "short" };
    if ((t.match(/\b(the|of|and|to|your|we|is|for)\b/gi) || []).length < words * .08) return { words, readable: false, reason: "language" };
    return { words, readable: true, missing: ITEMS.filter(([, re]) => !re.test(t)).map(([n]) => n) };
  }

  /* Security settings that are present but switched off or loose. */
  function weakHeaders(h, metaCsp) {
    const out = [], csp = [h["content-security-policy"], metaCsp].filter(Boolean);
    if (/max-age\s*=\s*"?0+"?\s*(;|,|$)/i.test(h["strict-transport-security"] || "")) out.push("Strict-Transport-Security is set to max-age=0, which switches it off");
    // Several policies all apply at once, so a weakness counts only if every policy allows it.
    const src = p => { const d = p.toLowerCase().split(";").map(x => x.trim().split(/\s+/)); return (d.find(x => x[0] === "script-src") || d.find(x => x[0] === "default-src") || null); };
    if (csp.length && csp.every(p => !src(p))) out.push("Content-Security-Policy doesn’t limit scripts (no script-src or default-src)");
    else if (csp.length && csp.every(p => { const s = src(p); return !s || (s.includes("'unsafe-inline'") && !s.some(v => /^'(nonce-|sha\d+-|strict-dynamic)/.test(v))); })) out.push("Content-Security-Policy allows any inline script ('unsafe-inline')");
    return out;
  }
  globalThis.COMPLISCOPE_CHECKS = { regDomain, WORDS, readNotice, weakHeaders };
})();
