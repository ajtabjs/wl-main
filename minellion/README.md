# Minellion — offline mirror

Static copy of minellion.io with **31 days** of digs baked in
(current: day **31**, 2026-12-07).

## Serve it

```bash
python3 server.py              # http://127.0.0.1:8000/
python3 server.py -p 9000      # custom port
```

Any static host works (Netlify, GitHub Pages, S3, nginx). `nginx.conf` is
included. Deploy at the domain root, or rebuild with `--prefix /path` if it
must live under a subdirectory.

## What works

- the daily dig: 7 prompts, 48967 accepted answers across all days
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

## Relative paths

Pages carry no absolute CDN base. Assets and API calls are written as `./`
URLs, so they load from the same directory the page was served from. The
nested route copies (`about/index.html`, `archive/index.html`, ...) use
`<base href="../">` to point their `./` URLs back at the mirror root.
`solo.js`, the manifest and the service worker use relative paths too.
The shim answers relative, root-relative and CDN-absolute `/api/*` calls.

Navigation links stay root-relative, so serve the mirror at the domain root.

## What does not

- accounts, sign-in, leaderboards, friends, parties, challenges
- unlimited digs (needs server-side generation)
- ads, analytics, push reminders (external services)

`offline.js` intercepts `fetch` for `/api/*` and answers from
`offline/solutions.json`. Remove the `<script src="./offline.js">` tag to talk
to the real backend again.

## Coverage gaps

These prompts are scheduled in an upcoming daily dig, so minellion hides their
answer lists until that day passes. The day still plays; those prompts just score nothing.
Re-run the scraper after the day rolls over to fill them in.

- day 20 (2026-11-26): prompt 6
- day 25 (2026-12-01): prompt 3, 6
- day 26 (2026-12-02): prompt 4, 5
- day 27 (2026-12-03): prompt 6


## Refresh the data

```bash
python3 ../tools/scrape_solutions.py -o solutions.json
python3 ../tools/build_offline.py -m . -s solutions.json
```

The scraper finishes today's daily (which unlocks the archive), opens each
past day with `/api/archive/play`, plays it through the solo endpoints, then
reads `/api/solo/answers` — the complete ranked distribution whose shares sum
to 1.0.
