// Zlix Tours: keeps check-ins, ticket marks and notes the same on every signed-in device. Stored encrypted, like the bookings.
import postgres from "npm:postgres@3.4.5";
const SITE = "https://estiuk726.github.io", DAY = 864e5;
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 20, types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => +x } } });
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(Array.from(new Uint8Array(b as ArrayBuffer), (x) => String.fromCharCode(x)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const sha = async (s: string) => b64(await crypto.subtle.digest("SHA-256", te.encode(s)));
const lock = async () => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode("zlix-marks:" + Deno.env.get("GOOGLE_CLIENT_SECRET")!.trim())), "AES-GCM", false, ["encrypt", "decrypt"]);
const seal = async (s: string) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lock(), te.encode(s))); };
const open = async (s: string) => { const [iv, d] = s.split("."); return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await lock(), un64(d))); };
const good = (p: any) => Array.isArray(p) && /^\d{4}-\d\d-\d\d$/.test(p[0]) && /^[A-Za-z0-9]{2,40}$/.test(p[1]) && ["here", "tix", "no", "note", "manual", "cost", "done"].includes(p[2]) && +p[4] > 0 && JSON.stringify(p[3] ?? null).length < 4000;

Deno.serve(async (q: Request) => {
  const head = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
  if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  const send = (b: unknown, status = 200) => Response.json(b, { status, headers: head });
  try {
    if (q.method !== "POST") return send({ error: "unknown" }, 404);
    const me = await sha((q.headers.get("authorization") || "").replace(/^Bearer /, ""));
    const [s] = await sql`select 1 from zlix.sessions where hash=${me} and used > ${Date.now() - 120 * DAY}`;
    if (!s) return send({ error: "session" }, 401);
    const b = await q.json().catch(() => ({})), now = Date.now(), skew = +b.now ? now - +b.now : 0, after = +b.after || 0;
    // [day, booking, detail, value, time]. The newest time wins. Times are corrected for a device whose clock is off.
    const P = [...new Map((Array.isArray(b.put) ? b.put : []).slice(0, 500).filter(good).map((p: any) => [p.slice(0, 3).join(), p])).values()] as any[];
    if (P.length) {
      const data = await Promise.all(P.map((p) => seal(JSON.stringify(p[3] ?? null)))), col = (i: number) => P.map((p) => p[i]);
      // One writer at a time, so a device that asks for "everything after number N" never misses one
      await sql.begin(async (t) => {
        await t`select pg_advisory_xact_lock(72601)`;
        await t`insert into zlix.marks as m(day, ref, f, at, seq, data) select x.d, x.r, x.f, x.a::bigint, nextval('zlix.marks_seq'), x.v from unnest(${col(0)}::text[], ${col(1)}::text[], ${col(2)}::text[], ${P.map((p) => String(Math.round(Math.min(now, +p[4] + skew))))}::text[], ${data}::text[]) x(d, r, f, a, v)
          on conflict(day, ref, f) do update set at=excluded.at, seq=excluded.seq, data=excluded.data where excluded.at >= m.at`;
      });
    }
    // What is new, plus how the details just sent ended up
    const rows = await sql`select day, ref, f, seq, data from zlix.marks where seq > ${after} or (day, ref, f) in (select * from unnest(${P.map((p) => p[0])}::text[], ${P.map((p) => p[1])}::text[], ${P.map((p) => p[2])}::text[])) order by seq`;
    return send({ seq: Math.max(after, ...rows.map((x) => x.seq)), rows: await Promise.all(rows.map(async (x) => [x.day, x.ref, x.f, JSON.parse(await open(x.data))])) });
  } catch (e) { console.error(e); return send({ error: "server" }, 500); }
});
