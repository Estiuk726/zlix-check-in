// Zlix Tours server: keeps the Gmail connection, reads each GetYourGuide email once, and sends phone notifications.
// Needs three secrets in Supabase: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and OWNER_EMAIL, the only account that may sign in.
import postgres from "npm:postgres@3.4.5";
import { DOMParser } from "npm:linkedom@0.18.15";
import GYG from "./parse.js";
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
const lock = async (of = "zlix:") => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode(of + SECRET())), "AES-GCM", false, ["encrypt", "decrypt"]);
const seal = async (s: string) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lock(), te.encode(s))); };
const open = async (s: string, of?: string) => { const [iv, d] = s.split("."); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await lock(of), un64(d))); };

async function access(): Promise<{ value: string; until: number }> {
  const [c] = await sql`select * from zlix.conn where id=1`;
  if (!c?.refresh) throw new Fail("reconnect", 401);
  let refresh = "";
  try { if (c.access && c.access_until > Date.now() + 3e5) return { value: await open(c.access), until: c.access_until }; refresh = await open(c.refresh); } catch { throw new Fail("reconnect", 401); }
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
  const [s] = await sql`select hash, used from zlix.sessions where hash=${h} and used > ${Date.now() - 120 * DAY}`;
  if (!s) throw new Fail("session", 401);
  if (s.used < Date.now() - DAY / 4) await sql`update zlix.sessions set used=${Date.now()} where hash=${h}`;
  return s.hash as string;
}
async function logout(me: string) {
  await sql`delete from zlix.sessions where hash=${me}`;
  const [{ n }] = await sql`select count(*)::int n from zlix.sessions`;
  if (!n) { // last device: let go of Gmail completely. Costs, check-ins and the list of served guests stay.
    const [c] = await sql`delete from zlix.conn returning refresh`; await sql`delete from zlix.notes`; await sql`delete from zlix.mail`;
    if (c?.refresh) try { await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: await open(c.refresh) }) }); } catch { /* already gone */ }
  }
  return { ok: true };
}

// ---- Watching the inbox
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const part = (p: any, t: string): string => p?.mimeType === t && p.body?.data ? td.decode(un64(p.body.data)) : (p?.parts || []).map((x: any) => part(x, t)).find(Boolean) || "";
const ent = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&rsquo;/g, "’").replace(/&amp;/g, "&");
export const text = (h: string) => ent(h.replace(/<(style|head|script)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "\n")).replace(/[\u00a0\u2007\u2009\u202f]/g, " ").replace(/[\s\u034f\ufeff]*\n[\s\u034f\ufeff]*/g, "\n");
export function describe(subject: string, from: string, t: string, plain: string) {
  const ref = (subject.match(/GYG[A-Z0-9]{6,}/) || t.match(/GYG[A-Z0-9]{6,}/) || [])[0] || null;
  const ds = [...t.matchAll(/([A-Z][a-z]+) (\d{1,2}), (\d{4})(?:, | at )(\d{1,2}):(\d\d) ([AP])M/g)].filter((m) => MON.includes(m[1])), d = ds[0]; // a change lists the new date first, then the old one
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
  if (/new review/i.test(subject)) return { kind: "review", ref: null, day: null, title: "New review", body: (t.match(/new review for your product\s*([\s\S]*?)Reply to review/i)?.[1] || "").replace(/\s+/g, " ").replace(/^.*?Buda Castle( within 2 Hours)?|^.*?Walking Tour/, "").replace(/^[\s.]+/, "").trim().slice(0, 240) || "No comment written." };
  if (/invoice is ready|payment is confirmed/i.test(subject)) return { kind: "money", ref: null, day: null, title: /invoice/i.test(subject) ? "Your invoice is ready" : "Payment on its way", body: (t.match(/([\d.,]+)\s*EUR/) || [])[1] ? "€" + t.match(/([\d.,]+)\s*EUR/)![1] : "" };
  if (/payment details/i.test(subject)) return { kind: "alert", ref: null, day: null, title: "Your payout details changed", body: "If this wasn’t you, open GetYourGuide now." };
  return null;
}
// Email HTML to the "| | Label value |" lines parse.js reads
export function lines(h: string) {
  const doc: any = new DOMParser().parseFromString(h, "text/html"), row = (r: any) => [...r.children].filter((c: any) => /^T[DH]$/i.test(c.tagName));
  const txt = (n: any): string => { let o = ""; for (const c of n.childNodes) o += c.nodeType === 3 ? c.data.replace(/[|*]/g, " ") : c.nodeType !== 1 || /^(STYLE|SCRIPT|TITLE)$/i.test(c.tagName) ? "" : /^STRONG$/i.test(c.tagName) ? " *" + txt(c).trim() + "* " : " " + txt(c) + " "; return o.replace(/\s+/g, " "); };
  return [...doc.querySelectorAll("tr")].filter((r: any) => !r.querySelector("table")).map((r: any) => "| | " + row(r).map((c: any) => txt(c).trim()).filter(Boolean).join(" | ") + " |").join("\n\n") +
    [...doc.querySelectorAll("a")].filter((a: any) => /^https:\/\//.test(a.getAttribute("href") || "") && /^\s*Open booking\s*$/.test(a.textContent)).slice(0, 1).map((a: any) => "\n\n[Open booking](" + a.getAttribute("href").replace(/[()\s]/g, encodeURIComponent) + ")").join("");
}
// A review: its number, stars (the label of the picture), tour and text
export function review(sub: string, h: string, at: number) {
  const p = text(h).split(/new review for your product\s*/i)[1]?.split(/\n\s*Reply to review/i)[0]?.trim(), n = +((h.match(/alt="([1-5]) stars?"/i) || [])[1] || 0);
  if (!p || !n) return null; const i = (p + "\n").indexOf("\n");
  return { rid: (sub.match(/\((\d+)\)\s*$/) || [])[1] || String(at), n, tour: p.slice(0, i).trim(), text: p.slice(i).replace(/^[\s.]+/, "").trim().slice(0, 3000), at };
}
// One email becomes one small record: a booking event, a guest message, a review, an invoice or a payment
export function digest(m: any): { k: string; e?: any; note: any } {
  const hd = (k: string) => (m.payload?.headers || []).find((x: any) => x.name.toLowerCase() === k)?.value || "", sub = hd("subject"), from = hd("from"), at = +m.internalDate, h = part(m.payload, "text/html"), pl = part(m.payload, "text/plain"), sn = ent(m.snippet || "");
  const note = describe(sub, from, text(h), pl || sn), eur = +((sn.match(/Amount\s+([\d.,]+)\s*EUR/) || [])[1] || "").replace(/,/g, "");
  if (/message@reply\.getyourguide/i.test(from)) return { k: "msg", e: { ref: note?.ref, text: (pl || sn).trim().slice(0, 900), at, who: from.replace(/<.*/, "").replace(/"/g, "").replace(/ via GetYourGuide/i, "").trim(), urgent: /^urgent/i.test(sub) }, note };
  if (!/notification\.getyourguide/i.test(from)) return { k: "no", note };
  if (/new review/i.test(sub)) { const e = review(sub, h, at); if (e && note) note.title = "New " + e.n + "-star review"; return e ? { k: "rev", e, note } : { k: "no", note }; }
  if (/payment is confirmed/i.test(sub) && eur) return { k: "paid", e: { at, eur }, note };
  if (/invoice is ready/i.test(sub) && eur) {
    const i = GYG.MON.indexOf((sn.match(/Period\s+\d+\s+([A-Z][a-z]+)/) || [])[1]), d = new Date(at);
    return i < 0 ? { k: "no", note } : { k: "inv", e: { m: d.getUTCFullYear() - (i > d.getUTCMonth() ? 1 : 0) + "-" + String(i + 1).padStart(2, "0"), eur }, note };
  }
  const e = GYG.one({ id: m.id, subject: sub, internalDate: at, plaintextBody: lines(h) });
  return e ? { k: "ev", e, note } : { k: "no", note };
}
const NOTIFY = "from:do-not-reply@notification.getyourguide.com ", ALL = NOTIFY + '(subject:booking OR subject:canceled OR subject:cancelled OR subject:"invoice is ready" OR subject:"payment is confirmed")';
// Looks for new emails. "most" is how many older ones may be read in the same go, the first time.
async function check(most: number) {
  const [c] = await sql`update zlix.conn set busy_until=${Date.now() + 6e4} where id=1 and refresh is not null and busy_until < ${Date.now()} returning *`;
  if (!c) return; // another check is running, or Gmail isn't connected
  try {
    const tok = await access(), g = async (p: string) => { const r = await fetch(GMAIL + p, { headers: { Authorization: "Bearer " + tok.value } }); if (!r.ok) throw new Fail("gmail " + r.status, 502); const t = await r.text(); return t ? JSON.parse(t) : {}; };
    const ids = async (q: string, size: number) => { const out: string[] = []; let t = ""; do { const j = await g("/messages?fields=messages/id,nextPageToken&maxResults=" + size + "&q=" + encodeURIComponent(q) + (t ? "&pageToken=" + t : "")); out.push(...(j.messages || []).map((m: any) => m.id)); t = j.nextPageToken || ""; } while (t && out.length < 5000); return out; };
    const add = async (L: string[], old: boolean) => { if (L.length) await sql`insert into zlix.mail(id, old) select x, ${old} from unnest(${L}::text[]) x on conflict do nothing`; };
    const now = Date.now(), since = c.listed && c.checked_at ? "after:" + Math.floor(c.checked_at / 1e3 - 7200) : "newer_than:2d";
    const [recent, a, b] = await Promise.all([ids("from:getyourguide.com -from:mkt.getyourguide.com " + since, 100), c.listed ? [] : ids(ALL, 500), c.listed ? [] : ids("from:message@reply.getyourguide.com newer_than:45d", 500)]);
    await add(recent, false); if (!c.listed) { await add([...a, ...b], true); await sql`update zlix.conn set listed=true where id=1`; }
    if (!c.reviews) { // once: also read the reviews from before this was built
      const L = await ids(NOTIFY + 'subject:"new review"', 500); await add(L, true);
      await sql`update zlix.mail set k='todo', old=true where k='no' and id = any(${L}::text[])`; await sql`update zlix.conn set reviews=true where id=1`;
    }
    const todo = [...await sql`(select id, old from zlix.mail where k='todo' and not old order by id limit 60) union all (select id, old from zlix.mail where k='todo' and old order by id desc limit ${most})`] as any[];
    const done: any[] = [], news: any[] = []; let i = 0, bad: any = null;
    await Promise.all(Array(8).fill(0).map(async () => { while (i < todo.length && !bad) { const x = todo[i++]; try {
      const m = await g("/messages/" + x.id + "?format=full"), d = digest(m); done.push({ id: x.id, k: d.k, data: d.e ? await seal(JSON.stringify(d.e)) : null });
      if (!x.old) news.push({ id: x.id, kind: d.note?.kind || "other", ref: d.note?.ref || null, day: d.note?.day || null, title: d.note?.title || "", body: d.note?.body || "", at: +m.internalDate });
    } catch (e) { if (e instanceof Fail && e.code === "gmail 404") done.push({ id: x.id, k: "no", data: null }); else bad = e; } } }));
    const fresh = news.length ? (await sql`insert into zlix.notes ${sql(news)} on conflict do nothing returning kind, at`).filter((x) => x.kind !== "other") : [];
    // Saved in one step, so a device that asks for "everything after number N" never misses one
    if (done.length) await sql`update zlix.mail m set k=x.k, data=x.data, seq=nextval('zlix.mail_seq') from unnest(${done.map((x) => x.id)}::text[], ${done.map((x) => x.k)}::text[], ${done.map((x) => x.data)}::text[]) x(id, k, data) where m.id=x.id`;
    await sql`update zlix.conn set checked_at=${now}, primed=true, seen_at=case when primed then seen_at else ${now} end where id=1`;
    await sql`delete from zlix.notes where at < ${now - 30 * DAY}`;
    if (c.primed && fresh.some((x) => x.at > now - DAY)) await push();
    if (bad && !done.length) throw bad;
  } finally { await sql`update zlix.conn set busy_until=0 where id=1`; }
}
// Everything a device doesn't have yet
async function sync(after: number) {
  const [c] = await sql`select checked_at, seen_at, seen, refresh is not null as on, listed, (select count(*)::int from zlix.mail where k='todo') as left, (select count(*)::int from zlix.mail) as total from zlix.conn where id=1`;
  if (!c?.on) throw new Fail("reconnect", 401);
  const rows = await sql`select id, seq, k, data from zlix.mail where seq > ${after} and k<>'no' order by seq`, [{ top }] = await sql`select coalesce(max(seq),0)::bigint top from zlix.mail`;
  return { seq: Math.max(top, ...rows.map((x) => x.seq)), rows: await Promise.all(rows.map(async (x) => [x.id, x.k, JSON.parse(await open(x.data))])), listed: c.listed, left: c.left, total: c.total, checked: c.checked_at, seen: { all: c.seen_at, ...c.seen },
    ...(top > after || !after ? { notes: (await notes()).notes } : {}) };
}
async function notes() {
  const [c] = await sql`select checked_at, seen_at, refresh is not null as on from zlix.conn where id=1`;
  return { connected: !!c?.on, checked: c?.checked_at || 0, seen: c?.seen_at || 0, notes: await sql`select id,kind,ref,day,title,body,at from zlix.notes where kind<>'other' order by at desc limit 60` };
}

const budapest = (t: number) => new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/Budapest" }).slice(0, 16);
// Every booking as it stands now, with its changes and your check-ins and ticket marks
async function bookings() {
  const ev = await Promise.all((await sql`select data from zlix.mail where k='ev'`).map(async (x) => JSON.parse(await open(x.data)))), by: any = {}, M: any = {};
  for (const e of ev.sort((a, b) => a.at - b.at)) (by[e.ref] = by[e.ref] || []).push(e);
  for (const x of await sql`select ref, f, data from zlix.marks where f in ('here', 'no', 'note', 'tix')`) try { (M[x.ref] = M[x.ref] || {})[x.f] = JSON.parse(await open(x.data, "zlix-marks:")); } catch { /* saved with an older secret */ }
  return Object.keys(by).flatMap((ref) => {
    const E = by[ref], b = E.find((e: any) => e.kind === "book"), t = b?.tour || ""; if (!b?.day || !b.n) return [];
    const g = { ref, b, day: b.day, time: b.time, n: b.n, tr: b.transport || 0, price: b.price || 0, m: M[ref] || {}, off: E.some((e: any) => e.kind === "cancel"), tour: /christmas/i.test(t) ? "Christmas Markets" : /bike/i.test(t) ? "E-Bike Tour" : /parliament to buda|highlights/i.test(t) ? "Highlights Walk" : t.slice(0, 80) };
    for (const e of E) if (e.kind === "change" && e.day) { g.day = e.day; g.time = e.time; if (e.n && e.n !== g.n) { g.tr = g.tr === g.n ? e.n : Math.min(g.tr, e.n); g.price = g.price / g.n * e.n; g.n = e.n; } }
    return [g];
  });
}
// At 22:00 in Budapest: one notification about tomorrow's tours. Nothing is sent when there are none.
async function evening() {
  const now = Date.now(), today = budapest(now); if (today.slice(11) < "22:00") return;
  const day = today.slice(0, 10), [go] = await sql`update zlix.conf set plan_day=${day} where plan_day<>${day} and exists(select 1 from zlix.conn where listed) returning id`; if (!go) return;
  try {
    const next = new Date(Date.parse(day + "T12:00Z") + DAY).toISOString().slice(0, 10), T: any = {}, many = (n: number, w: string) => n + " " + w + (n === 1 ? "" : "s"); let all = 0;
    for (const g of await bookings()) if (!g.off && g.day === next) {
      const x = T[g.time + " " + g.tour] = T[g.time + " " + g.tour] || { n: 0, tix: 0 }, [k, n] = String(g.m.tix === true ? "given" : g.m.tix || "").split(":");
      x.n += g.n; all += g.n; x.tix += k === "owe" ? +n || g.n : k === "given" ? 0 : g.tr;
    }
    const L = Object.keys(T).sort(); if (!L.length) return;
    await sql`insert into zlix.notes(id, kind, day, title, body, at) values(${"plan-" + next}, 'plan', ${next}, ${"Tomorrow: " + many(L.length, "tour") + ", " + many(all, "guest")}, ${L.map((k) => k + ": " + many(T[k].n, "guest") + ", " + (T[k].tix ? many(T[k].tix, "ticket") : "no tickets")).join("\n")}, ${now}) on conflict do nothing`;
    await push();
  } catch (e) { console.error("evening", e); await sql`update zlix.conf set plan_day='' where plan_day=${day}`; }
}
// Once an hour: write every guest whose tour is done to a list that can be read in Supabase
async function served() {
  const now = Date.now(), [go] = await sql`update zlix.conf set served_at=${now} where served_at < ${now - 36e5} and exists(select 1 from zlix.conn where listed) and not exists(select 1 from zlix.mail where k='todo') returning id`;
  if (!go) return;
  try {
    // A tour that started more than three hours ago is done
    const past = budapest(now - 108e5), rows: any[] = [], off: string[] = [], cents = (x: number) => Math.round(x * 100) / 100;
    for (const g of await bookings()) {
      if (g.off || g.day + " " + g.time > past) { off.push(g.ref); continue; }
      rows.push({ tour_date: g.day, tour_time: g.time, tour: g.tour, guest: g.b.name || "", phone: g.b.phone || null, language: g.b.tourLang || g.b.lang || null, guests: g.n, with_transport: g.tr, price_eur: cents(g.price), your_share_eur: cents(g.price * .7), checked_in: g.m.here ?? null, no_show: !!g.m.no, note: g.m.note || null, booking: g.ref });
    }
    await sql.begin(async (t) => {
      if (off.length) await t`delete from zlix.served_guests where booking = any(${off}::text[])`;
      for (let i = 0; i < rows.length; i += 500) await t`insert into zlix.served_guests ${t(rows.slice(i, i + 500))} on conflict(booking) do update set tour_date=excluded.tour_date, tour_time=excluded.tour_time, tour=excluded.tour, guest=excluded.guest, phone=excluded.phone, language=excluded.language, guests=excluded.guests, with_transport=excluded.with_transport, price_eur=excluded.price_eur, your_share_eur=excluded.your_share_eur, checked_in=coalesce(excluded.checked_in, zlix.served_guests.checked_in), no_show=excluded.no_show, note=excluded.note`;
    });
    // For checking the reviews page: only how many reviews have 5, 4, 3, 2 and 1 stars
    const R = new Map(); for (const x of await sql`select data from zlix.mail where k='rev' order by seq desc`) { const r = JSON.parse(await open(x.data)), o = R.get(r.rid); if (!o || o.at < r.at) R.set(r.rid, r); }
    console.log("stars", [5, 4, 3, 2, 1].map((n) => [...R.values()].filter((r) => r.n === n).length).join(" "));
  } catch (e) { console.error("served", e); }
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
async function push(only?: string): Promise<number> {
  const { pub, key } = await vapid(), to = only ? [{ endpoint: only }] : await sql`select endpoint from zlix.push`;
  const got = await Promise.all(to.map(async ({ endpoint }: any) => {
    const h = b64(te.encode('{"typ":"JWT","alg":"ES256"}')) + "." + b64(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 36e3, sub: HOME })));
    const jwt = h + "." + b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(h)));
    const r = await fetch(endpoint, { method: "POST", headers: { Authorization: `vapid t=${jwt}, k=${pub}`, TTL: "43200", Urgency: "high" } }).catch(() => null);
    console.log("push", new URL(endpoint).hostname, r?.status || "no answer", r && !r.ok ? (await r.text()).slice(0, 200) : "");
    // The address no longer works. The app sees that when it opens, and signs up again with a new one.
    if (r && [400, 401, 403, 404, 410].includes(r.status)) await sql`delete from zlix.push where endpoint=${endpoint}`;
    return r?.status || 0;
  }));
  return Math.max(0, ...got);
}
async function subscribe(me: string, b: any) {
  let u: URL; try { u = new URL(String(b.endpoint)); } catch { throw new Fail("endpoint"); }
  if (u.protocol !== "https:" || !/(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname)) throw new Fail("endpoint");
  await vapid(); // first, because making new keys clears old subscriptions
  await sql`insert into zlix.push values(${u.href}, ${me}) on conflict(endpoint) do update set session=excluded.session`; const status = await push(u.href); return { ok: status >= 200 && status < 300, status };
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
    if (at === "cron") { const [c] = await sql`select cron_key from zlix.conf`; if (await sha(q.headers.get("x-cron") || "") !== await sha(c.cron_key)) throw new Fail("session", 401); await check(40); await evening(); await served(); return send({ ok: true }); }
    const b = await q.json().catch(() => ({}));
    if (at === "session") return send(await session(b));
    const me = await who(q);
    if (at === "sync") return send(await sync(+b.after || 0));
    if (at === "check") { let late = false; try { await check(0); } catch (e) { if (!(e instanceof Fail) || e.status === 401) throw e; late = true; } return send({ ...await sync(+b.after || 0), late, ...(b.after === undefined ? await notes() : {}) }); }
    if (at === "seen") { if (["msg", "book", "gyg"].includes(b.tab)) await sql`update zlix.conn set seen=seen || jsonb_build_object(${b.tab}::text, ${Math.min(Date.now(), +b.at || 0)}::bigint) where id=1`; else await sql`update zlix.conn set seen_at=greatest(seen_at, ${Math.min(Date.now(), +b.at || 0)}) where id=1`; return send({ ok: true }); }
    if (at === "key") return send({ key: (await vapid()).pub });
    if (at === "push") return send(await subscribe(me, b));
    if (at === "resume") { const [r] = await sql`update zlix.push set session=${me} where endpoint=${String(b.endpoint || "")} returning endpoint`; return send({ on: !!r }); }
    if (at === "test") { const [r] = await sql`select endpoint from zlix.push where endpoint=${String(b.endpoint || "")}`, status = r ? await push(r.endpoint) : 410; return send({ ok: status >= 200 && status < 300, status }); }
    if (at === "quiet") { await sql`delete from zlix.push where endpoint=${String(b.endpoint || "")}`; return send({ ok: true }); }
    if (at === "others") return send({ out: (await sql`delete from zlix.sessions where hash<>${me} returning hash`).length });
    if (at === "logout") return send(await logout(me));
    return send({ error: "unknown" }, 404);
  } catch (e) { if (e instanceof Fail) return send({ error: e.code }, e.status); console.error(e); return send({ error: "server" }, 500); }
}
Deno.serve(handle);
