# Minellion — offline mirror

Static copy of minellion.io with **36 days** of digs baked in
(current: day **37**, 2026-12-13; the live service's date).

## Serve it

```bash
python3 server.py              # http://127.0.0.1:8000/
python3 server.py -p 9000      # custom port
```

Any static host works (Netlify, GitHub Pages, S3, nginx). `nginx.conf` is
included. Deploy at the domain root, or rebuild with `--prefix /path` if it
must live under a subdirectory.

## What works

- the daily dig: 7 prompts, 55796 accepted answers across all days
- scoring, per-answer feedback, the answer distribution screen
- the whole past-digs archive, playable from the archive screen
- share/result screen, streak tracking (localStorage)
- every static page (`/about`, `/faq`, `/archive`, `/privacy`, ...)

## Single-player only

The mirror is stripped to the solo game. Multiplayer, friends, parties,
challenges, accounts, leaderboards, the shop and ads are hidden, and their
routes (`/party`, `/friends`, `/unlimited`, `/d/...`) redirect to the dig.
`solo.css` and `solo.js` do the stripping; delete both to bring the full site
back.

## Pinned CDN base

Every page carries
`<base href="https://gcore.jsdelivr.net/gh/ajtabjs/wl-main@d50382b3579d92e3b587a383a3c9509979d30609/minellion/">`.
The full commit hash pins the mirror to an immutable jsDelivr snapshot.
Asset references and API calls are written as `./` URLs, so they resolve against the
pinned CDN; navigation links stay root-relative and keep the page on the host.
The shim answers relative, root-relative and CDN-absolute `/api/*` calls.

## What does not

- accounts, sign-in, leaderboards, friends, parties, challenges
- unlimited digs (needs server-side generation)
- ads, analytics, push reminders (external services)

`offline.js` intercepts `fetch` for `/api/*` and answers from
`offline/solutions.json`. Remove the `<script src="./offline.js">` tag to talk
to the real backend again.

## Coverage gaps

The live service still hides these answer lists because their prompts are in an active daily dig. Their other prompts remain playable:

- day 25 (2026-12-01): prompt 3
- day 26 (2026-12-02): prompt 5
- day 32 (2026-12-08): prompt 4

Day 36 is not available from the live archive (it responds "not a past day"). The snapshot includes days 1–35 and 37. Captured December 12, 2026; the live service reports day 37 as December 13, 2026.


## Refresh the data

```bash
python3 ../tools/scrape_solutions.py -o solutions.json
python3 ../tools/build_offline.py -m . -s solutions.json
```

The scraper finishes today's daily (which unlocks the archive), opens each
past day with `/api/archive/play`, plays it through the solo endpoints, then
reads `/api/solo/answers` — the complete ranked distribution whose shares sum
to 1.0.
