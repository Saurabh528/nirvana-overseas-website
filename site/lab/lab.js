/* Nirvana animation lab: three effects layered on the real home page.
   1. Loom hero: the Harvest Plaid is woven thread by thread, then becomes the photo.
   2. Stitch details: woven labels, stitched link underlines, seams that sew in on scroll.
   3. Fabric touch: product photos ripple like cloth under the cursor.
   Everything is skipped when the visitor has asked for reduced motion. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ============ 1. LOOM HERO ============ */
  // Harvest Plaid palette, sampled from the product photos.
  const C = { cream: "#efe6d6", white: "#f8f4ec", rust: "#a8463b", wine: "#7e2f2c", navy: "#34414f", slate: "#56606b", mustard: "#c58a2f" };
  // Thread sequence (sett) for half the repeat; it is mirrored, as plaids are.
  const SETT = [["cream", 4], ["rust", 2], ["cream", 2], ["rust", 6], ["white", 1], ["wine", 2], ["cream", 3],
    ["navy", 9], ["slate", 1], ["mustard", 3], ["cream", 3], ["rust", 2], ["cream", 5], ["navy", 2], ["white", 3], ["mustard", 2], ["cream", 3]];
  const threads = (() => {
    const half = SETT.flatMap(([c, n]) => Array(n).fill(c));
    return half.concat(half.slice(1, -1).reverse());
  })();
  const colourAt = i => threads[i % threads.length];

  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = t => Math.max(0, Math.min(1, t));

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  // One small tile per colour and direction: a thread with a highlight down its middle.
  function makeTile(hex, p, dpr, vertical) {
    const s = Math.round(p * dpr), cv = document.createElement("canvas");
    cv.width = cv.height = s;
    const g = cv.getContext("2d");
    const grad = vertical ? g.createLinearGradient(0, 0, s, 0) : g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, shade(hex, -.16));
    grad.addColorStop(.45, shade(hex, .07));
    grad.addColorStop(1, shade(hex, -.2));
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    // fine fibre lines so the thread reads as yarn
    g.globalAlpha = .12; g.fillStyle = "#000";
    for (let i = 1; i < s; i += Math.max(2, dpr * 2)) vertical ? g.fillRect(0, i, s, dpr * .5) : g.fillRect(i, 0, dpr * .5, s);
    return cv;
  }

  function loom(media) {
    const img = $("img", media);
    if (!img || reduce) return null;
    media.classList.add("loom");
    const base = document.createElement("canvas"), over = document.createElement("canvas");
    base.className = "loom-cloth"; over.className = "loom-front";
    const tag = document.createElement("a");
    tag.className = "loom-tag"; tag.href = (window.SITE_BASE || "") + "/products.html?cat=table-kitchen-sets";
    tag.innerHTML = '<span class="loom-state">On the loom</span><b>Harvest Plaid</b><span>Coordinated table &amp; kitchen range</span>';
    media.append(base, over, tag);
    let raf = 0;

    function run() {
      cancelAnimationFrame(raf);
      media.classList.remove("woven", "revealed");
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const W = media.clientWidth, H = media.clientHeight;
      const p = Math.max(4, Math.min(7, Math.round(W / 150)));
      const cols = Math.ceil(W / p);
      // weave only what is on screen; the rest of a tall hero is hidden by the fold anyway
      const visible = Math.max(p * 10, Math.min(H, innerHeight - media.getBoundingClientRect().top));
      const rows = Math.ceil(visible / p);
      for (const cv of [base, over]) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; }
      const g = base.getContext("2d"), o = over.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0); o.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tiles = {};
      for (const k in C) tiles[k] = { warp: makeTile(C[k], p, dpr, true), weft: makeTile(C[k], p, dpr, false) };
      // warp threads hang slightly irregularly, like yarn under tension
      const drop = Array.from({ length: cols }, (_, c) => ({ delay: (c / cols) * 380 + Math.random() * 160, sway: (Math.random() - .5) * 1.2 }));

      g.fillStyle = "#e9e1d3"; g.fillRect(0, 0, W, H);
      const slow = +new URLSearchParams(location.search).get("slow") || 1;   // ?slow=4 for frame-by-frame review
      const T_WARP = 760 * slow, T_WEAVE0 = 560 * slow, T_WEAVE = 2300 * slow, T_REVEAL = T_WEAVE0 + T_WEAVE + 120 * slow;
      let row = 0, col = 0, t0 = 0;

      const cell = (r, k) => {
        const c = r % 2 ? cols - 1 - k : k;            // the shuttle runs back and forth
        const weftOver = (c + r) % 4 < 2;               // 2/2 twill
        const tile = weftOver ? tiles[colourAt(r)].weft : tiles[colourAt(c)].warp;
        g.drawImage(tile, c * p, r * p, p, p);
        return c;
      };

      function frame(now) {
        if (!t0) t0 = now;
        const t = now - t0;
        o.clearRect(0, 0, W, H);

        // phase 1: warp threads fall from the beam
        if (t < T_WARP + 400) {
          for (let c = 0; c < cols; c++) {
            const d = drop[c], k = easeOut(clamp01((t - d.delay) / 520));
            if (k <= 0) continue;
            const len = k * H, x = c * p;
            g.save(); g.translate(x + d.sway * (1 - k) * 4, 0);
            g.fillStyle = g.createPattern(tiles[colourAt(c)].warp, "repeat");
            g.fillRect(0, row * p, p - .6, Math.max(0, len - row * p));
            g.restore();
          }
        }

        // phase 2: weft rows are woven in from the top, the reed beating each row down
        const wk = easeInOut(clamp01((t - T_WEAVE0) / T_WEAVE));
        const target = wk * rows * cols;
        let shuttleX = -1;
        while (row * cols + col < target && row < rows) {
          shuttleX = cell(row, col);
          if (++col >= cols) { col = 0; row++; }
        }
        if (row < rows && t > T_WEAVE0) {
          const y = row * p;
          o.fillStyle = "rgba(43,34,26,.55)"; o.fillRect(0, y + p + 1, W, 1.5);        // reed
          o.fillStyle = "rgba(255,248,235,.35)"; o.fillRect(0, y + p + 2.5, W, 1);
          if (shuttleX >= 0) {                                                       // shuttle
            const sx = shuttleX * p + p / 2;
            o.fillStyle = "#6b4a2b"; o.beginPath(); o.ellipse(sx, y + p / 2, 14, 3.4, 0, 0, Math.PI * 2); o.fill();
            o.fillStyle = "rgba(255,230,190,.5)"; o.fillRect(sx - 8, y + p / 2 - 1.6, 16, 1);
          }
        }

        if (t > T_WEAVE0 + T_WEAVE * .55) media.classList.add("woven");
        if (t >= T_REVEAL) { media.classList.add("revealed"); o.clearRect(0, 0, W, H); return; }
        raf = requestAnimationFrame(frame);
      }
      const start = () => { raf = requestAnimationFrame(frame); };
      img.complete ? start() : img.addEventListener("load", start, { once: true });
    }
    run();
    return run;
  }

  const hero = $(".hero-media");
  const replay = hero && loom(hero);
  window.labReplay = () => replay && replay();

  /* ============ 2. STITCH DETAILS ============ */
  // seams that sew themselves across the page between sections
  $$("main > section + section").forEach(sec => {
    const seam = document.createElement("div");
    seam.className = "seam"; seam.setAttribute("aria-hidden", "true");
    seam.innerHTML = "<i></i>";
    sec.classList.add("seamed");
    sec.prepend(seam);
  });
  const io = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("sewn"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px" });
  $$(".seam").forEach(s => io && !reduce ? io.observe(s) : s.classList.add("sewn"));

  // quote counter: a stitched ring whenever the count changes
  $$("[data-quote-count]").forEach(el => new MutationObserver(() => {
    el.classList.remove("stitched"); void el.offsetWidth; el.classList.add("stitched");
  }).observe(el, { childList: true, characterData: true, subtree: true }));

  /* ============ 3. FABRIC TOUCH ============ */
  if (!reduce && matchMedia("(hover: hover)").matches) {
    const NS = "http://www.w3.org/2000/svg";
    const defs = document.createElementNS(NS, "svg");
    defs.setAttribute("width", 0); defs.setAttribute("height", 0); defs.style.position = "absolute";
    document.body.append(defs);
    $$(".cat-card .img, .card .ph").forEach((box, i) => {
      const img = $("img", box); if (!img) return;
      const id = "cloth" + i;
      defs.insertAdjacentHTML("beforeend",
        `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%">
           <feTurbulence type="fractalNoise" baseFrequency="0.006 0.022" numOctaves="2" seed="${i + 3}" result="n"/>
           <feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/>
         </filter>`);
      const f = defs.lastElementChild, turb = f.firstElementChild, disp = f.lastElementChild;
      let energy = 0, phase = Math.random() * 10, raf = 0, last = null;
      box.classList.add("cloth");
      const tick = () => {
        energy *= .93; phase += .018 + energy * .002;
        turb.setAttribute("baseFrequency", `${(.006 + Math.sin(phase) * .0015).toFixed(4)} ${(.022 + Math.cos(phase * .7) * .004).toFixed(4)}`);
        disp.setAttribute("scale", energy.toFixed(2));
        if (energy > .15) raf = requestAnimationFrame(tick);
        else { disp.setAttribute("scale", 0); img.style.filter = ""; raf = 0; }
      };
      const poke = amt => {
        energy = Math.min(11, energy + amt);
        if (!raf) { img.style.filter = `url(#${id})`; raf = requestAnimationFrame(tick); }
      };
      box.addEventListener("pointerenter", e => { last = e; poke(7); });
      box.addEventListener("pointermove", e => {
        if (last) poke(Math.min(3, Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) * .08));
        last = e;
      });
      box.addEventListener("pointerleave", () => { last = null; poke(4); });
    });
  }
})();
