/* Krillion Unlimited offline shim, v2.
 * Serves /api/krillion/* from a baked prompt/answer pool so the game runs on a
 * static host. Injected into <head> before the Next.js chunks.
 *
 * Baked data: offline/krillion.json
 *   { prompts: [{ id, text, level, answers: [[tier, name], ...] }] }
 * tier 0 = plankton (10 pts) ... 5 = one in a krillion (100 pts).
 *
 * Modes:
 *   classic  7 prompts, one ticket each
 *   endless  1 prompt per call plus a run id, no repeat until the pool cycles
 *   daily    deterministic deal for a given day (bonus, not used by /krillion)
 */
(() => {
  "use strict";

  window.__ezoicDocumentStarted = true;

  const self = document.currentScript;
  const BASE = self && self.src ? self.src.replace(/[^/]*$/, "")
                               : new URL("./", document.baseURI || location.href).href;
  window.__KRILLION_BASE__ = BASE;
  const DATA_URL = BASE + "offline/krillion.json";
  const TIERS = ["plankton", "tooclever", "schooler", "rare", "deepcut", "krillion"];
  const POINTS = [10, 15, 30, 60, 85, 100];
  const CLASSIC = 7;
  const DECK_KEY = "krillion:offline:deck";
  const RUN_KEY = "krillion:offline:run";
  const TOKENS_KEY = "krillion:offline:tokens";
  const LAP = "offline";

  let DATA = null;
  const POOL = [];
  const BY_ID = new Map();

  const norm = (s) => String(s == null ? "" : s).toLowerCase()
    .normalize("NFKD").replace(/[^a-z0-9]/g, "");

  const ready = fetch(DATA_URL, { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error("offline data missing: " + DATA_URL);
      return r.json();
    })
    .then((d) => {
      DATA = d;
      for (const p of d.prompts || []) {
        if (!p.answers || !p.answers.length) continue;
        POOL.push(p);
        BY_ID.set(p.id, p);
        const index = new Map();
        for (const [tier, name] of p.answers) {
          const key = norm(name);
          if (!index.has(key)) index.set(key, { tier, name });
        }
        p._index = index;
      }
    })
    .catch((e) => { console.error("[krillion-offline]", e); throw e; });

  const json = (obj, status) => new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

  /* ---------- storage ---------- */

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function randomInt(n) {
    if (n <= 0) return 0;
    if (window.crypto && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------- deck: every prompt once per cycle ---------- */

  function draw(n) {
    const ids = POOL.map((p) => p.id);
    let deck = read(DECK_KEY, null);
    if (!deck || !Array.isArray(deck.order) || !deck.order.length ||
        deck.order.length !== ids.length ||
        !Number.isInteger(deck.pos) || deck.pos < 0) {
      deck = { order: shuffle(ids), pos: 0 };
    }
    if (deck.pos + n > deck.order.length) {
      deck = { order: shuffle(ids), pos: 0 };
    }
    const picked = deck.order.slice(deck.pos, deck.pos + n);
    deck.pos += n;
    write(DECK_KEY, deck);
    return picked.map((id) => BY_ID.get(id)).filter(Boolean);
  }

  function runId() {
    let id = read(RUN_KEY, null);
    if (typeof id !== "string" || !id) {
      id = "offline-" + Date.now().toString(36) + "-" + randomInt(1e6).toString(36);
      write(RUN_KEY, id);
    }
    return id;
  }

  /* ---------- deal ---------- */

  function dealClassic() {
    const picked = draw(CLASSIC);
    if (picked.length < CLASSIC) throw new Error("prompt pool too small");
    const tickets = {};
    for (const p of picked) tickets[p.id] = "offline." + p.id;
    return {
      prompts: picked.map((p) => ({
        id: p.id, text: p.text,
        ...(p.level ? { level: p.level } : {}),
      })),
      tickets,
      lap: LAP,
    };
  }

  function dealEndless() {
    const [p] = draw(1);
    if (!p) throw new Error("prompt pool empty");
    return {
      prompt: { id: p.id, text: p.text, ...(p.level ? { level: p.level } : {}) },
      ticket: "offline." + p.id,
      run: runId(),
      lap: LAP,
    };
  }

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function dealDaily(day) {
    const key = String(day || "");
    const seed = hash("daily:" + key);
    const order = POOL.map((p) => p.id);
    // deterministic shuffle
    let state = seed || 1;
    const rnd = () => {
      state ^= state << 13; state >>>= 0;
      state ^= state >> 17;
      state ^= state << 5; state >>>= 0;
      return state / 4294967296;
    };
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const picked = order.slice(0, CLASSIC).map((id) => BY_ID.get(id));
    const tickets = {};
    for (const p of picked) tickets[p.id] = "offline." + p.id;
    return {
      day: key,
      prompts: picked.map((p) => ({
        id: p.id, text: p.text,
        ...(p.level ? { level: p.level } : {}),
      })),
      tickets,
      receipts: [],
      lap: LAP,
    };
  }

  /* ---------- answers ---------- */

  function distance1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else { i++; j++; }
    }
    return true;
  }

  function lookup(prompt, text) {
    let n = norm(text);
    if (!n) return null;
    let hit = prompt._index.get(n);
    if (hit) return hit;
    if (n.startsWith("the")) {
      hit = prompt._index.get(n.slice(3));
      if (hit) return hit;
    }
    if (n.endsWith("s")) {
      hit = prompt._index.get(n.slice(0, -1));
      if (hit) return hit;
    } else {
      hit = prompt._index.get(n + "s");
      if (hit) return hit;
    }
    if (n.length >= 5) {
      for (const [key, value] of prompt._index) {
        if (key.length >= 5 && distance1(n, key)) return value;
      }
    }
    return null;
  }

  function answer(body) {
    const prompt = BY_ID.get(String(body && body.promptId || ""));
    const text = String(body && body.answer == null ? "" : body.answer).trim();
    if (!prompt || !text) {
      return { accepted: false, answer: text, tier: "miss", points: 0,
               reason: "not an answer" };
    }
    const hit = lookup(prompt, text);
    if (!hit) {
      return { accepted: false, answer: text, tier: "miss", points: 0,
               reason: "not an answer" };
    }
    const tier = Math.max(0, Math.min(5, hit.tier | 0));
    const points = POINTS[tier];
    const tokens = read(TOKENS_KEY, 0) + points * 10;
    write(TOKENS_KEY, tokens);
    return {
      accepted: true,
      answer: hit.name,
      tier: TIERS[tier],
      points,
      counted: true,
      tokens: points * 10,
      balance: tokens,
    };
  }

  function spread(ids) {
    const counts = {};
    for (const id of ids) {
      const p = BY_ID.get(id);
      if (!p) { counts[id] = 0; continue; }
      const base = 9000 + (hash(id) % 80000);
      counts[id] = base + p.answers.length * 173;
    }
    return { counts };
  }

  /* ---------- router ---------- */

  async function handle(pathname, search, body) {
    await ready;
    if (pathname === "/api/time") return json({ t: Date.now() });
    if (pathname === "/api/site-notices") return json([]);

    if (pathname === "/api/krillion/deal") {
      const mode = body.mode || "classic";
      try {
        if (mode === "classic") return json(dealClassic());
        if (mode === "endless") return json(dealEndless());
        if (mode === "daily") return json(dealDaily(body.day));
      } catch (e) {
        return json({ error: String((e && e.message) || e) }, 503);
      }
      return json({ error: "bad mode" }, 400);
    }

    if (pathname === "/api/krillion/answer") return json(answer(body));

    if (pathname === "/api/krillion/answers") {
      const p = BY_ID.get(String(search.get("prompt") || ""));
      if (!p) return json({ error: "unknown prompt" }, 404);
      return json({ answers: p.answers });
    }

    if (pathname === "/api/krillion/spread") {
      const ids = String(search.get("ids") || "").split(",").filter(Boolean);
      return json(spread(ids));
    }

    if (pathname === "/api/krillion/shop") {
      return json({
        ok: true,
        items: [], emotes: [], equipped: "krill",
        balance: read(TOKENS_KEY, 0),
        earned: read(TOKENS_KEY, 0), spent: 0,
      });
    }

    if (pathname === "/api/krillion" || pathname === "/api/krillion/blitz" ||
        pathname === "/api/krillion/duel" ||
        pathname === "/api/krillion/duel/board" ||
        pathname === "/api/krillion/rooms/chat" ||
        pathname === "/api/realtime/joins" ||
        pathname === "/api/broadcast") {
      return json({ error: "multiplayer is not available offline" }, 503);
    }

    return json({ error: "not available offline" }, 404);
  }

  const native = window.fetch.bind(window);
  const baseOrigin = (() => {
    try { return new URL(BASE).origin; } catch (e) { return location.origin; }
  })();

  const apiPath = (input) => {
    const raw = typeof input === "string" ? input : (input && input.url) || "";
    if (!raw) return null;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) {
      let origin;
      try { origin = new URL(raw, BASE).origin; } catch (e) { return null; }
      if (origin !== location.origin && origin !== baseOrigin) return null;
    }
    const cut = raw.search(/[?#]/);
    const path = cut === -1 ? raw : raw.slice(0, cut);
    const at = path.lastIndexOf("/api/");
    return at === -1 ? null : path.slice(at);
  };

  window.fetch = function (input, init) {
    const path = apiPath(input);
    if (!path) {
      if (typeof input === "string" && /^\.\/(?:krillion-sfx|noillirk-sfx|audio|_next|offline|color-logo)\//.test(input)) {
        try { return native(new URL(input, BASE).href, init); } catch (e) {}
      }
      return native(input, init);
    }
    let url;
    try {
      url = new URL(typeof input === "string" ? input : input.url, BASE);
    } catch (e) {
      return native(input, init);
    }
    let body = {};
    if (init && init.body) {
      try { body = JSON.parse(init.body) || {}; } catch (e) { body = {}; }
    }
    return handle(path, url.searchParams, body)
      .catch((e) => json({ error: String((e && e.message) || e) }, 500));
  };

  window.__KRILLION_OFFLINE__ = true;
})();
