// Looks up a film or series on JustWatch: details, poster and streaming offers in NL and FR.
// Called by the app as /.netlify/functions/lookup?q=<title>. No API key needed.
const API = "https://apis.justwatch.com/graphql";
const HEAD = { "content-type": "application/json", "user-agent": "Mozilla/5.0" };
const SEARCH = `query S($q: String!, $c: Country!, $l: Language!) { popularTitles(country:$c, filter:{searchQuery:$q}, first:8) { edges { node { id objectType
  content(country:$c, language:$l){ title originalReleaseYear posterUrl runtime shortDescription genres{ translation(language:$l) } credits{ name role } }
  } } } }`;
const OFFERS = `query N($id: ID!, $c: Country!){ node(id:$id){ ... on MovieOrShow { offers(country:$c, platform:WEB){ monetizationType package{ clearName } } } } }`;
const KINDS = ["FLATRATE", "FREE", "ADS", "RENT", "BUY"];

async function gql(query, variables) {
  const r = await fetch(API, { method: "POST", headers: HEAD, body: JSON.stringify({ query, variables }) });
  if (!r.ok) throw new Error("justwatch " + r.status);
  const j = await r.json();
  if (!j.data) throw new Error("justwatch error");
  return j.data;
}
const offers = list => {
  const seen = new Map();
  for (const o of list || []) {
    if (!KINDS.includes(o.monetizationType)) continue;
    const k = o.package.clearName + "|" + o.monetizationType;
    if (!seen.has(k)) seen.set(k, { name: o.package.clearName, kind: o.monetizationType.toLowerCase() });
  }
  return [...seen.values()];
};
const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });

export default async req => {
  const typed = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 120);
  if (!typed) return json({ error: "missing-title" }, 400);
  const m = typed.match(/^(.*?)[\s(]*((?:19|20)\d\d)\)?\s*$/);
  const q = m ? m[1].trim() : typed, year = m ? +m[2] : null;
  const kind = new URL(req.url).searchParams.get("kind"); // "movie" | "tv" | null
  try {
    const [nl, frs] = await Promise.all(["NL", "FR"].map(c => gql(SEARCH, { q, c, l: "en" }).catch(() => null)));
    const seenIds = new Set(), edges = [];
    for (const d of [nl, frs]) for (const e of d?.popularTitles?.edges || []) {
      if (e.node.content && !seenIds.has(e.node.id)) { seenIds.add(e.node.id); edges.push(e.node); } }
    if (!edges.length) return json({ error: "not-found" }, 404);
    const score = n => (norm(n.content.title) === norm(q) ? 2 : 0) + (year && n.content.originalReleaseYear === year ? 3 : 0)
      + (kind && (n.objectType === "SHOW") === (kind === "tv") ? 1.5 : 0);
    const best = edges.reduce((a, b) => (score(b) > score(a) ? b : a), edges[0]);
    const c = best.content, cr = c.credits || [];
    const [nlo, fr] = await Promise.all(["NL", "FR"].map(c => gql(OFFERS, { id: best.id, c }).catch(() => null)));
    const genres = (c.genres || []).map(g => g.translation).filter(Boolean);
    const g = genres.join(" ").toLowerCase();
    const type = best.objectType === "SHOW" ? (g.includes("documentary") ? "Docu-series" : "TV Series")
      : g.includes("documentary") ? "Documentary" : "Movie";
    return json({
      title: c.title, year: c.originalReleaseYear || null, type, jw: best.id,
      director: cr.filter(x => x.role === "DIRECTOR").slice(0, 2).map(x => x.name).join(", "),
      cast: cr.filter(x => x.role === "ACTOR").slice(0, 3).map(x => x.name).join(", "),
      runtime: c.runtime || null, genres: genres.join(", "), synopsis: c.shortDescription || "",
      poster: c.posterUrl ? "https://images.justwatch.com" + c.posterUrl.replace("{profile}", "s332").replace("{format}", "webp") : "",
      streaming: { NL: offers(nlo?.node?.offers), FR: offers(fr?.node?.offers), checked: new Date().toISOString().slice(0, 10) },
      confident: norm(c.title) === norm(q)
    });
  } catch (e) {
    return json({ error: "lookup-failed" }, 502);
  }
};
