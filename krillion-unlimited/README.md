# Krillion Unlimited — offline mirror

Static copy of <https://playdaily.org/krillion> with a baked prompt pool.
The rest of playdaily is stripped: the page is just the Krillion canvas and
its UI, with the site header, footer, ads, other games and multiplayer/shop
controls removed.

## Serve it

```bash
python3 server.py              # http://127.0.0.1:8000/
python3 server.py -p 9000
```

Open the bare root.


## What works

- the full Krillion Unlimited game: 7 prompts per dive, 25 s each
- 501 prompts with 24383 accepted answers, scored locally by rarity
  tier (plankton → one in a krillion)
- the spread / result screen, depth and best-score tracking (localStorage)

## Relative paths

Pages carry no absolute CDN base. Assets and API calls are written as `./`
URLs, so they load from the same directory the page was served from. The
nested `color-logo/index.html` route copy uses `<base href="../">` to point
its `./` URLs back at the mirror root. The offline shim uses the script's own
URL to locate `offline/krillion.json` and answers relative, root-relative and
CDN-absolute `/api/*` calls.

Navigation links stay root-relative, so serve the mirror at the domain root.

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
