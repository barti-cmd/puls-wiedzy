/* Tryb ciemny: przełącznik w nagłówku, wybór zapamiętany w tej przeglądarce */
(() => {
  const root = document.documentElement, KEY = "ekg-theme";
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  const apply = t => { root.dataset.theme = t; document.querySelectorAll("[data-theme-toggle]").forEach(b => b.setAttribute("aria-pressed", t === "dark")); };
  apply(get() === "dark" ? "dark" : "light");
  document.addEventListener("click", e => { if (e.target.closest("[data-theme-toggle]")) { const t = root.dataset.theme === "dark" ? "light" : "dark"; apply(t); set(t); } });
})();
