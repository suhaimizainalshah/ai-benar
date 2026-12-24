const test = require("node:test"), assert = require("node:assert");
for (const f of ["trackers", "checks", "laws", "rules"]) require(`../${f}.js`);
const C = globalThis.COMPLISCOPE_CHECKS, R = globalThis.COMPLISCOPE_RULES;
const ids = (d, chosen = ["EU_GDPR", "UK"]) => R.audit({ https: true, headers: {}, thirdParties: {}, forms: [], ...d }, chosen);
const one = (d, id, chosen) => ids(d, chosen).find(f => f.id === id);

test("country domains are compared by the right part", () => {
  const same = (a, b) => C.regDomain(a) === C.regDomain(b);
  for (const [a, b] of [["maybank.com.my", "tnb.com.my"], ["a.go.id", "b.go.id"], ["x.or.th", "y.or.th"], ["a.co.uk", "b.co.uk"], ["a.github.io", "b.github.io"], ["a.s3.amazonaws.com", "b.s3.amazonaws.com"]]) assert.ok(!same(a, b), a);
  for (const [a, b] of [["www.maybank.com.my", "cdn.maybank.com.my"], ["shop.example.com", "example.com"], ["static.bbc.co.uk", "bbc.co.uk"], ["cdn.example.de", "www.example.de"]]) assert.ok(same(a, b), a);
});
test("consent buttons in several languages", () => {
  const W = C.WORDS, acc = s => W.accept.test(s) && !W.reject.test(s);
  for (const s of ["Accept all", "Terima semua", "Setuju", "Chấp nhận tất cả", "ยอมรับทั้งหมด", "قبول الكل", "모두 동의", "全部接受", "同意する"]) assert.ok(acc(s), s);
  for (const s of ["Reject all", "Tolak semua", "Tidak setuju", "Từ chối tất cả", "ปฏิเสธทั้งหมด", "رفض الكل", "모두 거부", "全部拒绝", "不同意", "仅接受必要", "同意しない"]) assert.ok(!acc(s) && W.reject.test(s), s);
  for (const s of ["Book a table", "Tokyo", "Our story"]) assert.ok(!W.accept.test(s) && !W.reject.test(s), s);
});
const PAD = " We run a small shop in the town and we want this page to be clear for you and easy to read.".repeat(20);
const FULL = "Contact us at hello@example.org. The purposes of processing are to answer your questions. Our legal basis is consent. We keep messages for two years. You have the right to access your data. You can complain to the supervisory authority." + PAD;
test("privacy notice check", () => {
  assert.deepEqual(C.readNotice(FULL).missing, []);
  const gap = C.readNotice(FULL.replace("We keep messages for two years.", "").replace("Our legal basis is consent.", ""));
  assert.deepEqual(gap.missing, ["the legal basis", "how long data is kept"]);
  assert.equal(C.readNotice("Loading").readable, false);
  assert.equal(C.readNotice("Kami menghormati hak anda dan menyimpan data peribadi dengan selamat. ".repeat(40)).reason, "language");
});
test("notice gaps never change the score and show only for GDPR and UK", () => {
  const base = { privacyLinks: [{ text: "Privacy", href: "https://e.org/privacy" }] }, pn = { url: "https://e.org/privacy", readable: true, missing: ["the legal basis"] };
  assert.equal(R.score(ids(base)).score, R.score(ids({ ...base, privacyNotice: pn })).score);
  assert.ok(one({ ...base, privacyNotice: pn }, "notice-gaps"));
  assert.ok(!one({ ...base, privacyNotice: pn }, "notice-gaps", ["SG"]));
  assert.ok(!one({ ...base, privacyNotice: { readable: false } }, "notice-gaps"));
});
test("a chat with no sign of AI is something to check, not a failure", () => {
  assert.equal(one({ chat: ["Chat widget"] }, "ai-chat-disclosure").status, "warn");
});
test("a policy in a meta tag counts, but cannot stop framing", () => {
  const f = one({ metaCsp: "default-src 'self'" }, "headers").found.join("|");
  assert.ok(!/^Content-Security-Policy|\|Content-Security-Policy/.test(f)); assert.match(f, /frame-ancestors/);
});
test("weak settings", () => {
  const w = (h, m) => C.weakHeaders(h, m).length;
  assert.equal(w({ "strict-transport-security": "max-age=0; includeSubDomains" }), 1);
  assert.equal(w({ "strict-transport-security": "max-age=31536000" }), 0);
  assert.equal(w({ "content-security-policy": "script-src 'self' 'unsafe-inline'" }), 1);
  assert.equal(w({ "content-security-policy": "script-src 'nonce-abc' 'unsafe-inline'" }), 0);
  assert.equal(w({ "content-security-policy": "frame-ancestors 'none'" }), 1);
  assert.equal(w({ "content-security-policy": "frame-ancestors 'none'" }, "script-src 'self'"), 0);
  assert.equal(w({}), 0);
});
