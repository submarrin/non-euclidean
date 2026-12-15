/* Day/night switch for every page of the site (main page and Laboratory).
   Loaded in <head> without defer, so the saved choice is applied before the page is drawn.
   Without a saved choice the page follows the reader's system setting (prefers-color-scheme).
   The choice is the attribute data-theme="light" | "dark" on <html>; the CSS of each page
   has rules for both. Scripts that draw in colour watch that attribute (MutationObserver). */
(function () {
  var KEY = "ne-theme", root = document.documentElement;
  try { var saved = localStorage.getItem(KEY); if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved); } catch (e) {}

  function isDark() {
    var t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function set(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem(KEY, t); } catch (e) {}
    paint();
  }
  var btn = null;
  function paint() {
    if (!btn) return;
    var dark = isDark();
    btn.textContent = dark ? "☀" : "☾";
    btn.setAttribute("aria-label", dark ? "Switch to day colours" : "Switch to night colours");
    btn.title = btn.getAttribute("aria-label");
  }
  window.neTheme = { isDark: isDark, set: set, toggle: function () { set(isDark() ? "light" : "dark"); } };

  function mount() {
    var css = document.createElement("style");
    css.textContent = ".theme-btn{font:1.05rem/1 system-ui,-apple-system,'Segoe UI',sans-serif;width:2.1rem;height:2.1rem;border-radius:50%;" +
      "border:1px solid var(--rule);background:var(--sheet,var(--paper));color:var(--ink);cursor:pointer;display:inline-flex;" +
      "align-items:center;justify-content:center;padding:0;flex:0 0 auto;align-self:center}" +
      ".theme-btn:hover{border-color:var(--accent)}.theme-slot{position:absolute;top:.85rem;right:1rem;z-index:30;display:flex}.masthead{padding-right:3.9rem!important}";
    document.head.appendChild(css);
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "theme-btn";
    btn.addEventListener("click", window.neTheme.toggle);
    var host = document.body;   // the same corner of the window on every page
    var slot = document.createElement("div"); slot.className = "theme-slot"; slot.appendChild(btn);
    host.appendChild(slot);
    paint();
    try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
