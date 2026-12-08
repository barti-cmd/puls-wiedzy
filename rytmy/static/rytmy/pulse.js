/* Linia pulsu pod nagłówkiem (zespoły PQRST co ok. 360 px). */
(() => {
  const draw = () => document.querySelectorAll(".pulse-line").forEach(svg => {
    const W = Math.max(320, Math.round(svg.getBoundingClientRect().width || innerWidth)), y = 14;
    let d = `M0 ${y}`;
    for (let x = 70; x < W - 110; x += 360) d += ` H${x} q6 -4 12 0 h9 l4 2 l5 -14 l5 16 l4 -4 h14 q10 -6 20 0`;
    d += ` H${W}`;
    svg.setAttribute("viewBox", `0 0 ${W} 20`);
    svg.querySelectorAll("path").forEach(p => p.setAttribute("d", d));
  });

  const init = () => draw();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 150); });
})();
