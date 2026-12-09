(() => {
  const script = document.currentScript;
  const dir = script && script.src
    ? new URL(".", script.src).pathname
    : new URL("./", location.href).pathname;
  const prefix = dir.replace(/\/$/, "");
  let p = location.pathname;
  if (prefix && (p === prefix || p.startsWith(prefix + "/"))) {
    p = p.slice(prefix.length) || "/";
  }
  p = p.replace(/\/+$/, "") || "/";
  if (p === "/unlimited" || p === "/friends" || p === "/party" ||
      /^\/d\/[A-Za-z0-9_-]+$/.test(p)) {
    location.replace(dir + location.search);
  }
})();
