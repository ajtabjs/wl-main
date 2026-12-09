(() => {
  const prefix = "";
  let p = location.pathname;
  if (prefix && p.startsWith(prefix)) p = p.slice(prefix.length) || "/";
  p = p.replace(/\/+$/, "") || "/";
  if (p === "/unlimited" || p === "/friends" || p === "/party" ||
      /^\/d\/[A-Za-z0-9_-]+$/.test(p)) {
    location.replace(location.origin + "/" + location.search);
  }
})();
