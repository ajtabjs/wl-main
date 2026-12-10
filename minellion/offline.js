/* Minellion offline shim.
 * Serves /api/* from a baked snapshot so the site runs on a static host.
 * Must load before app.js. Data lives next to this file in offline/solutions.json.
 *
 * Implements the daily dig, the past-digs archive (archive/play + solo run
 * endpoints) and answer distributions, all from baked data.
 */
(() => {
  "use strict";

  (() => {
    const h = history, p = h.pushState, r = h.replaceState;
    function fix(u) {
      if (u == null) return u;
      try {
        const s = String(u);
        if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.slice(0, 2) === "//") return u;
        if (!/^https?:$/.test(location.protocol)) return u;
        const n = new URL(s, location.href);
        if (!/^https?:$/.test(n.protocol)) return u;
        return n.href;
      } catch (e) { return u; }
    }
    h.pushState = function (s, t, u) { try { return p.call(h, s, t, fix(u)); } catch (e) {} };
    h.replaceState = function (s, t, u) { try { return r.call(h, s, t, fix(u)); } catch (e) {} };
  })();

  const self = document.currentScript;
  const BASE = self && self.src ? self.src.replace(/[^/]*$/, "")
                               : new URL("./", document.baseURI || location.href).href;
  const DATA_URL = BASE + "offline/solutions.json";
  const STATE_KEY = "minellion.offline.v2";

  const norm = (s) => String(s == null ? "" : s).toLowerCase()
    .normalize("NFKD").replace(/[^a-z0-9]/g, "");

  const pretty = (id) => String(id).replace(/_/g, " ")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

  let DATA = null;
  let dayKeys = [];
  const indexes = new Map();   // day -> array of Map(name -> entry)
  const tops = new Map();      // day -> array of top-5 arrays
  let known = null;

  const ready = fetch(DATA_URL, { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw new Error("offline data missing: " + DATA_URL);
      return r.json();
    })
    .then((d) => {
      DATA = d;
      dayKeys = Object.keys(d.days || {}).map(Number).sort((a, b) => a - b);
      for (const k of dayKeys) build(k);
    })
    .catch((e) => { console.error("[offline]", e); throw e; });

  function build(day) {
    const rec = DATA.days[String(day)] || {};
    const answers = rec.answers || {};
    const maps = [];
    const top = [];
    for (let i = 0; i < (rec.prompts || []).length; i++) {
      const list = answers[String(i)] || [];
      const index = new Map();
      const byId = new Map();
      for (const a of list) {
        const n = norm(a.name);
        if (!index.has(n)) index.set(n, a);
        if (a.icon && a.icon.indexOf("item:") === 0) {
          const id = norm(a.icon.slice(5));
          if (!byId.has(id)) byId.set(id, a);
        }
      }
      for (const [id, entry] of byId) if (!index.has(id)) index.set(id, entry);
      maps.push(index);
      top.push(list.slice(0, 5).map((a) => ({
        name: a.name, share: a.share, icon: a.icon,
      })));
    }
    indexes.set(day, maps);
    tops.set(day, top);
  }

  function ensureKnown() {
    if (known) return;
    known = new Map();
    for (const id of (DATA && DATA.items) || []) {
      const n = norm(id);
      if (!known.has(n)) known.set(n, pretty(id));
    }
  }

  function blank(day) {
    return {
      day,
      results: {},
      streak: { streak: 0, best: 0 },
      runs: {},
      runSeq: 1,
    };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
      if (raw && typeof raw === "object" && raw.results) return raw;
    } catch (e) { /* ignore */ }
    return blank(DATA.currentDay);
  }

  function save(s) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  }

  const json = (obj, status) => new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

  const currentDay = () => DATA.currentDay || dayKeys[dayKeys.length - 1];
  const dayRec = (day) => (DATA.days || {})[String(day)] || null;

  function resultsOf(st, day) {
    const list = st.results[String(day)] || [];
    const out = [];
    for (let i = 0; i < list.length; i++) if (list[i]) out[i] = list[i];
    return list;
  }

  function today(st, day) {
    const d = day == null ? currentDay() : Number(day);
    const rec = dayRec(d);
    if (!rec) return json({ error: "unknown day" }, 404);
    return json({
      day: d,
      date: rec.date,
      minecraft: DATA.minecraft || null,
      count: (rec.prompts || []).length,
      times: rec.times || DATA.times || [20, 20, 20, 20, 20, 20, 20],
      players: rec.players || DATA.players || null,
      results: resultsOf(st, d).filter(Boolean),
      streak: d === currentDay() ? st.streak : null,
      skin: null,
      helmet: { worn: null, choice: "auto", earned: [], best: 0, streak: 0, next: null },
      friends: null,
    });
  }

  function promptFor(day, idx) {
    const rec = dayRec(day);
    const p = rec && rec.prompts && rec.prompts[idx];
    return p || null;
  }

  function startPrompt(day, idx, list) {
    const p = promptFor(day, idx);
    if (!p) return json({ error: "bad index" }, 400);
    const bad = checkOrder(list || [], idx);
    if (bad) return bad;
    return json({
      idx,
      text: p.text,
      kind: p.kind || "item",
      noun: p.noun || "Minecraft block or item",
      time: p.time || 20,
      remainingMs: (p.time || 20) * 1000,
    });
  }

  function score(day, idx, body) {
    const raw = String(body.answer == null ? "" : body.answer).trim();
    const key = norm(raw);
    const maps = indexes.get(day) || [];
    const index = maps[idx] || new Map();
    const entry = key ? index.get(key) : null;
    ensureKnown();
    const name = entry ? entry.name : (known.get(key) || null);
    const p = promptFor(day, idx);
    const out = {
      idx,
      text: p ? p.text : "",
      status: entry ? "valid" : (name ? "invalid" : "unknown"),
      answer: entry ? entry.name : raw,
      name: name,
      groupName: entry ? entry.name : null,
      note: null,
      set: null,
      setNote: null,
      icon: entry ? entry.icon : null,
      points: entry ? entry.points : 0,
      share: entry ? entry.share : null,
      minellion: !!(entry && entry.minellion),
      count: entry ? entry.count : null,
      top: (tops.get(day) || [])[idx] || [],
    };
    if (entry && entry.splash) out.splash = entry.splash;
    return out;
  }

  function checkOrder(list, idx) {
    const answered = list.filter(Boolean).length;
    if (answered > idx) return json({ error: "already answered" }, 409);
    if (answered < idx) return json({ error: "answer the earlier prompts first" }, 409);
    return null;
  }

  function answerDaily(st, body) {
    const day = currentDay();
    const idx = Number(body.idx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (dayRec(day).prompts || []).length) {
      return json({ error: "bad index" }, 400);
    }
    const list = st.results[String(day)] || [];
    const bad = checkOrder(list, idx);
    if (bad) return bad;

    const out = score(day, idx, body);
    if (out.status !== "valid" && !body.final) return json(Object.assign({}, out, { retry: true }));

    list[idx] = out;
    st.results[String(day)] = list;
    const count = (dayRec(day).prompts || []).length;
    if (list.filter(Boolean).length >= count) {
      const streak = (st.streak && st.streak.streak) || 0;
      const next = streak + 1;
      st.streak = { streak: next, best: Math.max(next, (st.streak && st.streak.best) || 0) };
    }
    save(st);
    return json(out);
  }

  function runState(st, rid) {
    return st.runs[String(rid)] || null;
  }

  function answerRun(st, body) {
    const run = runState(st, body.run);
    if (!run) return json({ error: "run not found" }, 404);
    const day = run.day;
    const idx = Number(body.idx);
    const prompts = (dayRec(day) || {}).prompts || [];
    if (!Number.isInteger(idx) || idx < 0 || idx >= prompts.length) {
      return json({ error: "bad index" }, 400);
    }
    const bad = checkOrder(run.results || [], idx);
    if (bad) return bad;

    const out = score(day, idx, body);
    if (out.status !== "valid" && !body.final) return json(Object.assign({}, out, { retry: true }));

    run.results[idx] = out;
    const done = run.results.filter(Boolean).length;
    const depth = run.results.reduce((n, r) => n + (r.points || 0), 0);
    const book = st.archive || (st.archive = {});
    const rec = book[String(day)] || { best: null, answered: 0, depth: 0 };
    rec.answered = done;
    rec.depth = depth;
    if (done >= prompts.length) rec.best = Math.max(rec.best || 0, depth);
    book[String(day)] = rec;
    save(st);
    return json(out);
  }

  function summary(st, day, run) {
    const rec = dayRec(day) || {};
    const results = (run ? run.results : resultsOf(st, day)).filter(Boolean);
    const total = results.reduce((n, r) => n + (r.points || 0), 0);
    const body = {
      day,
      date: rec.date,
      total,
      players: rec.players || DATA.players || null,
      beat: rec.beat != null ? rec.beat : null,
      hist: rec.hist || [],
      streak: run ? null : st.streak,
      stats: { played: 1, avg: total, best: total },
      results,
    };
    if (run) {
      body.mode = "archive";
      body.dig = null;
      body.few = false;
    }
    return body;
  }

  function archiveList(st) {
    const out = [];
    for (let i = dayKeys.length - 1; i >= 0; i--) {
      const d = dayKeys[i];
      if (d === currentDay()) continue;
      const rec = dayRec(d);
      const count = (rec.prompts || []).length || 7;
      const list = (st.results[String(d)] || []).filter(Boolean);
      const done = list.length >= count;
      const dailyTotal = list.reduce((n, r) => n + (r.points || 0), 0);
      const book = (st.archive || {})[String(d)] || null;
      let best = book ? book.best : null;
      if (done) best = Math.max(best || 0, dailyTotal);
      let open = null;
      if (book && book.answered > 0 && book.answered < count) {
        open = { answered: book.answered, depth: book.depth };
      } else if (!done && list.length) {
        open = { answered: list.length, depth: dailyTotal };
      }
      out.push({
        day: d,
        date: rec.date,
        count,
        best,
        daily: null,
        replays: 0,
        open,
        waits: false,
        waitDay: null,
      });
    }
    return out;
  }

  function openArchive(st, body) {
    const day = Number(body.past);
    const rec = dayRec(day);
    if (!rec) return json({ error: "not a past day" }, 400);
    if (day === currentDay()) return json({ error: "not a past day" }, 400);
    const rid = (st.runSeq || 1) + 1000 * day;
    st.runSeq = (st.runSeq || 1) + 1;
    st.runs[String(rid)] = { run: rid, day, results: [] };
    const book = st.archive || (st.archive = {});
    const prog = book[String(day)] || { best: null, answered: 0, depth: 0 };
    prog.answered = 0;
    prog.depth = 0;
    book[String(day)] = prog;
    save(st);
    return json({
      run: rid,
      mode: "archive",
      day,
      date: rec.date,
      dig: null,
      count: (rec.prompts || []).length,
      results: [],
    });
  }

  async function handle(pathname, method, search, body) {
    await ready;
    const st = load();
    const get = (k) => search.get(k);

    if (pathname === "/api/config") {
      return json(Object.assign({}, DATA.config || {}, {
        ads: null,
        analytics: null,
        consent: false,
        signIn: false,
        payments: false,
      }));
    }
    if (pathname === "/api/me") return json({ signedIn: false, admin: false });
    if (pathname === "/api/today") {
      return today(st, get("day") == null ? null : Number(get("day")));
    }
    if (pathname === "/api/start") {
      return startPrompt(currentDay(), Number(body.idx),
                         st.results[String(currentDay())] || []);
    }
    if (pathname === "/api/answer") return answerDaily(st, body);
    if (pathname === "/api/answers") {
      const day = Number(get("day") == null ? currentDay() : get("day"));
      const idx = Number(get("idx"));
      const list = (st.results[String(day)] || []).filter(Boolean);
      const rec = dayRec(day) || {};
      if (list.length < ((rec.prompts || []).length || 7)) {
        return json({ error: "not finished yet" }, 409);
      }
      return json({ idx, answers: ((rec.answers || {})[String(idx)] || []) });
    }
    if (pathname === "/api/summary") return json(summary(st, currentDay(), null));
    if (pathname === "/api/archive") return json({ days: archiveList(st) });
    if (pathname === "/api/archive/play") return openArchive(st, body);
    if (pathname === "/api/solo/start") {
      const run = runState(st, body.run);
      if (!run) return json({ error: "run not found" }, 404);
      return startPrompt(run.day, Number(body.idx), run.results || []);
    }
    if (pathname === "/api/solo/answer") return answerRun(st, body);
    if (pathname === "/api/solo/summary") {
      const run = runState(st, get("run") || body.run);
      if (!run) return json({ error: "run not found" }, 404);
      return json(summary(st, run.day, run));
    }
    if (pathname === "/api/solo/answers") {
      const run = runState(st, get("run") || body.run);
      if (!run) return json({ error: "run not found" }, 404);
      const idx = Number(get("idx"));
      const rec = dayRec(run.day) || {};
      if ((run.results || []).filter(Boolean).length < ((rec.prompts || []).length || 7)) {
        return json({ error: "not finished yet" }, 409);
      }
      return json({ idx, answers: ((rec.answers || {})[String(idx)] || []) });
    }
    if (pathname === "/api/skins") return json(DATA.skins || { skins: [] });
    if (pathname === "/api/helmet") return json({ worn: null });
    if (pathname === "/api/party/rooms") return json(DATA.rooms || { rooms: [] });
    if (pathname === "/api/unlimited") {
      return json({ digs: [], next: null, nextAt: 0, nextNum: 0, count: 0,
                    today: currentDay() });
    }
    if (pathname === "/api/visit") return json({});
    return json({ error: "not available in the offline mirror" }, 404);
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
    if (!path) return native(input, init);
    let url;
    try {
      url = new URL(typeof input === "string" ? input : input.url, BASE);
    } catch (e) {
      return native(input, init);
    }
    const method = String((init && init.method) ||
      (typeof input === "object" && input.method) || "GET").toUpperCase();
    let body = null;
    if (init && init.body) {
      try { body = JSON.parse(init.body); } catch (e) { body = null; }
    }
    if (!body) body = {};
    return handle(path, method, url.searchParams, body)
      .catch((e) => json({ error: String((e && e.message) || e) }, 500));
  };

  window.__MINNELLION_OFFLINE__ = true;
})();
