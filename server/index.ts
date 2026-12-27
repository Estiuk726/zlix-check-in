// Zlix Tours server: keeps the Gmail connection, watches for GetYourGuide emails and sends phone notifications.
// Needs three secrets in Supabase: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and OWNER_EMAIL, the only account that may sign in.
import postgres from "npm:postgres@3.4.5";
const SITE = "https://estiuk726.github.io", HOME = SITE + "/zlix-check-in/", SELF = "https://hfwpyegajbniuwraddly.supabase.co/functions/v1/zlix";
const OWNER = () => (Deno.env.get("OWNER_EMAIL") || "").trim().toLowerCase(), SCOPE = "https://www.googleapis.com/auth/gmail.readonly", GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me", TOKEN = "https://oauth2.googleapis.com/token";
const DAY = 864e5, sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20, types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => +x } } });
const ID = () => (Deno.env.get("GOOGLE_CLIENT_ID") || "").trim(), SECRET = () => (Deno.env.get("GOOGLE_CLIENT_SECRET") || "").trim();
const ready = () => !!(ID() && SECRET() && OWNER());
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(Array.from(new Uint8Array(b as ArrayBuffer), (x) => String.fromCharCode(x)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32))), sha = async (s: string) => b64(await crypto.subtle.digest("SHA-256", te.encode(s)));
class Fail extends Error { constructor(public code: string, public status = 400) { super(code); } }

// Google's keys are stored encrypted, with a key made from the client secret, so the database alone is useless
const lock = async () => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("zlix:" + SECRET())), "AES-GCM", false, ["encrypt", "decrypt"]);
const seal = async (s: string) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lock(), te.encode(s))); };
const open = async (s: string) => { const [iv, d] = s.split("."); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await lock(), un64(d))); };

async function access(fresh = false): Promise<{ value: string; until: number }> {
  const [c] = await sql`select * from zlix.conn where id=1`;
  if (!c?.refresh) throw new Fail("reconnect", 401);
  let refresh = "";
  try { if (!fresh && c.access && c.access_until > Date.now() + 3e5) return { value: await open(c.access), until: c.access_until }; refresh = await open(c.refresh); } catch { throw new Fail("reconnect", 401); }
  const r = await fetch(TOKEN, { method: "POST", body: new URLSearchParams({ client_id: ID(), client_secret: SECRET(), grant_type: "refresh_token", refresh_token: refresh }) }), j = await r.json().catch(() => ({}));
  if (j.error === "invalid_grant") { await sql`update zlix.conn set refresh=null, access=null, access_until=0 where id=1`; throw new Fail("reconnect", 401); }
  if (!r.ok || !j.access_token) throw new Fail("google", 502);
  const until = Date.now() + j.expires_in * 1e3;
  await sql`update zlix.conn set access=${await seal(j.access_token)}, access_until=${until} where id=1`;
  return { value: j.access_token, until };
}

// ---- Signing in
const back = (what: string) => new Response(null, { status: 302, headers: { Location: HOME + "#login=" + what, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
async function login(u: URL) {
  if (!ready()) return back("notready");
  const c = u.searchParams.get("c") || ""; if (!/^[\w-]{43}$/.test(c)) return back("failed");
  const state = random();
  await sql`delete from zlix.codes where expires < ${Date.now()}`;
  await sql`insert into zlix.codes values(${await sha(state)}, 'state', ${c}, ${Date.now() + 6e5})`;
  return new Response(null, { status: 302, headers: { "Cache-Control": "no-store", Location: "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: ID(), redirect_uri: SELF + "/callback", response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state }) } });
}
async function callback(u: URL) {
  const [s] = await sql`delete from zlix.codes where hash=${await sha(u.searchParams.get("state") || "")} and kind='state' and expires > ${Date.now()} returning challenge`;
  if (!s) return back("failed");
  if (u.searchParams.get("error")) return back("denied");
  const r = await fetch(TOKEN, { method: "POST", body: new URLSearchParams({ client_id: ID(), client_secret: SECRET(), grant_type: "authorization_code", code: u.searchParams.get("code") || "", redirect_uri: SELF + "/callback" }) }), j = await r.json().catch(() => ({}));
  if (!j.access_token) { console.error("exchange", j.error); return back(j.error === "invalid_client" ? "secret" : "failed"); }
  const drop = () => fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: j.access_token }) }).catch(() => {});
  if (!String(j.scope || "").split(" ").includes(SCOPE)) { await drop(); return back("box"); }
  const p = await fetch(GMAIL + "/profile", { headers: { Authorization: "Bearer " + j.access_token } }), who = await p.json().catch(() => ({}));
  if (p.status === 403) return back("gmail");
  if (String(who.emailAddress || "").toLowerCase() !== OWNER()) { await drop(); return back("wrong"); }
  if (!j.refresh_token) return back("failed");
  await sql`insert into zlix.conn(id,email,refresh,access,access_until) values(1,${OWNER()},${await seal(j.refresh_token)},${await seal(j.access_token)},${Date.now() + j.expires_in * 1e3}) on conflict(id) do update set refresh=excluded.refresh, access=excluded.access, access_until=excluded.access_until`;
  const code = random();
  await sql`insert into zlix.codes values(${await sha(code)}, 'code', ${s.challenge}, ${Date.now() + 18e4})`;
  return back("ok." + code);
}
async function session(b: any) {
  const [c] = await sql`delete from zlix.codes where hash=${await sha(String(b.code || ""))} and kind='code' and expires > ${Date.now()} returning challenge`;
  if (!c || c.challenge !== await sha(String(b.verifier || ""))) throw new Fail("session", 401);
  const s = random(), now = Date.now();
  await sql`delete from zlix.sessions where used < ${now - 120 * DAY}`;
  await sql`insert into zlix.sessions values(${await sha(s)}, ${now}, ${now})`;
  return { session: s };
}
async function who(q: Request) {
  const h = await sha((q.headers.get("authorization") || "").replace(/^Bearer /, ""));
  const [s] = await sql`update zlix.sessions set used=${Date.now()} where hash=${h} and used > ${Date.now() - 120 * DAY} returning hash`;
  if (!s) throw new Fail("session", 401);
  return s.hash as string;
}
async function logout(me: string) {
  await sql`delete from zlix.sessions where hash=${me}`;
  const [{ n }] = await sql`select count(*)::int n from zlix.sessions`;
  if (!n) { // last device: let go of Gmail completely
    const [c] = await sql`delete from zlix.conn returning refresh`; await sql`delete from zlix.notes`;
    if (c?.refresh) try { await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: await open(c.refresh) }) }); } catch { /* already gone */ }
  }
  return { ok: true };
}

// ---- Watching the inbox
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const part = (p: any, t: string): string => p?.mimeType === t && p.body?.data ? td.decode(un64(p.body.data)) : (p?.parts || []).map((x: any) => part(x, t)).find(Boolean) || "";
const ent = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&rsquo;/g, "’").replace(/&amp;/g, "&");
export const text = (h: string) => ent(h.replace(/<(style|head|script)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "\n")).replace(/[\s\u034f\ufeff]*\n[\s\u034f\ufeff]*/g, "\n");
export function describe(subject: string, from: string, t: string, plain: string) {
  const ref = (subject.match(/GYG[A-Z0-9]{6,}/) || t.match(/GYG[A-Z0-9]{6,}/) || [])[0] || null;
  const ds = [...t.matchAll(/([A-Z][a-z]+) (\d{1,2}), (\d{4})(?:, | at )(\d{1,2}):(\d\d) ([AP])M/g)].filter((m) => MON.includes(m[1])), d = /change/i.test(subject) ? ds[ds.length - 1] : ds[0];
  const day = d ? d[3] + "-" + String(MON.indexOf(d[1]) + 1).padStart(2, "0") + "-" + d[2].padStart(2, "0") : null, time = d ? String(+d[4] % 12 + (d[6] === "P" ? 12 : 0)).padStart(2, "0") + ":" + d[5] : "";
  const when = d ? +d[2] + " " + d[1].slice(0, 3) + " at " + time : "";
  const seg = t.split(/Number of participants/)[1]?.split(/Main customer|Language/)[0] || "";
  let n = 0; for (const m of seg.matchAll(/(\d+) x\s*\n?\s*([^\n]+)/g)) if (!/transport/i.test(m[2])) n += +m[1]; if (!n) n = +(seg.match(/^\s*(\d+)\s*$/m) || [])[1] || 0;
  const ppl = n ? n + (n === 1 ? " guest" : " guests") : "Guests", tour = /christmas/i.test(t) ? "Christmas Markets" : /bike/i.test(t) ? "E-Bike Tour" : /parliament to buda|highlights/i.test(t) ? "Highlights Walk" : "", bus = /with public transport/i.test(seg) ? ", with transport" : "";
  const body = (...x: string[]) => x.filter(Boolean).join(", "), name = (t.match(/(?:Main customer|Name:)\s*\n\s*([^\n]+)/) || [])[1] || "";
  if (/message@reply\.getyourguide/i.test(from)) return { kind: "message", ref, day, title: (/^urgent/i.test(subject) ? "Urgent: " : "") + (from.replace(/<.*/, "").replace(/"/g, "").replace(/ via GetYourGuide/i, "").trim() || "A guest"), body: plain.trim().slice(0, 400) };
  if (/customer\.care@getyourguide/i.test(from)) return /survey|value your feedback|ticket received/i.test(subject) ? null : { kind: "care", ref, day, title: "GetYourGuide support", body: (/refund request/i.test(subject) ? "Refund request for " + ref + ". Reply within 72 hours." : plain.replace(/^[-\s]+/, "").replace(/\s+/g, " ").slice(0, 240)) };
  if (!/notification\.getyourguide/i.test(from)) return null;
  if (/cancel/i.test(subject)) return { kind: "cancel", ref, day, title: "Cancelled: " + (name || ref), body: body(when, tour) };
  if (/detail change/i.test(subject)) return { kind: "change", ref, day, title: "Booking changed", body: body("Now " + when, n ? ppl : "", tour) };
  if (/^booking -|new booking/i.test(subject)) return { kind: "booking", ref, day, title: "New booking: " + ppl, body: body(when, tour) + bus + (name ? ". " + name : "") };
  if (/new review/i.test(subject)) return { kind: "review", ref: null, day: null, title: "New review", body: (t.match(/new review for your product\s*([\s\S]*?)Reply to review/i)?.[1] || "").replace(/\s+/g, " ").replace(/^.*?Buda Castle\.?\s*|^.*?Walking Tour\.?\s*/, "").trim().slice(0, 240) || "Open GetYourGuide to read it." };
  if (/invoice is ready|payment is confirmed/i.test(subject)) return { kind: "money", ref: null, day: null, title: /invoice/i.test(subject) ? "Your invoice is ready" : "Payment on its way", body: (t.match(/([\d.,]+)\s*EUR/) || [])[1] ? "€" + t.match(/([\d.,]+)\s*EUR/)![1] : "" };
  if (/payment details/i.test(subject)) return { kind: "alert", ref: null, day: null, title: "Your payout details changed", body: "If this wasn’t you, open GetYourGuide now." };
  return null;
}
async function check() {
  const tok = await access(), g = async (p: string) => { const r = await fetch(GMAIL + p, { headers: { Authorization: "Bearer " + tok.value } }); if (!r.ok) throw new Fail("gmail " + r.status, 502); return r.json(); };
  const list = await g("/messages?maxResults=40&q=" + encodeURIComponent("from:getyourguide.com newer_than:2d -from:mkt.getyourguide.com")), all: string[] = (list.messages || []).map((m: any) => m.id);
  const have = new Set(all.length ? (await sql`select id from zlix.notes where id in ${sql(all)}`).map((x) => x.id) : []), todo = all.filter((i) => !have.has(i)).reverse().slice(0, 20);
  const [c] = await sql`select primed from zlix.conn where id=1`; let fresh = 0;
  for (const id of todo) {
    const m = await g("/messages/" + id + "?format=full"), hd = (k: string) => (m.payload?.headers || []).find((x: any) => x.name.toLowerCase() === k)?.value || "";
    const t = text(part(m.payload, "text/html")), pl = part(m.payload, "text/plain"), x = describe(hd("subject"), hd("from"), t, pl || ent(m.snippet || ""));
    const [r] = await sql`insert into zlix.notes ${sql({ id, kind: x?.kind || "other", ref: x?.ref || null, day: x?.day || null, title: x?.title || "", body: x?.body || "", at: +m.internalDate })} on conflict do nothing returning id`;
    if (r && x) fresh++;
  }
  if (!c?.primed && all.length === have.size + todo.length) await sql`update zlix.conn set primed=true, seen_at=${Date.now()} where id=1`;
  await sql`update zlix.conn set checked_at=${Date.now()} where id=1`;
  await sql`delete from zlix.notes where at < ${Date.now() - 30 * DAY}`;
  if (fresh && c?.primed) await push();
  return { fresh };
}
async function notes() {
  const [c] = await sql`select checked_at, seen_at, refresh is not null as on from zlix.conn where id=1`;
  return { connected: !!c?.on, checked: c?.checked_at || 0, seen: c?.seen_at || 0, notes: await sql`select id,kind,ref,day,title,body,at from zlix.notes where kind<>'other' order by at desc limit 60` };
}

// ---- Phone notifications. The push itself is empty: the phone then asks this server what is new, so no guest data passes through others.
async function vapid() {
  let [c] = await sql`select vapid_pub, vapid_key from zlix.conf where id=1`, key: CryptoKey | null = null;
  const load = async (s: string) => crypto.subtle.importKey("jwk", JSON.parse(await open(s)), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  if (c.vapid_key) try { key = await load(c.vapid_key); } catch { /* the secret changed: make new keys */ }
  if (!key) {
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]), pub = b64(await crypto.subtle.exportKey("raw", k.publicKey)), prv = await seal(JSON.stringify(await crypto.subtle.exportKey("jwk", k.privateKey)));
    await sql`delete from zlix.push`; [c] = await sql`update zlix.conf set vapid_pub=${pub}, vapid_key=${prv} where id=1 returning vapid_pub, vapid_key`; key = await load(prv);
  }
  return { pub: c.vapid_pub as string, key };
}
async function push(only?: string) {
  const { pub, key } = await vapid(), to = only ? [{ endpoint: only }] : await sql`select endpoint from zlix.push`;
  await Promise.all(to.map(async ({ endpoint }: any) => {
    const h = b64(te.encode('{"typ":"JWT","alg":"ES256"}')) + "." + b64(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 36e3, sub: HOME })));
    const jwt = h + "." + b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(h)));
    const r = await fetch(endpoint, { method: "POST", headers: { Authorization: `vapid t=${jwt}, k=${pub}`, TTL: "43200", Urgency: "high" } }).catch(() => null);
    if (r && (r.status === 404 || r.status === 410)) await sql`delete from zlix.push where endpoint=${endpoint}`; else if (!r?.ok) console.error("push", r?.status);
  }));
}
async function subscribe(me: string, b: any) {
  let u: URL; try { u = new URL(String(b.endpoint)); } catch { throw new Fail("endpoint"); }
  if (u.protocol !== "https:" || !/(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname)) throw new Fail("endpoint");
  await vapid(); // first, because making new keys clears old subscriptions
  await sql`insert into zlix.push values(${u.href}, ${me}) on conflict(endpoint) do update set session=excluded.session`; await push(u.href); return { ok: true };
}

export async function handle(q: Request): Promise<Response> {
  const u = new URL(q.url), at = u.pathname.replace(/\/+$/, "").split("/").pop() || "", head = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
  if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  const send = (b: unknown, status = 200) => Response.json(b, { status, headers: head });
  try {
    if (q.method === "GET") {
      if (at === "login") return await login(u);
      if (at === "callback") return await callback(u);
      if (at === "status") return send({ ready: ready() });
      if (at === "notes") { await who(q); return send(await notes()); }
      return send({ error: "unknown" }, 404);
    }
    if (q.method !== "POST") return send({ error: "unknown" }, 404);
    if (at === "cron") { const [c] = await sql`select cron_key from zlix.conf`; if (await sha(q.headers.get("x-cron") || "") !== await sha(c.cron_key)) throw new Fail("session", 401); return send(await check()); }
    const b = await q.json().catch(() => ({}));
    if (at === "session") return send(await session(b));
    const me = await who(q);
    if (at === "token") { const t = await access(b.fresh === true); return send({ value: t.value, until: t.until }); }
    if (at === "check") { await check(); return send(await notes()); }
    if (at === "seen") { await sql`update zlix.conn set seen_at=greatest(seen_at, ${Math.min(Date.now(), +b.at || 0)}) where id=1`; return send({ ok: true }); }
    if (at === "key") return send({ key: (await vapid()).pub });
    if (at === "push") return send(await subscribe(me, b));
    if (at === "resume") { const [r] = await sql`update zlix.push set session=${me} where endpoint=${String(b.endpoint || "")} returning endpoint`; return send({ on: !!r }); }
    if (at === "logout") return send(await logout(me));
    return send({ error: "unknown" }, 404);
  } catch (e) { if (e instanceof Fail) return send({ error: e.code }, e.status); console.error(e); return send({ error: "server" }, 500); }
}
Deno.serve(handle);
