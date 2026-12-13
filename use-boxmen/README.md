Use Boxmen — local static player

Source: Armor Games game 4008, use-boxmen-4008.swf, retrieved December 12, 2026. The game credits remain intact. Ruffle 0.8.0 is bundled, with its MIT and Apache licenses.

Serve this folder over HTTP and open index.html. All runtime dependencies are local relative paths. Network access from the SWF is disabled. The SWF can also run in a compatible standalone Flash player.

Patch: only scripts/frame_2/DoAction.as was changed. The original extracted host name and stopped the timeline unless the host was armorgames.com or empty. Its replacement is _root.play();. No gameplay scripts or artwork were changed.

The HTML base pins assets to https://gcore.jsdelivr.net/gh/ajtabjs/wl-main@d50382b3579d92e3b587a383a3c9509979d30609/use-boxmen/ . Remove the base element to serve all assets locally.
