import { duelArmour as armour } from '../public/duel-rules.js';
import { IDLE_MS, STALE_MS } from '../public/duel-window.js';
import { FIELD_RADIUS, inField } from '../public/field.js';
/** Short-lived two-player rooms. Clients simulate movement and hit detection.
 * D1 arbitrates squad membership, the battle clock, damage budgets and results.
 * Tokens never travel to a rival and only their digests persist in storage.
 */
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const WAIT = 600_000;
const LOBBY_IDLE = 45_000;
const START = 4_000;
const MATCH = 300_000;
const BURST = 4_000;
const PER_MS = 2;
const MAX_BODY = 18_000;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const reject = (error: string, status = 400) => Response.json({ error }, { status, headers });
type Seat = 0 | 1;
type Room = {
  code: string;
  map: number;
  startAt: number | null;
  expiresAt: number;
  leftBy: Seat | null;
  pilot0: number;
  pilot1: number | null;
  seen0: number;
  seen1: number | null;
  hp0: number;
  hp1: number | null;
  pose: string | null;
  signal: string | null;
};

function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => alphabet[n & 31]).join("");
}
async function digest(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

async function readBody(request: Request) {
  if (!request.body || Number(request.headers.get("content-length")) > MAX_BODY) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((length += value.byteLength) > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode()) as Record<string, unknown> | null;
}

const index = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 3;
function validPose(p: unknown) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return false;
  const bounds: Record<string, number> = { x: FIELD_RADIUS + .01, z: FIELD_RADIUS + .01, y: 9, yaw: 3.15, n: 1e6 };
  if (!Object.keys(bounds).every(k => Object.hasOwn(p, k))) return false;
  const { x, z } = p as Record<string, unknown>;
  if (typeof x !== 'number' || typeof z !== 'number' || !inField(x, z)) return false;
  return Object.entries(p).every(([key, v]) => {
    if (!Number.isFinite(v)) return false;
    if (key === "x" || key === "z" || key === "yaw") return Math.abs(v) <= bounds[key];
    if (key === "y") return v >= -.1 && v <= bounds.y;
    if (key === "a") return Number.isInteger(v) && Math.abs(v) <= 100;
    return /^[nfbcdeghijk]$/.test(key) && Number.isInteger(v) && v >= 0 && v <= 1e6;
  });
}

// Project only the opposing peer's public data. The seat is always a literal
// 0 or 1 selected below, never a value interpolated directly from a request.
function projection(slot: Seat, wantSignal = false) {
  const other = 1 - slot;
  return `code,map,startAt,expiresAt,leftBy,pilot0,pilot1,seen0,seen1,hp0,hp1,
    pose${other} AS pose,${wantSignal ? "signal" + other : "NULL"} AS signal`;
}

function view(row: Room, slot: Seat, now: number, token?: string) {
  const { code, map, startAt, pilot0, pilot1, seen0, seen1, expiresAt, leftBy } = row;
  const hp = [row.hp0 / armour[pilot0], pilot1 == null ? 1 : (row.hp1 ?? 0) / armour[pilot1]];
  let winner = null, reason = null;
  if (startAt == null || seen1 == null) {
    if (leftBy != null) reason = "left";
    else if (now >= expiresAt || now >= seen0 + LOBBY_IDLE) return reject("expired", 410);
  } else if (row.hp0 === 0 || row.hp1 === 0) {
    winner = row.hp0 === 0 ? 1 : 0;
    reason = "ko";
  } else if (leftBy != null) {
    winner = 1 - leftBy;
    reason = "left";
  } else {
    // Choose whichever deadline was reached first, even when both peers
    // reconnect long after the match. A stale peer cannot revive a room.
    const lossAt = Math.min(seen0, seen1) + IDLE_MS;
    if (now >= lossAt && lossAt < expiresAt) {
      winner = seen0 === seen1 ? 2 : seen0 < seen1 ? 1 : 0;
      reason = "timeout";
    } else if (now >= expiresAt) {
      winner = hp[0] === hp[1] ? 2 : hp[0] > hp[1] ? 0 : 1;
      reason = "expired";
    }
  }
  const peerSeen = slot === 0 ? seen1 : seen0;
  const peerIdle = startAt == null || peerSeen == null ? 0 : Math.max(0, now - Math.max(startAt, peerSeen));
  // A suspended player may have no pose yet. Keep the private marker out
  // of the public movement protocol, including during the countdown.
  const pose = row.pose ? JSON.parse(row.pose) : null;
  const peerAway = pose?._away === 1;
  if (peerAway) delete pose._away;
  return Response.json({
    code, map, now, startAt, slot, token, pilots: [pilot0, pilot1], hp,
    peerIdle, peerAway, pose: pose?.n != null ? pose : null, signal: row.signal ?? undefined, winner, reason,
  }, { headers });
}

async function create(db: D1Database, pilot: number, map: number, now: number) {
  const token = "0." + crypto.randomUUID();
  const auth = await digest(token);
  const cleanup = db.prepare("DELETE FROM duels WHERE expiresAt < ?").bind(now - 60_000);
  const insert = db.prepare(`INSERT INTO duels
    (code,map,expiresAt,pilot0,auth0,seen0,hp0,bank0)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING RETURNING ${projection(0)}`);
  for (let attempt = 0; attempt < 4; attempt++) {
    const [, result] = await db.batch<Room>([
      cleanup, insert.bind(code(), map, now + WAIT, pilot, auth, now, armour[pilot], BURST),
    ]);
    const row = result.results[0];
    if (row) return view(row, 0, now, token);
  }
  return reject("network", 503);
}

async function join(db: D1Database, code: string, pilot: number, now: number) {
  const token = "1." + crypto.randomUUID();
  const row = await db.prepare(`UPDATE duels SET pilot1=?1,auth1=?2,hp1=?3,bank1=?4,
    seen0=?5,seen1=?5,startAt=?6,expiresAt=?7
    WHERE code=?8 AND pilot1 IS NULL AND leftBy IS NULL AND expiresAt>?5 AND seen0>?9
    RETURNING ${projection(1)}`)
    .bind(pilot, await digest(token), armour[pilot], BURST, now, now + START,
          now + START + MATCH, code, now - LOBBY_IDLE).first<Room>();
  if (row) return view(row, 1, now, token);
  const room = await db.prepare("SELECT pilot1 FROM duels WHERE code=?").bind(code).first<{pilot1: number | null}>();
  if (!room) return reject("missing", 404);
  return room.pilot1 == null ? reject("expired", 410) : reject("full", 409);
}

// Never write through an expired clock, a timeout, a disconnect, or a KO.
// Keeping both pilots in the same row serializes simultaneous lethal hits.
const active = `code=?1 AND expiresAt>?2 AND leftBy IS NULL AND hp0>0
  AND ((startAt IS NULL AND seen0>?2-${LOBBY_IDLE})
    OR (startAt IS NOT NULL AND hp1>0 AND min(seen0,seen1)>?2-${IDLE_MS}))`;

async function update(db: D1Database, room: string, token: string, data: Record<string, unknown>, now: number) {
  const slot: Seat = token[0] === "1" ? 1 : 0;
  const other = 1 - slot;
  const auth = await digest(token);
  const cols = projection(slot, data.wantSignal === true);
  const where = `${active} AND auth${slot}=?3`;
  let row;
  if (data.action === "leave") {
    row = await db.prepare(`UPDATE duels SET leftBy=${slot},signal0=NULL,signal1=NULL
      WHERE ${where} RETURNING ${cols}`).bind(room, now, auth).first<Room>();
  } else {
    const { seq, pose, damage = 0, signal, away = false } = data;
    if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 1 ||
        typeof away !== "boolean" || (pose != null && !validPose(pose)) ||
        typeof damage !== "number" || !Number.isFinite(damage) || damage < 0 ||
        (signal != null && (typeof signal !== "string" || signal.length > 10_000))) return reject("invalid");

    // Each seq transfers one damage delta exactly once. Replays read current
    // state below. Credit is based on elapsed server time, not packet count.
    const credit = `min(${BURST},bank${slot}+${PER_MS}*max(0,?2-max(startAt,seen${slot})))`;
    const debit = `min(?6,${credit})`;
    // SQLite evaluates every SET expression on the original row. A stale
    // or suspended pilot's first packet restores contact but cannot replay
    // accumulated hits. This gate applies to both seats in the same write.
    const suspended = (seat: number) => `json_extract(pose${seat},'$._away') IS NOT NULL`;
    const live = `startAt<=?2 AND max(startAt,min(seen0,seen1))>=?2-${STALE_MS}
      AND ?8=0 AND NOT (${suspended(0)} OR ${suspended(1)})`;
    // Mark the last pose without a migration. Repeated background pings
    // cannot keep a suspended pilot in the match past the idle deadline.
    row = await db.prepare(`UPDATE duels SET seq${slot}=?4,
      pose${slot}=CASE
        WHEN ?8=1 THEN json_set(coalesce(?5,pose${slot},'{}'),'$._away',1)
        WHEN ?5 IS NOT NULL THEN ?5
        WHEN ${suspended(slot)} THEN json_remove(pose${slot},'$._away')
        ELSE pose${slot} END,
      seen${slot}=CASE WHEN ?8=1 AND ${suspended(slot)} THEN seen${slot} ELSE max(seen${slot},?2) END,
      signal${slot}=coalesce(?7,signal${slot}),
      bank${slot}=CASE WHEN ${live} THEN ${credit}-${debit} ELSE bank${slot} END,
      hp${other}=CASE WHEN ${live} THEN max(0,hp${other}-${debit}) ELSE hp${other} END
      WHERE ${where} AND seq${slot}<?4 RETURNING ${cols}`)
      .bind(room, now, auth, seq, pose == null ? null : JSON.stringify(pose),
            Math.min(BURST, Math.floor(damage)), signal ?? null, away ? 1 : 0).first<Room>();
  }
  row ??= await db.prepare(`SELECT ${cols} FROM duels WHERE code=? AND auth${slot}=?`)
    .bind(room, auth).first<Room>();
  return row ? view(row, slot, now) : reject("denied", 403);
}

export async function duel(request: Request, db: D1Database): Promise<Response> {
  if (request.method !== "POST") return reject("invalid", 405);
  if (request.headers.get("sec-fetch-site") === "cross-site") return reject("denied", 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reject("invalid", 415);
  }
  const data = await readBody(request).catch(() => null);
  if (!data) return reject("invalid");
  const { action, code, token, pilot, map } = data;
  const now = Date.now();
  try {
    if (action === "create") {
      if (!index(pilot) || typeof map !== "number" || !Number.isInteger(map) || map < 0 || map > 7) return reject("invalid");
      return await create(db, pilot, map, now);
    }
    if (typeof code !== "string" || !/^[A-Z0-9]{6}$/.test(code)) return reject("invalid");
    if (action === "join" && index(pilot)) return await join(db, code, pilot, now);
    if (action !== "sync" && action !== "leave") return reject("invalid");
    if (typeof token !== "string" || !/^[01]\.[0-9a-f-]{36}$/.test(token)) return reject("denied", 403);
    return await update(db, code, token, data, now);
  } catch {
    // Keep bind parameters and room credentials out of errors and logs.
    return reject("network", 503);
  }
}
