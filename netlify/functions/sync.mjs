// Keeps Matt's list in step across devices. Called by the app as POST /.netlify/functions/sync.
// Data lives in Netlify Blobs (store "box-office"), so there is nothing to set up.
// The first passphrase ever sent becomes the key; every later request must use the same one.
// Body: { key, rev, changes: [{ c: "movies"|"picks", id, doc|null, t }] }
// Each film keeps its newest version (t = when it was last changed); null = deleted.
import { getStore } from "@netlify/blobs";

const COLLS = ["movies", "picks"];
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = async s => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("box-office:" + s))).toString("hex");

export default async req => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body;
  try { body = await req.json(); } catch (e) { return json({ error: "bad request" }, 400); }
  const key = String(body.key || "");
  if (key.length < 6) return json({ error: "The passphrase needs at least 6 characters" }, 400);
  const store = getStore({ name: "box-office", consistency: "strong" });

  const hash = await sha(key);
  let auth = await store.get("auth", { type: "json" });
  if (!auth) {
    await store.setJSON("auth", { hash, created: new Date().toISOString() }, { onlyIfNew: true });
    auth = await store.get("auth", { type: "json" });
  }
  if (!auth || auth.hash !== hash) return json({ error: "Wrong passphrase" }, 401);

  const changes = Array.isArray(body.changes) ? body.changes : [];
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await store.getWithMetadata("data", { type: "json" });
    const data = cur?.data || { rev: 0, movies: {}, picks: {}, gone: {} };
    let changed = false;
    for (const ch of changes) {
      if (!COLLS.includes(ch?.c) || typeof ch.id !== "string" || !ch.id) continue;
      const t = +ch.t || 0, path = ch.c + "/" + ch.id, have = data[ch.c][ch.id];
      const haveT = have ? +have._t || 0 : (data.gone[path] ?? -1);
      // newer wins; a device's untimed copy (t=0) only fills gaps
      if (t < haveT || (t === haveT && (have || data.gone[path] !== undefined))) continue;
      if (ch.doc && typeof ch.doc === "object") { data[ch.c][ch.id] = { ...ch.doc, _t: t }; delete data.gone[path]; }
      else { delete data[ch.c][ch.id]; data.gone[path] = t; }
      changed = true;
    }
    if (!changed) {
      if (body.rev === data.rev) return json({ rev: data.rev, same: true });
      return json(data);
    }
    data.rev = (data.rev || 0) + 1;
    const res = await store.setJSON("data", data, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (res.modified) return json(data);
  }
  return json({ error: "Busy, try again" }, 503);
};
