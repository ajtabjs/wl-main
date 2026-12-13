PlayKrillion offline static copy

Publish the contents of this directory on GitHub Pages or any static HTTP server. No backend, account, AI service, analytics endpoint, or original-site access is needed. Open ./index.html. Browser storage keeps runs, decks, settings, and local rankings. Serve over HTTP; browser module restrictions prevent reliable file:// use.

The deployed HTML includes a jsDelivr Fastly base pointing to the krillion-unlimited directory of ajtabjs/wl-main at commit efbc81d1e8bde5afbe9ce585b1eae49f4984350f. All page, module, CSS, image, font, and data references use relative paths. The base is the sole absolute asset-location configuration. HTML navigation stays beside the current document while assets load from the base. Remove the base tag from each HTML page to serve everything locally, including without internet. CDN hosting requires access to the CDN and may retain a cached branch revision temporarily.

Captured December 12, 2026: 38 playable Unlimited/themed sets plus 16 daily sets, November 27–December 12. All 378 prompt sheets include complete returned solutions: 287 unique questions and 22,980 unique answer entries, or 31,997 entries counting repeated questions across sets. Five advertised sets (8001, 9002, 11001, 12001, 12002) were absent from returned lists and returned 404 when started. No future daily content or unexposed private server bank is claimed.

Daily, archive replays, Unlimited and themed packs score against captured canonical answers and aliases and show full solution sheets. Endless, Noillirk, and Unkrillion run locally. Study imports JSON decks, edits questions, tracks mastery, and plays rounds of up to seven questions. Example: ./data/study-example.json. AI generation is omitted. Multiplayer, 1v1, and ranked matches display an offline notice. Leaderboards show this browser's scores.

Server-only fuzzy answer corrections and population statistics are unavailable. Noillirk familiarity is estimated from captured tiers; the private original ordering was unavailable. Daily content remains the captured date. Clearing browser data removes local progress.

Validation: all 54 captured sets completed with expected scores and identical full solution sheets; all 61 HTML pages loaded without script or HTTP errors. Chromium also checked daily invalid-answer handling and review, solo modes, Study completion and persistence, JSON import/edit/delete/undo/rename, and cross-origin base loading, resume, navigation, and PNG export. Static audits found zero missing HTML targets and zero remaining external runtime dependencies.

Source workspace: run python3 build-site.py for a local-only dist directory, or add --base with the CDN directory URL ending in /. Source captures and collection scripts are excluded from deployment. build-bank.py rebuilds data from captured sheets; audit-content.py checks solution counts; audit-site.py and audit-runtime.py inspect references. Browser tests are documented in tests/README.md in the source workspace.

Local answer expansion adds 469 shorthand aliases across 11 question types, including hammerhead and hammerhead shark for Great hammerhead (30 points). Captured tiers and canonical answers are preserved.
