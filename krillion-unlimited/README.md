# Krillion Unlimited — offline mirror

Static copy of <https://playdaily.org/krillion> with a baked prompt pool.
The rest of playdaily is stripped: the page is just the Krillion canvas and
its UI, with the site header, footer, ads, other games and multiplayer/shop
controls removed.

## Serve it

```bash
python3 server.py              # http://127.0.0.1:8000/krillion/
python3 server.py -p 9000
```

Open `/krillion/` (not the bare root).

## What works

- the full Krillion Unlimited game: 7 prompts per dive, 25 s each
- 501 prompts with 24383 accepted answers, scored locally by rarity
  tier (plankton → one in a krillion)
- the spread / result screen, depth and best-score tracking (localStorage)

## Pinned CDN base

Every page carries
`<base href="https://cdn.jsdelivr.net/gh/ajtabjs/wl-main@371c83b0f4d3a0e68e000c72e9bd9d4c55eabfc0/krillion-unlimited/">`.
The full commit hash pins the mirror to an immutable jsDelivr snapshot.
Assets and API calls are written as `./` URLs, so they resolve against the
pinned CDN; navigation links stay root-relative and keep the page on the host.
The shim answers relative, root-relative and CDN-absolute `/api/*` calls.

## What does not

- multiplayer rooms, duels, Krillocity, the shop and account features
- live prompt rotation beyond the baked pool

`offline_krillion.js` intercepts `fetch` for `/api/*`. Remove the script tag
to talk to the real backend again.

## Refresh the pool

```bash
# +100 deals, then re-bake and test
../tools/refresh_krillion.sh 100

# or manually
python3 ../tools/harvest_krillion2.py -o krillion-data.json --deals 400
python3 ../tools/build_krillion_offline.py -m . -d krillion-data.json
```

The harvester keeps every ticket it is given and drains the answer endpoint
in bursts, so it is resumable and never re-fetches a prompt it already has.
