// Zlix Tours: the check-in page for guides. You decide which guide sees which day. Guides never get prices, messages, notes or your Gmail.
import postgres from "npm:postgres@3.4.5";
const SITE = "https://estiuk726.github.io", DAY = 864e5, KEEP = 30 * DAY;
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20, types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => +x } } });
const te = new TextEncoder(), td = new TextDecoder(), SECRET = () => Deno.env.get("GOOGLE_CLIENT_SECRET")!.trim();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(Array.from(new Uint8Array(b as ArrayBuffer), (x) => String.fromCharCode(x)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const sha = async (s: string) => b64(await crypto.subtle.digest("SHA-256", te.encode(s)));
const keys: Record<string, Promise<CryptoKey>> = {}, lock = (of: string) => keys[of] ??= crypto.subtle.digest("SHA-256", te.encode(of + SECRET())).then((d) => crypto.subtle.importKey("raw", d, "AES-GCM", false, ["encrypt", "decrypt"]));
const seal = async (s: string) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lock("zlix-marks:"), te.encode(s))); };
const open = async (s: string, of: string) => { const [iv, d] = s.split("."); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await lock(of), un64(d)))); };
class Fail extends Error { constructor(public code: string, public status = 400) { super(code); } }
const today = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Budapest" }).slice(0, 10), isDay = (d: unknown) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d);

// 12 characters without look-alikes such as 0 and o: far too many to guess
const LET = "abcdefghjkmnpqrstuvwxyz23456789";
const password = () => { let o = ""; while (o.length < 12) for (const x of crypto.getRandomValues(new Uint8Array(24))) if (x < 248 && o.length < 12) o += LET[x % 31]; return o; };
const pretty = (p: string) => p.match(/.{4}/g)!.join("-"), passHash = (p: string) => sha("guide:" + SECRET() + ":" + p.toLowerCase().replace(/[^a-z0-9]/g, ""));

// Booking emails, already read once, stay in memory so a refresh is quick
const mem = new Map<string, { seq: number; e: any }>();
async function bookings() {
  const now = await sql`select id, seq from zlix.mail where k='ev'`, ids = new Set(now.map((x) => x.id)), need = now.filter((x) => mem.get(x.id)?.seq !== x.seq).map((x) => x.id);
  for (const id of mem.keys()) if (!ids.has(id)) mem.delete(id);
  if (need.length) await Promise.all((await sql`select id, seq, data from zlix.mail where k='ev' and id = any(${need}::text[])`).map(async (x) => mem.set(x.id, { seq: x.seq, e: await open(x.data, "zlix:") })));
  const by: Record<string, any[]> = {}; for (const { e } of [...mem.values()].sort((a, b) => a.e.at - b.e.at)) (by[e.ref] = by[e.ref] || []).push(e);
  return Object.entries(by).flatMap(([ref, E]) => {
    const b = E.find((e) => e.kind === "book"), t = b?.tour || ""; if (!b?.day || !b.n || E.some((e) => e.kind === "cancel")) return [];
    const g = { ref, day: b.day, time: b.time, n: b.n, tr: b.transport || 0, name: b.name || "", party: b.party || "", lang: b.lang || "", phone: b.phone || "", slot: "", tour: /christmas/i.test(t) ? "Christmas Markets" : /bike/i.test(t) ? "E-Bike Tour" : /parliament to buda|highlights/i.test(t) ? "Highlights Walk" : t.slice(0, 80) };
    for (const e of E) if (e.kind === "change" && e.day) { g.day = e.day; g.time = e.time; if (e.n && e.n !== g.n) { g.tr = g.tr === g.n ? e.n : Math.min(g.tr, e.n); g.n = e.n; g.party = ""; } }
    g.slot = g.time + " " + g.tour; return [g];
  });
}

// ---- For you: the same sign-in as the rest of the app
async function owner(q: Request) {
  const [s] = await sql`select 1 from zlix.sessions where hash=${await sha((q.headers.get("authorization") || "").replace(/^Bearer /, ""))} and used > ${Date.now() - 120 * DAY}`;
  if (!s) throw new Fail("session", 401);
}
async function overview() {
  const t = today(), slots: Record<string, string[]> = {};
  for (const g of await bookings()) if (g.day >= t) { const L = slots[g.day] = slots[g.day] || []; if (!L.includes(g.slot)) L.push(g.slot); }
  for (const d in slots) slots[d].sort();
  const D = await sql`select guide, day, slots, phones from zlix.guide_days where day >= ${t} order by day`;
  return { slots, guides: (await sql`select id, name, seen from zlix.guides order by lower(name)`).map((g) => ({ ...g, days: D.filter((x) => x.guide === g.id).map(({ day, slots, phones }) => ({ day, slots, phones })) })) };
}
async function manage(at: string, b: any) {
  const id = String(b.id || ""); let extra = {};
  if (at === "add") {
    const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 40), p = password(), key = crypto.randomUUID(); if (!name) throw new Fail("name");
    await sql`insert into zlix.guides(id, name, pass, created) values(${key}, ${name}, ${await passHash(p)}, ${Date.now()})`; extra = { id: key, password: pretty(p) };
  } else if (at === "renew") { // a new password also signs the guide out everywhere
    const p = password(), h = await passHash(p); await sql`with u as (update zlix.guides set pass=${h} where id=${id} returning id) delete from zlix.guide_sessions where guide in (select id from u)`; extra = { id, password: pretty(p) };
  } else if (at === "remove") await sql`delete from zlix.guides where id=${id}`;
  else if (at === "allow") {
    if (!isDay(b.day) || b.day < today()) throw new Fail("day");
    const s = Array.isArray(b.slots) ? b.slots.map(String).slice(0, 20) : [];
    if (b.on) await sql`insert into zlix.guide_days(guide, day, slots, phones) select id, ${b.day}, ${s}::text[], ${!!b.phones} from zlix.guides where id=${id} on conflict(guide, day) do update set slots=excluded.slots, phones=excluded.phones`;
    else await sql`delete from zlix.guide_days where guide=${id} and day=${b.day}`;
    await sql`delete from zlix.guide_days where day < ${today()}`;
  }
  return { ...await overview(), ...extra };
}

// ---- For guides
async function login(b: any) {
  const [g] = await sql`select id from zlix.guides where pass=${await passHash(String(b.password || "").slice(0, 100))}`;
  if (!g) { await new Promise((o) => setTimeout(o, 600)); throw new Fail("password", 401); }
  const s = b64(crypto.getRandomValues(new Uint8Array(32)));
  await sql`delete from zlix.guide_sessions where used < ${Date.now() - KEEP}`;
  await sql`insert into zlix.guide_sessions values(${await sha(s)}, ${g.id}, ${Date.now()})`;
  await sql`update zlix.guides set seen=${Date.now()} where id=${g.id}`; return { session: s };
}
async function list(q: Request, b: any) {
  const h = await sha((q.headers.get("authorization") || "").replace(/^Bearer /, "")), now = Date.now();
  const [me] = await sql`select g.id, g.name, s.used from zlix.guide_sessions s join zlix.guides g on g.id=s.guide where s.hash=${h} and s.used > ${now - KEEP}`;
  if (!me) throw new Fail("session", 401);
  if (b.out) { await sql`delete from zlix.guide_sessions where hash=${h}`; return { out: true }; }
  if (me.used < now - 6e4) { await sql`update zlix.guide_sessions set used=${now} where hash=${h}`; await sql`update zlix.guides set seen=${now} where id=${me.id}`; }
  // Only days you allowed, and only until the end of that day
  const days = await sql`select day, slots, phones from zlix.guide_days where guide=${me.id} and day >= ${today()} order by day`, all = days.length ? await bookings() : [];
  const sees = (g: any) => days.find((d) => d.day === g.day && (!d.slots.length || d.slots.includes(g.slot))), mine = all.filter(sees);
  // Check-ins from this guide: [booking, detail, value, time]. Anything outside their list is ignored.
  const skew = +b.now ? now - +b.now : 0, P = new Map<string, any[]>();
  for (const p of (Array.isArray(b.put) ? b.put : []).slice(0, 300)) {
    const g = Array.isArray(p) && mine.find((x) => x.ref === p[0]), v = p?.[2], at = Math.round(Math.min(now, +p?.[3] + skew)); if (!g || !(at > now - 2 * DAY)) continue;
    const ok = p[1] === "here" ? Number.isInteger(v) && v >= 0 && v <= g.n : p[1] === "no" ? typeof v === "boolean" : p[1] === "tix" ? g.tr > 0 && (v === "given" || v === "") : false;
    if (ok) P.set(g.ref + p[1], [g.day, g.ref, p[1], at, await seal(JSON.stringify(v || null))]);
  }
  if (P.size) { const L = [...P.values()], col = (i: number) => L.map((x) => String(x[i]));
    await sql.begin(async (t) => { // the same lock as zlix-marks, so your devices never miss one
      await t`select pg_advisory_xact_lock(72601)`;
      await t`insert into zlix.marks as m(day, ref, f, at, seq, data) select x.d, x.r, x.f, x.a::bigint, nextval('zlix.marks_seq'), x.v from unnest(${col(0)}::text[], ${col(1)}::text[], ${col(2)}::text[], ${col(3)}::text[], ${col(4)}::text[]) x(d, r, f, a, v) on conflict(day, ref, f) do update set at=excluded.at, seq=excluded.seq, data=excluded.data where excluded.at >= m.at`;
    }); }
  const M: Record<string, any> = {};
  if (mine.length) await Promise.all((await sql`select day, ref, f, data from zlix.marks where f in ('here', 'no', 'tix') and day = any(${days.map((d) => d.day)}::text[])`).map(async (x) => { (M[x.day + x.ref] = M[x.day + x.ref] || {})[x.f] = await open(x.data, "zlix-marks:"); }));
  return { name: me.name, days: days.map((d) => ({ day: d.day, guests: mine.filter((g) => g.day === d.day).map((g) => {
    const m = M[g.day + g.ref] || {}, [k, n] = String(m.tix === true ? "given" : m.tix || "").split(":");
    // buy: tickets you promised to buy for a guest who booked none
    return { ref: g.ref, time: g.time, tour: g.tour, name: g.name, n: g.n, party: g.party, lang: g.lang, tr: g.tr, buy: !g.tr && (k === "owe" || k === "paid") ? +n || g.n : 0, here: m.here || 0, no: !!m.no, given: g.tr > 0 && k === "given", ...(d.phones ? { phone: g.phone } : {}) };
  }).sort((a, b) => a.time.localeCompare(b.time) || a.tour.localeCompare(b.tour) || a.name.localeCompare(b.name)) })) };
}

export async function handle(q: Request): Promise<Response> {
  const head = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
  if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  const send = (b: unknown, status = 200) => Response.json(b, { status, headers: head }), at = new URL(q.url).pathname.replace(/\/+$/, "").split("/").pop() || "";
  try {
    if (q.method !== "POST") return send({ error: "unknown" }, 404);
    const b = (await q.json().catch(() => null)) || {};
    if (at === "login") return send(await login(b));
    if (at === "list") return send(await list(q, b));
    if (["guides", "add", "renew", "remove", "allow"].includes(at)) { await owner(q); return send(await manage(at, b)); }
    return send({ error: "unknown" }, 404);
  } catch (e) { if (e instanceof Fail) return send({ error: e.code }, e.status); console.error(e); return send({ error: "server" }, 500); }
}
Deno.serve(handle);
