(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  let p = location.pathname.replace(/\/+$/, "") || "/";
  const m = /^(.*?)(\/(?:unlimited|friends|party)(?:\.html)?|\/d\/[A-Za-z0-9_-]+)$/.exec(p);
  if (m) {
    location.replace(location.origin + (m[1] || "") + "/" + location.search);
  }
})();
