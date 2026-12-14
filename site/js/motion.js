/* Nirvana Overseas: textile-themed motion, layered on top of main.js.
   Home        loom hero: the Harvest Plaid is woven thread by thread, then becomes the photo
   Fabrics     weave studio: pick a pattern and yarns, watch it woven, request it as a sample
   Catalogue   fold to quote: an added product folds like cloth and flies into the quote list
   Capabilities  a thread sews down through the production steps as you scroll
   Contact     the form's seam stitches further as the brief is filled in
   Everywhere  woven labels, stitched underlines, seams between sections, cloth ripple on photos
   Reduced-motion visitors get the finished states without the movement. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BASE = window.SITE_BASE || "";
  const slow = +new URLSearchParams(location.search).get("slow") || 1;   // ?slow=4 to review motion
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = t => Math.max(0, Math.min(1, t));
  
  /* ================= LOOM ENGINE ================= */
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  const tileCache = new Map();
  function tile(hex, p, dpr, vertical) {
    const key = `${hex}${p}${dpr}${vertical}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const s = Math.round(p * dpr), cv = document.createElement("canvas");
    cv.width = cv.height = s;
    const g = cv.getContext("2d");
    const grad = vertical ? g.createLinearGradient(0, 0, s, 0) : g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, shade(hex, -.16)); grad.addColorStop(.45, shade(hex, .07)); grad.addColorStop(1, shade(hex, -.2));
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalAlpha = .12; g.fillStyle = "#000";                 // fibre lines
    for (let i = 1; i < s; i += Math.max(2, dpr * 2)) vertical ? g.fillRect(0, i, s, dpr * .5) : g.fillRect(i, 0, dpr * .5, s);
    tileCache.set(key, cv);
    return cv;
  }
  const STRUCTURE = {
    plain: (c, r) => (c + r) % 2 === 0,
    twill: (c, r) => (c + r) % 4 < 2,
    herringbone: (c, r) => { const b = 8, x = Math.floor(c / b) % 2 ? b - 1 - (c % b) : c % b; return (x + r) % 4 < 2; },
  };
  const expand = sett => sett.flatMap(([hex, n]) => Array(n).fill(hex));
  const mirror = a => a.concat(a.slice(1, -1).reverse());

  /* weave({base, front, W, H, p, rows, warp, weft, structure, tWarp, tWeave, onWoven, onDone}) → stop() */
  function weave(o) {
    const dpr = Math.min(devicePixelRatio || 1, 2), { W, H, p } = o;
    for (const cv of [o.base, o.front]) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; }
    const g = o.base.getContext("2d"), f = o.front.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0); f.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(W / p), rows = o.rows || Math.ceil(H / p);
    const warpAt = c => o.warp[c % o.warp.length], weftAt = r => o.weft[r % o.weft.length];
    const over = STRUCTURE[o.structure] || STRUCTURE.twill;
    const tWarp = o.tWarp * slow, t0w = tWarp * .74, tWeave = o.tWeave * slow;
    const drop = Array.from({ length: cols }, (_, c) => ({ delay: (c / cols) * tWarp * .5 + Math.random() * tWarp * .2, sway: Math.random() - .5 }));
    g.fillStyle = "#e9e1d3"; g.fillRect(0, 0, W, H);
    let row = 0, col = 0, start = 0, raf = 0, wovenFired = false;
    const cell = (r, k) => {
      const c = r % 2 ? cols - 1 - k : k;                       // the shuttle runs back and forth
      g.drawImage(over(c, r) ? tile(weftAt(r), p, dpr, false) : tile(warpAt(c), p, dpr, true), c * p, r * p, p, p);
      return c;
    };
    function frame(now) {
      if (!start) start = now;
      const t = now - start;
      f.clearRect(0, 0, W, H);
      if (t < tWarp * 1.5) {                                      // warp falls from the beam
        for (let c = 0; c < cols; c++) {
          const d = drop[c], k = easeOut(clamp01((t - d.delay) / (tWarp * .68)));
          if (k <= 0) continue;
          g.save(); g.translate(c * p + d.sway * (1 - k) * 4, 0);
          g.fillStyle = g.createPattern(tile(warpAt(c), p, dpr, true), "repeat");
          g.fillRect(0, row * p, p - .6, Math.max(0, k * H - row * p));
          g.restore();
        }
      }
      const target = easeInOut(clamp01((t - t0w) / tWeave)) * rows * cols;   // weft, row by row
      let sx = -1;
      while (row * cols + col < target && row < rows) { sx = cell(row, col); if (++col >= cols) { col = 0; row++; } }
      if (row < rows && t > t0w) {
        const y = row * p;
        f.fillStyle = "rgba(43,34,26,.55)"; f.fillRect(0, y + p + 1, W, 1.5);       // reed
        f.fillStyle = "rgba(255,248,235,.35)"; f.fillRect(0, y + p + 2.5, W, 1);
        if (sx >= 0) {                                                             // shuttle
          const x = sx * p + p / 2;
          f.fillStyle = "#6b4a2b"; f.beginPath(); f.ellipse(x, y + p / 2, 14, 3.4, 0, 0, Math.PI * 2); f.fill();
          f.fillStyle = "rgba(255,230,190,.5)"; f.fillRect(x - 8, y + p / 2 - 1.6, 16, 1);
        }
      }
      if (!wovenFired && t > t0w + tWeave * .55) { wovenFired = true; o.onWoven && o.onWoven(); }
      if (row >= rows) { f.clearRect(0, 0, W, H); o.onDone && o.onDone(); return; }
      raf = requestAnimationFrame(frame);
    }
    if (reduce) {                                                   // finished cloth, no motion
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) cell(r, k);
      o.onWoven && o.onWoven(); o.onDone && o.onDone();
      return () => {};
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  /* yarn palette, taken from the catalogue */
  const YARN = {
    Ecru: "#efe6d6", White: "#f8f4ec", Rust: "#a8463b", Cherry: "#b3262e", Wine: "#7e2f2c", Mustard: "#c58a2f",
    Emerald: "#2f5e46", Sage: "#8a9a7b", Navy: "#34414f", Indigo: "#3b4a7a", Cocoa: "#6b4a3a", Charcoal: "#3a3a3a",
  };

  /* ================= 1. HOME: LOOM HERO ================= */
  const heroMedia = $(".hero .hero-media");
  if (heroMedia && $("img", heroMedia) && !reduce) {
    const img = $("img", heroMedia), C = YARN;
    const SETT = [[C.Ecru, 4], [C.Rust, 2], [C.Ecru, 2], [C.Rust, 6], [C.White, 1], [C.Wine, 2], [C.Ecru, 3],
      [C.Navy, 9], ["#56606b", 1], [C.Mustard, 3], [C.Ecru, 3], [C.Rust, 2], [C.Ecru, 5], [C.Navy, 2], [C.White, 3], [C.Mustard, 2], [C.Ecru, 3]];
    const threads = mirror(expand(SETT));
    heroMedia.classList.add("loom");
    const base = document.createElement("canvas"), front = document.createElement("canvas");
    base.className = "loom-cloth"; front.className = "loom-front";
    const tag = document.createElement("a");
    tag.className = "loom-tag"; tag.href = BASE + "/products.html?cat=table-kitchen-sets";
    tag.innerHTML = '<span class="loom-state">On the loom</span><b>Harvest Plaid</b><span>Coordinated table &amp; kitchen range</span>';
    heroMedia.append(base, front, tag);
    let stop = () => {};
    const run = () => {
      stop(); heroMedia.classList.remove("woven", "revealed");
      const W = heroMedia.clientWidth, H = heroMedia.clientHeight, p = Math.max(4, Math.min(7, Math.round(W / 150)));
      const visible = Math.max(p * 10, Math.min(H, innerHeight - heroMedia.getBoundingClientRect().top));
      stop = weave({ base, front, W, H, p, rows: Math.ceil(visible / p), warp: threads, weft: threads, structure: "twill",
        tWarp: 760, tWeave: 2300, onWoven: () => heroMedia.classList.add("woven"), onDone: () => heroMedia.classList.add("revealed") });
    };
    img.complete ? run() : img.addEventListener("load", run, { once: true });
  }

  /* ================= 2. FABRICS: WEAVE STUDIO ================= */
  const fabricHead = location.pathname.endsWith("/fabrics.html") && $("main .page-head");
  if (fabricHead) {
    const PATTERNS = {
      check: { n: 3, name: "Check", structure: "twill", spec: "2/2 twill, yarn-dyed check", like: ["Harvest Plaid", "products.html?cat=table-kitchen-sets"],
        build: ([a, b, c]) => { const s = mirror(expand([[a, 10], [b, 3], [a, 2], [c, 6], [a, 2], [b, 3], [a, 4], [c, 1]])); return [s, s]; } },
      gingham: { n: 2, name: "Gingham", structure: "plain", spec: "plain weave, yarn-dyed gingham", like: ["Recycled cotton kitchen towels", "products.html?cat=kitchen-textiles"],
        build: ([a, b]) => { const s = expand([[a, 7], [b, 7]]); return [s, s]; } },
      stripe: { n: 3, name: "Stripe", structure: "plain", spec: "plain weave, warp stripe", like: ["Coastal Stripe Woven Cushion", "product/cc-2503-01.html"],
        build: ([a, b, c]) => [mirror(expand([[a, 14], [b, 4], [a, 3], [c, 2], [a, 3], [b, 4]])), [a]] },
      herringbone: { n: 2, name: "Herringbone", structure: "herringbone", spec: "herringbone twill, two-tone", like: ["Emerald Herringbone Kitchen Towel Set", "product/2402-25.html"],
        build: ([a, b]) => [[b], [a]] },
    };
    const st = { pattern: "check", yarns: ["Ecru", "Navy", "Rust"], slot: 0 };
    const sec = document.createElement("section");
    sec.className = "section tight studio";
    sec.innerHTML = `
      <div class="wrap studio-grid">
        <div class="studio-loom"><canvas class="loom-cloth"></canvas><canvas class="loom-front"></canvas></div>
        <div class="studio-ctl">
          <span class="eyebrow">Weave studio</span>
          <h2>Weave your own <em>check.</em></h2>
          <p class="studio-lead">Choose a pattern and up to three yarns. We weave it in front of you, and you can send it to us as a sample request.</p>
          <div class="studio-row"><span class="studio-label">Pattern</span>
            <div class="studio-patterns" role="radiogroup" aria-label="Pattern">${Object.entries(PATTERNS).map(([k, v]) =>
              `<button type="button" role="radio" data-pattern="${k}">${v.name}</button>`).join("")}</div></div>
          <div class="studio-row"><span class="studio-label">Yarns <small>pick a slot, then a colour</small></span>
            <div class="studio-slots">${["Ground", "Accent", "Accent"].map((l, i) =>
              `<button type="button" data-slot="${i}"><i></i><span>${l}<b></b></span></button>`).join("")}</div>
            <div class="studio-palette">${Object.entries(YARN).map(([n, h]) =>
              `<button type="button" data-yarn="${n}" title="${n}" aria-label="${n}" style="--y:${h}"></button>`).join("")}</div></div>
          <p class="studio-spec" aria-live="polite"></p>
          <div class="btn-row"><a class="btn btn-primary" data-studio-sample>Request a sample in this</a>
            <a class="link" data-studio-like></a></div>
        </div>
      </div>`;
    fabricHead.closest(".wrap").after(sec);
    const loomBox = $(".studio-loom", sec), [cb, cf] = $$("canvas", loomBox);
    let stop = () => {}, timer = 0;
    function render(rew = true) {
      const P = PATTERNS[st.pattern], used = P.n;
      $$("[data-pattern]", sec).forEach(b => b.setAttribute("aria-checked", b.dataset.pattern === st.pattern));
      $$("[data-slot]", sec).forEach((b, i) => {
        b.hidden = i >= used; b.classList.toggle("on", i === st.slot);
        $("i", b).style.background = YARN[st.yarns[i]]; $("b", b).textContent = st.yarns[i];
      });
      $$("[data-yarn]", sec).forEach(b => b.classList.toggle("on", b.dataset.yarn === st.yarns[st.slot]));
      const names = st.yarns.slice(0, used);
      $(".studio-spec", sec).textContent = `${P.spec} · ${names.join(", ")}`;
      const brief = `Sample request from the weave studio: ${P.name}, ${P.spec}, yarns ${names.join(" / ")}.`;
      $("[data-studio-sample]", sec).href = `${BASE}/contact.html?intent=sample&brief=${encodeURIComponent(brief)}`;
      const like = $("[data-studio-like]", sec);
      like.href = `${BASE}/${P.like[1]}`; like.textContent = `See it in our range: ${P.like[0]}`;
      if (!rew) return;
      clearTimeout(timer);
      timer = setTimeout(() => {                                  // short pause so quick clicking doesn't restart it constantly
        stop();
        const W = loomBox.clientWidth, H = loomBox.clientHeight, p = Math.max(4, Math.round(W / 96));
        const [warp, weft] = P.build(names.map(n => YARN[n]));
        stop = weave({ base: cb, front: cf, W, H, p, warp, weft, structure: P.structure, tWarp: 420, tWeave: 1250 });
      }, 120);
    }
    sec.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.pattern) { st.pattern = b.dataset.pattern; st.slot = 0; render(); }
      else if (b.dataset.slot) { st.slot = +b.dataset.slot; render(false); }
      else if (b.dataset.yarn) {
        st.yarns[st.slot] = b.dataset.yarn;
        st.slot = (st.slot + 1) % PATTERNS[st.pattern].n;
        render();
      }
    });
    // weave the first one when the studio scrolls into view
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); render(); } }, { threshold: .3 }).observe(loomBox);
    render(false);
  }

  /* ================= 3. CATALOGUE: FOLD INTO QUOTE LIST ================= */
  const pulseCount = () => $$("[data-quote-count]").forEach(el => { el.classList.remove("stitched"); void el.offsetWidth; el.classList.add("stitched"); });
  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-add]");
    if (!btn || btn.getAttribute("aria-pressed") === "true") return;    // only when adding, not removing
    const img = btn.closest(".card")?.querySelector(".ph img") || $("[data-main] img");
    const target = [$(".quote-link"), $(".menu-btn")].find(el => el && el.offsetParent);
    if (!img || !target || reduce) { setTimeout(pulseCount, 50); return; }
    const a = img.getBoundingClientRect(), b = target.getBoundingClientRect();
    const cloth = document.createElement("div");
    cloth.className = "fold-cloth";
    const src = `url("${img.currentSrc || img.src}")`, size = `${a.width}px ${a.height}px`;
    Object.assign(cloth.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height / 2 + "px" });
    cloth.style.setProperty("--src", src); cloth.style.setProperty("--size", size);
    // top half stays; bottom half is a flap that folds up over it, showing the back of the cloth
    cloth.innerHTML = '<div class="fc-top"></div><div class="fc-flap"><div class="fc-front"></div><div class="fc-back"></div></div>';
    document.body.append(cloth);
    const D = 1000 * slow, fold = .34;
    const cx = a.left + a.width / 2, cy = a.top + a.height / 4;               // centre of the folded piece
    const dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
    const end = 24 / a.width;
    cloth.querySelector(".fc-flap").animate([{ transform: "perspective(900px) rotateX(0deg)" }, { transform: "perspective(900px) rotateX(180deg)" }],
      { duration: D * fold, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
    cloth.animate([
      { transform: "none", offset: 0 },
      { transform: "translateY(-6px) scale(1.02)", offset: fold },                    // lifts as the fold lands
      { transform: `translate(${dx * .45}px, ${dy * .45 - 80}px) scale(${Math.max(end, .32)}) rotate(-5deg)`, offset: .7 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end}) rotate(-10deg)`, opacity: .85, offset: 1 },
    ], { duration: D, easing: "cubic-bezier(.55,0,.25,1)" }).onfinish = () => { cloth.remove(); pulseCount(); };
  }, true);

  /* ================= 4. CAPABILITIES: THREAD THROUGH THE PROCESS ================= */
  const rows = location.pathname.endsWith("/capabilities.html") && $(".rows");
  if (rows) {
    const NS = "http://www.w3.org/2000/svg";
    rows.classList.add("threaded");
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "thread-svg"); svg.setAttribute("aria-hidden", "true");
    const ghost = document.createElementNS(NS, "path"), path = document.createElementNS(NS, "path"), needle = document.createElementNS(NS, "g");
    ghost.setAttribute("class", "thread-ghost"); path.setAttribute("class", "thread-line");
    needle.setAttribute("class", "thread-needle");
    needle.innerHTML = '<path d="M0,-17 L1.6,6 L0,10 L-1.6,6 Z"/><ellipse cx="0" cy="-12" rx=".7" ry="2.6" fill="#f7f3ec"/>';
    svg.append(ghost, path, needle); rows.prepend(svg);
    const items = $$(".row", rows);
    let len = 0, knots = [];
    function layout() {
      const H = rows.offsetHeight, X = 18;
      svg.setAttribute("viewBox", `0 0 40 ${H}`); svg.style.height = H + "px";
      knots = items.map(r => r.offsetTop + 44);
      let d = `M${X},0`, y0 = 0;
      knots.forEach((y, i) => {                                  // a looping running stitch between steps
        const mid = (y0 + y) / 2, s = i % 2 ? 1 : -1;
        d += ` C${X + 14 * s},${y0 + (mid - y0) * .6} ${X - 14 * s},${mid + (y - mid) * .4} ${X},${y}`;
        y0 = y;
      });
      d += ` L${X},${H}`;
      ghost.setAttribute("d", d); path.setAttribute("d", d);
      len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      $$(".thread-knot", svg).forEach(k => k.remove());
      knots.forEach(y => { const k = document.createElementNS(NS, "circle"); k.setAttribute("class", "thread-knot"); k.setAttribute("cx", X); k.setAttribute("cy", y); k.setAttribute("r", 5); svg.append(k); });
      update();
    }
    function update() {
      const r = rows.getBoundingClientRect(), H = rows.offsetHeight;
      const y = reduce ? H : Math.max(0, Math.min(H, innerHeight * .62 - r.top));   // the needle sits just below mid-screen
      let lo = 0, hi = len;                                       // path length at this height (path runs downwards)
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; path.getPointAtLength(m).y < y ? lo = m : hi = m; }
      path.style.strokeDashoffset = `${len - lo}`;
      const pt = path.getPointAtLength(lo), pt2 = path.getPointAtLength(Math.min(len, lo + 2));
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI - 90;
      needle.setAttribute("transform", `translate(${pt.x},${pt.y}) rotate(${ang})`);
      needle.style.opacity = y > 4 && y < H - 4 ? 1 : 0;
      $$(".thread-knot", svg).forEach((k, i) => k.classList.toggle("tied", knots[i] <= y));
      items.forEach((it, i) => it.classList.toggle("sewn", knots[i] <= y));
    }
    layout();
    addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    addEventListener("resize", layout);
  }

  /* ================= 5. CONTACT: STITCH PROGRESS ================= */
  const form = $("#quote-form");
  if (form) {
    const brief = new URLSearchParams(location.search).get("brief");
    const ta = $("textarea[name=comments]", form);
    if (brief && ta && !ta.value) ta.value = brief;
    const req = $$("[required]", form).filter(el => el.type !== "hidden");
    const bar = document.createElement("div");
    bar.className = "form-seam"; bar.innerHTML = '<div class="form-seam-track"><i></i></div><span></span>';
    form.prepend(bar);
    const fill = $("i", bar), label = $("span", bar);
    const check = () => {
      const groups = new Set(), done = new Set();
      req.forEach(el => { const k = el.type === "radio" ? "r:" + el.name : el; groups.add(k); if (el.type === "radio" ? el.checked : el.value.trim()) done.add(k); });
      const k = groups.size ? done.size / groups.size : 0;
      fill.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0)`;
      label.textContent = k >= 1 ? "Brief complete, ready to send" : `${done.size} of ${groups.size} required details`;
      bar.classList.toggle("done", k >= 1);
    };
    form.addEventListener("input", check); form.addEventListener("change", check); check();
  }

  /* ================= SCROLL JOURNEY: something moves all the way down ================= */
  if (!reduce) {
    const vh = () => innerHeight;
    const onEnter = (els, fn, margin = "0px 0px -12% 0px") => {
      const ob = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); ob.unobserve(e.target); } }), { rootMargin: margin });
      els.forEach(el => ob.observe(el));
    };

    /* a. headings: words rise into place; italic words get a running-stitch underline */
    const split = node => {
      let i = 0;
      const walk = el => [...el.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement("span"); w.className = "w";
            const s = document.createElement("span"); s.textContent = part; s.style.setProperty("--i", i++);
            w.append(s); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
      walk(node);
      node.style.setProperty("--n", i);
      node.classList.add("words");
    };
    const heads = $$("main h1, main h2").filter(h => !h.closest(".studio"));
    heads.forEach(split);
    onEnter(heads, h => h.classList.add("words-in"), "0px 0px -8% 0px");

    /* b. photos unroll downwards like cloth as they arrive */
    const drops = $$(".split .img, .cat-card .img, .card .ph, .pdp [data-main]");
    drops.forEach(el => { el.classList.add("drop"); const sib = [...el.parentElement.parentElement.children].indexOf(el.parentElement); el.style.setProperty("--d", `${(Math.max(0, sib) % 4) * 90}ms`); });
    onEnter(drops, el => el.classList.add("dropped"), "0px 0px -6% 0px");

    /* c. numbers count up */
    const counters = $$(".hero-note span").filter(s => /\d/.test(s.textContent));
    onEnter(counters, s => {
      const m = s.textContent.match(/(\d+)/); if (!m) return;
      const n = +m[1], [pre, post] = s.textContent.split(m[1]), t0 = performance.now();
      const step = now => { const k = easeOut(clamp01((now - t0) / 1400)); s.textContent = pre + Math.round(n * k) + post; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });

    /* d. lists that get sewn: capability dividers, quality steps ticked off, buyer cards swing in like tags */
    const sewn = $$(".numbered > div, .steps li, .segments > div");
    sewn.forEach(el => { el.style.setProperty("--k", [...el.parentElement.children].indexOf(el)); el.classList.add("await"); });
    onEnter(sewn, el => el.classList.add("sewn-in"));

    /* e. fabric ribbon on the home page: two rows of swatches sliding in opposite directions */
    const catSec = $(".cat-grid")?.closest("section");
    let ribbon = null;
    if (catSec) {
      const IDS = ["cc-2503-01", "2402-25", "2408-01", "25001-10", "cc-2503-03", "2402-26", "2408-05", "dnr2406-05", "cc-2503-08", "2402-29",
        "2408-07", "25001-06", "cc-2503-11", "2402-33", "2408-02", "dnr2406-20", "cc-2503-13", "2402-34", "25001-14", "cc-2503-04", "24005-03", "2408-03", "25001-02", "dnr2406-12"];
      // pinked (zig-zag) edges, like a cut fabric sample
      const T = 14, pts = [];
      for (let i = 0; i <= T; i++) pts.push(`${(i / T) * 100}% ${i % 2 ? 0 : 2.6}%`);
      for (let i = 1; i <= T; i++) pts.push(`${i % 2 ? 100 : 97.4}% ${(i / T) * 100}%`);
      for (let i = T - 1; i >= 0; i--) pts.push(`${(i / T) * 100}% ${i % 2 ? 100 : 97.4}%`);
      for (let i = T - 1; i >= 1; i--) pts.push(`${i % 2 ? 0 : 2.6}% ${(i / T) * 100}%`);
      const pinked = `polygon(${pts.join(",")})`;
      const sw = ids => ids.map((id, i) => `<i style="background-image:url('${BASE}/assets/products/${id}-sm.webp');--r:${((i * 37) % 7) - 3}deg"></i>`).join("");
      const a = IDS.slice(0, 12), b = IDS.slice(12);
      ribbon = document.createElement("section");
      ribbon.className = "ribbon"; ribbon.setAttribute("aria-label", "Fabric samples from the range");
      ribbon.innerHTML = `<div class="ribbon-row" data-dir="-1">${sw(a.concat(a))}</div><div class="ribbon-row" data-dir="1">${sw(b.concat(b))}</div>
        <p class="ribbon-cap"><span>Woven</span><span>Embroidered</span><span>Printed</span><span>Tufted</span><span>Handloomed</span></p>`;
      ribbon.style.setProperty("--pinked", pinked);
      catSec.after(ribbon);
    }

    /* f. a swing tag hangs from the closing banner and sways with scroll speed */
    const band = $(".band .wrap");
    let tag = null;
    if (band) {
      tag = document.createElement("div");
      tag.className = "swing-tag"; tag.setAttribute("aria-hidden", "true");
      tag.innerHTML = '<i class="st-string"></i><div class="st-card"><i class="st-hole"></i><b>NIRVANA</b><span>OVERSEAS</span><em>Made in India</em><small>Samples on request</small></div>';
      band.classList.add("has-tag"); band.append(tag);
    }

    /* g. sewing progress: a line under the header that sews across as the page scrolls */
    const header = $(".site-header");
    let prog = null;
    if (header) {
      prog = document.createElement("div");
      prog.className = "sew-progress"; prog.setAttribute("aria-hidden", "true");
      prog.innerHTML = '<i></i><svg viewBox="-3 -14 6 28" width="6" height="28"><path d="M0,-12 L1.4,6 L0,9 L-1.4,6 Z"/><ellipse cx="0" cy="-8.5" rx=".6" ry="2" fill="#f7f3ec"/></svg>';
      header.append(prog);
    }

    /* one scroll loop for everything that follows the scroll position */
    const heroImg = $(".hero .hero-media img"), heroBox = heroImg && heroImg.closest(".hero-media");
    const bigImgs = $$(".split .img img");
    let lastY = scrollY, vel = 0, ang = 0, angV = 0, ticking = false;
    function frame() {
      ticking = false;
      const y = scrollY, H = vh(), docH = document.documentElement.scrollHeight - H;
      vel = vel * .8 + (y - lastY) * .2; lastY = y;

      if (prog) {
        const k = docH > 0 ? clamp01(y / docH) : 0;
        prog.style.setProperty("--p", k);
        prog.classList.toggle("on", y > 4);
      }
      if (heroBox && heroBox.classList.contains("revealed")) {               // the table drifts away as you leave the hero
        const k = clamp01(y / (heroBox.offsetHeight || 1));
        heroBox.style.setProperty("--hy", `${k * 60}px`); heroBox.style.setProperty("--hs", 1 + k * .06);
      }
      bigImgs.forEach(img => {                                               // gentle depth on large photos
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H) return;
        const k = (r.top + r.height / 2 - H / 2) / H;
        img.style.transform = `translateY(${(k * -7).toFixed(2)}%) scale(1.14)`;
      });
      if (ribbon) {
        const r = ribbon.getBoundingClientRect();
        if (r.bottom > -200 && r.top < H + 200) {
          const off = (H - r.top) * .45;
          $$(".ribbon-row", ribbon).forEach(row => {
            const w = row.scrollWidth / 2, d = +row.dataset.dir;
            const x = d < 0 ? -(off % w) : -w + (off % w);
            row.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
          });
        }
      }
      if (tag) {                                                              // a damped spring pushed by scroll speed
        angV += -ang * .06 - angV * .12 + vel * .045;
        ang += angV;
        ang = Math.max(-28, Math.min(28, ang));
        tag.style.setProperty("--a", `${ang.toFixed(2)}deg`);
        if (Math.abs(ang) > .05 || Math.abs(angV) > .05 || Math.abs(vel) > .5) { requestAnimationFrame(frame); ticking = true; return; }
      }
      if (Math.abs(vel) > .5) { requestAnimationFrame(frame); ticking = true; }
    }
    const kick = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    kick();
    // the hero photo can follow the scroll once its reveal has finished
    heroBox && new MutationObserver(() => { if (heroBox.classList.contains("revealed")) setTimeout(() => { heroBox.classList.add("settled"); kick(); }, 1700); })
      .observe(heroBox, { attributes: true, attributeFilter: ["class"] });
  }

  /* ================= SITE-WIDE: STITCH DETAILS ================= */
  $$("main > section + section").forEach(sec => {
    const seam = document.createElement("div");
    seam.className = "seam"; seam.setAttribute("aria-hidden", "true"); seam.innerHTML = "<i></i>";
    sec.classList.add("seamed"); sec.prepend(seam);
  });
  const io = !reduce && "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("sewn"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px" });
  $$(".seam").forEach(s => io ? io.observe(s) : s.classList.add("sewn"));

  /* ================= SITE-WIDE: FABRIC TOUCH ================= */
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
           <feTurbulence type="fractalNoise" baseFrequency="0.006 0.022" numOctaves="2" seed="${i + 3}"/>
           <feDisplacementMap in="SourceGraphic" scale="0" xChannelSelector="R" yChannelSelector="G"/>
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
      const poke = amt => { energy = Math.min(11, energy + amt); if (!raf) { img.style.filter = `url(#${id})`; raf = requestAnimationFrame(tick); } };
      box.addEventListener("pointerenter", e => { last = e; poke(7); });
      box.addEventListener("pointermove", e => { if (last) poke(Math.min(3, Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) * .08)); last = e; });
      box.addEventListener("pointerleave", () => { last = null; poke(4); });
    });
  }

  /* ================= HOME: COLLECTION WORLDS (cinematic stage) ================= */
  const heroSec = $(".hero");
  if (heroSec) {
    const IMG = id => `${BASE}/assets/products/${id.split("@")[0]}`;
    const POS = id => id.split("@")[1] || "50% 58%";
    const WORLDS = [
      { name: "Harvest Plaid", kicker: "Kitchen & Table Coordinates", word: "PLAID", img: "harvest-plaid-set-scene-lg.webp",
        line: "One plaid carried across the whole table and kitchen: tablecloth, runner, placemats, napkins, aprons, oven gloves and cushions.",
        chips: ["13 coordinated pieces", "Coordinated print"], coll: "kitchen-table-coordinates",
        bg: "#6a2c1e", pal: ["#c0503a", "#2f4a5c", "#d69a2d", "#efe6d4"], sw: ["hp-placemat-sm.webp@24% 45%", "hp-napkin-sm.webp@50% 50%"] },
      { name: "Emerald Herringbone", kicker: "Recycled Cotton Kitchen Towels", word: "WEAVE", img: "2402-25-lg.webp",
        line: "Herringbone, waffle and gingham, yarn-dyed and woven in RC 80/20 recycled cotton. Three towels to a set, 45×70 cm.",
        chips: ["190 gsm", "Yarn-dyed weave", "MOQ 500 sets"], coll: "kitchen-towels-2402",
        bg: "#0d4636", pal: ["#1f8a5e", "#f3f0e6", "#0a3328", "#f3f0e6"], sw: ["2402-25-sm.webp", "2402-34-sm.webp"] },
      { name: "Bobble Cross", kicker: "Handwoven Tassel Cushions", word: "LOOM", img: "cc-2503-09-lg.webp",
        line: "Handwoven cotton with a raised bobble motif, a navy band and tassels at every corner, backed in cotton duck.",
        chips: ["Handwoven", "Tufting & loops", "15 designs"], coll: "woven-tassel-2503",
        bg: "#1a2643", pal: ["#2e4277", "#efe6d4", "#c9a64a", "#efe6d4"], sw: ["cc-2503-08-sm.webp", "cc-2503-01-sm.webp"] },
      { name: "Damask Bloom", kicker: "Artisan Collection", word: "STITCH", img: "2408-01-lg.webp",
        line: "Dense hand embroidery on dyed cotton slub, finished by hand with a blanket-stitched edge.",
        chips: ["Hand embroidery", "50×50 cm", "14 designs"], coll: "artisan-collection",
        bg: "#71451f", pal: ["#b4552d", "#8c8a5a", "#e9dcc3", "#d9a441"], sw: ["2408-01-sm.webp", "2408-05-sm.webp"] },
      { name: "Red Snowflake", kicker: "Signature Embroidered Cushions", word: "FESTIVE", img: "dnr2406-05-lg.webp",
        line: "Chain-stitch embroidery and bead work on dyed cotton, from a range of more than forty seasonal designs.",
        chips: ["Chain stitch", "Beadwork", "44 designs"], coll: "signature-cushions-2406",
        bg: "#861a22", pal: ["#c8323a", "#f4efe6", "#2f5a3a", "#f4efe6"], sw: ["dnr2406-05-sm.webp", "dnr2406-20-sm.webp"] },
      { name: "Charcoal Pinstripe", kicker: "Duvet Cover Sets", word: "STRIPE", img: "nr-250225-03_a-lg.webp",
        line: "Yarn-dyed pinstripe in 100% cotton with a solid back. Duvet cover 140×200 cm with a 70×90 cm pillow case.",
        chips: ["Yarn-dyed weave", "100% cotton", "Set of two"], coll: "bedding-duvet-sets",
        bg: "#343d47", pal: ["#5f6f80", "#eef0f2", "#b98b5e", "#eef0f2"], sw: ["nr-250225-03_a-sm.webp", "nr-250225-04_a-sm.webp"] },
    ];

    /* the "ingredients": textile props drawn in code */
    const PROPS = {
      cone(c) {
        let l = "";
        for (let y = 12; y <= 78; y += 3.4) { const hw = 8 + (y - 6) / 76 * 15; l += `M${30 - hw} ${y.toFixed(1)}Q30 ${(y + 2.6).toFixed(1)} ${30 + hw} ${y.toFixed(1)}`; }
        return `<svg viewBox="0 0 74 92"><path d="M53 62q16-8 8-28t10-32" fill="none" stroke="${c[0]}" stroke-width="1.6"/><path d="M22 6h16l15 76H7z" fill="${c[0]}"/>
          <path d="${l}" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="1.1"/><path d="M22 6h16l15 76H7z" fill="url(#wvShade)"/>
          <ellipse cx="30" cy="82" rx="23" ry="5" fill="#d9c7a6"/><rect x="25.5" y="0" width="9" height="7" rx="1.5" fill="#e9dcc3"/></svg>`;
      },
      boll() {
        return `<svg viewBox="0 0 64 64"><path d="M32 36L13 52l12-6 7 16 7-16 12 6z" fill="#6b4a2f"/>
          <g fill="#f8f5ee" stroke="#e1d8c8" stroke-width="1"><circle cx="21" cy="29" r="12"/><circle cx="43" cy="29" r="12"/><circle cx="32" cy="17" r="12.5"/><circle cx="32" cy="33" r="11"/></g>
          <g fill="none" stroke="#e6ddcd" stroke-width="1.2"><path d="M26 22q4 3 2 8"/><path d="M38 22q-3 4 0 8"/></g></svg>`;
      },
      curl(c) {
        return `<svg viewBox="0 0 90 70"><path d="M4 50C20 66 40 60 38 42S18 22 30 12 64 10 60 30 40 52 58 58s26-10 28-24" fill="none" stroke="${c[0]}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
      },
      tassel(c) {
        let f = ""; for (let i = 0; i < 13; i++) { const x = 21 + i * 1.6; f += `<path d="M${x.toFixed(1)} 40q${(i - 6) * .6} 22 ${((i - 6) * 1.3).toFixed(1)} 44"/>`; }
        return `<svg viewBox="0 0 64 96"><path d="M31 0v20" stroke="${c[1]}" stroke-width="1.6"/><ellipse cx="31" cy="27" rx="9" ry="9.5" fill="${c[1]}"/>
          <rect x="21" y="34" width="20" height="5" rx="2" fill="${c[0]}"/><g fill="none" stroke="${c[1]}" stroke-width="1.5" stroke-linecap="round">${f}</g></svg>`;
      },
      button(c) {
        return `<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" fill="${c[2] || c[0]}"/><circle cx="25" cy="25" r="16" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>
          <g fill="rgba(0,0,0,.45)"><circle cx="20" cy="20" r="2.6"/><circle cx="30" cy="20" r="2.6"/><circle cx="20" cy="30" r="2.6"/><circle cx="30" cy="30" r="2.6"/></g>
          <path d="M20 20l10 10M30 20L20 30" stroke="${c[1]}" stroke-width="1.6"/><circle cx="18" cy="15" r="6" fill="rgba(255,255,255,.18)"/></svg>`;
      },
      spool(c) {
        let l = ""; for (let y = 14; y <= 62; y += 3) l += `M14 ${y}h36`;
        return `<svg viewBox="0 0 64 78"><rect x="6" y="2" width="52" height="10" rx="3" fill="#b98652"/><rect x="6" y="64" width="52" height="10" rx="3" fill="#a87543"/>
          <rect x="13" y="12" width="38" height="52" fill="${c[0]}"/><path d="${l}" stroke="rgba(0,0,0,.16)" stroke-width="1"/><rect x="13" y="12" width="38" height="52" fill="url(#wvShadeH)"/></svg>`;
      },
      needle(c) {
        return `<svg viewBox="0 0 120 40"><path d="M6 30c30-24 60 14 84-10" fill="none" stroke="${c[0]}" stroke-width="1.6"/>
          <path d="M84 22L118 6l-30 20z" fill="#c9c6bf"/><path d="M84 22l4 4 30-20z" fill="#8f8b84"/><ellipse cx="90" cy="21" rx="3.4" ry="1.2" transform="rotate(-25 90 21)" fill="#3a3732"/></svg>`;
      },
      swatch: null,
    };
    const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="wvShade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
      <linearGradient id="wvShadeH" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".4" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs></svg>`;
    // where props sit around the photo, in % of the visual box; d = depth (far < 1 < near)
    const SLOTS = [
      { x: 13, y: 17, d: .62, r: -18 }, { x: 80, y: 11, d: 1.05, r: 14 }, { x: 91, y: 47, d: .6, r: 30 }, { x: 10, y: 58, d: 1.08, r: -8 },
      { x: 82, y: 79, d: 1.55, r: -24 }, { x: 22, y: 89, d: .72, r: 12 }, { x: 93, y: 24, d: 1.32, r: -6 }, { x: 4, y: 35, d: 1.5, r: 22 },
    ];
    const KINDS = [
      ["cone", "swatch", "button", "curl", "cone", "boll", "swatch", "spool"],
      ["boll", "swatch", "curl", "cone", "swatch", "boll", "spool", "needle"],
      ["tassel", "swatch", "cone", "boll", "tassel", "curl", "swatch", "button"],
      ["needle", "swatch", "spool", "curl", "swatch", "button", "cone", "tassel"],
      ["button", "swatch", "needle", "curl", "swatch", "spool", "cone", "boll"],
      ["button", "swatch", "spool", "boll", "swatch", "curl", "needle", "cone"],
    ];
    const T = 12, pk = [];
    for (let i = 0; i <= T; i++) pk.push(`${(i / T) * 100}% ${i % 2 ? 0 : 4}%`);
    for (let i = 1; i <= T; i++) pk.push(`${i % 2 ? 100 : 96}% ${(i / T) * 100}%`);
    for (let i = T - 1; i >= 0; i--) pk.push(`${(i / T) * 100}% ${i % 2 ? 100 : 96}%`);
    for (let i = T - 1; i >= 1; i--) pk.push(`${i % 2 ? 0 : 4}% ${(i / T) * 100}%`);
    const PINKED = `polygon(${pk.join(",")})`;

    const sec = document.createElement("section");
    sec.className = "worlds";
    sec.setAttribute("aria-roledescription", "carousel");
    sec.setAttribute("aria-label", "Collections");
    sec.innerHTML = `${DEFS}
      <div class="wv-bar top"></div><div class="wv-bar bot"></div>
      <div class="wv-stage">
        <div class="wv-copy" aria-live="polite"></div>
        <div class="wv-visual">
          <div class="wv-word" aria-hidden="true"></div>
          <div class="wv-props back" aria-hidden="true"></div>
          <div class="wv-frame"></div>
          <div class="wv-props front" aria-hidden="true"></div>
        </div>
        <div class="wv-nav">
          <span class="wv-count"><b>01</b> / ${String(WORLDS.length).padStart(2, "0")}</span>
          <div class="wv-dots" role="tablist" aria-label="Choose a collection">${WORLDS.map((w, i) => `
            <button type="button" role="tab" aria-label="${w.name}" style="--c:${w.bg};background-image:url('${IMG(w.sw[0])}');background-position:${POS(w.sw[0])}">
              <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5"/></svg></button>`).join("")}</div>
          <div class="wv-arrows"><button type="button" data-step="-1" aria-label="Previous collection">←</button><button type="button" data-step="1" aria-label="Next collection">→</button></div>
        </div>
      </div>
      <div class="wv-grain" aria-hidden="true"></div>
      <div class="wv-marquee" aria-hidden="true"><div>${"Handwoven ✦ Hand embroidery ✦ Tufting ✦ Beadwork ✦ Yarn-dyed ✦ Rotary print ✦ Recycled cotton ✦ Coordinated print ✦ ".repeat(3)}</div></div>`;
    heroSec.after(sec);

    const copy = $(".wv-copy", sec), word = $(".wv-word", sec), frame = $(".wv-frame", sec), vis = $(".wv-visual", sec);
    const back = $(".wv-props.back", sec), front = $(".wv-props.front", sec), dots = $$(".wv-dots button", sec), count = $(".wv-count b", sec);
    const DUR = 7000;
    let cur = -1, timer = 0, started = false, inView = false, hover = false, busy = false;

    const anim = (el, kf, o) => reduce ? { finished: Promise.resolve(), cancel() {} } : el.animate(kf, o);

    function propEl(kind, w, slot, i) {
      const el = document.createElement("div");
      el.className = "wv-prop" + (slot.d < .8 ? " far" : slot.d > 1.3 ? " near" : "");
      el.style.cssText = `left:${slot.x}%;top:${slot.y}%;--d:${slot.d};--s:${(slot.d * (kind === "swatch" ? 1.25 : kind === "needle" ? 1.3 : 1)).toFixed(2)};--r:${slot.r}deg;--bob:${(5 + (i * 1.7) % 3).toFixed(1)}s;--bd:${(-i * .9).toFixed(1)}s`;
      const inner = kind === "swatch"
        ? `<i class="wv-swatch" style="background-image:url('${IMG(w.sw[i % w.sw.length])}');background-position:${POS(w.sw[i % w.sw.length])};clip-path:${PINKED}"></i>`
        : PROPS[kind](i % 2 ? [w.pal[2], w.pal[1], w.pal[0]] : w.pal);
      el.innerHTML = `<div class="wv-in"><div class="wv-bob">${inner}</div></div>`;
      return el;
    }

    function setWord(text) {
      const old = [...word.children];
      old.forEach((s, i) => anim(s, [{ transform: "none", opacity: 1 }, { transform: "translateY(-45%)", opacity: 0 }], { duration: 520, delay: i * 35, easing: "cubic-bezier(.6,0,.8,.4)", fill: "forwards" }).finished.then(() => s.remove()));
      const row = document.createElement("span"); row.className = "wv-letters";
      [...text].forEach((ch, i) => {
        const s = document.createElement("span"); s.textContent = ch; row.append(s);
        anim(s, [{ transform: "translateY(70%) rotate(4deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 1100, delay: 260 + i * 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
      word.append(row);
    }

    function setShot(w, dir) {
      const old = [...frame.children];
      old.forEach(o => { o.classList.add("leaving"); setTimeout(() => o.remove(), 1100); });
      const shot = document.createElement("div"); shot.className = "wv-shot";
      shot.innerHTML = `<img src="${IMG(w.img)}" alt="${w.name}, ${w.kicker.toLowerCase()}" decoding="async"><i class="wv-sheen"></i>`;
      frame.append(shot);
      anim(shot, [{ clipPath: dir < 0 ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1150, delay: 120, easing: "cubic-bezier(.7,0,.2,1)", fill: "backwards" });
    }

    function setProps(k, w) {
      [...back.children, ...front.children].forEach((p, i) => {
        const r = p.getBoundingClientRect(), vb = vis.getBoundingClientRect();
        const dx = r.left + r.width / 2 - (vb.left + vb.width / 2), dy = r.top + r.height / 2 - (vb.top + vb.height / 2), m = Math.hypot(dx, dy) || 1;
        anim(p.firstChild, [{ transform: "none", opacity: 1 }, { transform: `translate(${dx / m * 260}px,${dy / m * 200}px) rotate(${dx > 0 ? 70 : -70}deg) scale(.6)`, opacity: 0 }],
          { duration: 700, delay: i * 25, easing: "cubic-bezier(.5,0,.9,.5)", fill: "forwards" }).finished.then(() => p.remove());
      });
      SLOTS.forEach((slot, i) => {
        const el = propEl(KINDS[k][i], w, slot, i);
        (slot.d > 1 ? front : back).append(el);
        const dx = slot.x - 50, dy = slot.y - 50, m = Math.hypot(dx, dy) || 1;
        anim(el.firstChild, [{ transform: `translate(${dx / m * 320}px,${dy / m * 240}px) rotate(${dx > 0 ? -90 : 90}deg) scale(.5)`, opacity: 0 }, { transform: "none", opacity: 1 }],
          { duration: 1300, delay: 380 + i * 70, easing: "cubic-bezier(.18,.9,.28,1.12)", fill: "backwards" });
      });
    }

    function setCopy(w, k) {
      const html = `<p class="wv-kicker"><span>${String(k + 1).padStart(2, "0")}</span>${w.kicker}</p>
        <h2 class="wv-title">${w.name}</h2>
        <p class="wv-line">${w.line}</p>
        <ul class="wv-chips">${w.chips.map(c => `<li>${c}</li>`).join("")}</ul>
        <a class="wv-cta" href="${BASE}/products.html?c=${w.coll}">Explore the collection <span aria-hidden="true">→</span></a>`;
      const kids = [...copy.children];
      if (!kids.length || reduce) { copy.innerHTML = html; }
      else {
        kids.forEach((c, i) => anim(c, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-14px)" }], { duration: 320, delay: i * 30, easing: "ease-in", fill: "forwards" }));
        setTimeout(() => { copy.innerHTML = html; reveal(); }, 380);
        return;
      }
      reveal();
      function reveal() {
        [...copy.children].forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(26px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
          { duration: 900, delay: 120 + i * 90, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }));
      }
    }

    function show(k, dir = 1) {
      k = (k + WORLDS.length) % WORLDS.length;
      if (k === cur || busy) return;
      busy = true; setTimeout(() => busy = false, reduce ? 0 : 650);
      const w = WORLDS[k];
      sec.style.setProperty("--bg", w.bg);
      sec.style.setProperty("--accent", w.pal[0]);
      setShot(w, dir); setWord(w.word); setProps(k, w); setCopy(w, k);
      count.textContent = String(k + 1).padStart(2, "0");
      dots.forEach((d, i) => { d.setAttribute("aria-selected", i === k); d.classList.toggle("on", i === k); });
      cur = k;
      restart();
    }
    function restart() {
      clearTimeout(timer);
      sec.classList.remove("ticking"); void sec.offsetWidth;
      if (reduce || !inView || hover || document.hidden) return;
      sec.classList.add("ticking");
      timer = setTimeout(() => show(cur + 1, 1), DUR);
    }

    dots.forEach((d, i) => d.addEventListener("click", () => show(i, i > cur ? 1 : -1)));
    $$("[data-step]", sec).forEach(b => b.addEventListener("click", () => show(cur + +b.dataset.step, +b.dataset.step)));
    sec.addEventListener("keydown", e => { if (e.key === "ArrowRight") show(cur + 1, 1); if (e.key === "ArrowLeft") show(cur - 1, -1); });
    const stage = $(".wv-stage", sec);
    stage.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hover = true; restart(); } });
    stage.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hover = false; restart(); } sec.style.setProperty("--mx", 0); sec.style.setProperty("--my", 0); });
    stage.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = stage.getBoundingClientRect();
      sec.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
      sec.style.setProperty("--my", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
    });
    let sx = null;
    vis.addEventListener("pointerdown", e => { sx = e.clientX; });
    addEventListener("pointerup", e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
    document.addEventListener("visibilitychange", restart);

    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView && !started) { started = true; show(0); } else restart();
    }, { threshold: .35 }).observe(sec);

    // scroll: letterbox bars close in while the stage is centred; marquee runs with the scroll
    const bars = $$(".wv-bar", sec), mq = $(".wv-marquee > div", sec);
    let st = false;
    const onScroll = () => {
      st = false;
      const r = sec.getBoundingClientRect(), H = innerHeight;
      if (r.bottom < -50 || r.top > H + 50) return;
      const off = Math.min(1, Math.abs((r.top + r.height / 2) - H / 2) / (H * .75));
      sec.style.setProperty("--lb", (1 - off).toFixed(3));
      sec.style.setProperty("--sy", ((r.top + r.height / 2 - H / 2) / H).toFixed(3));
      mq.style.transform = `translate3d(${(-((H - r.top) * .35) % (mq.scrollWidth / 3)).toFixed(1)}px,0,0)`;
    };
    addEventListener("scroll", () => { if (!st) { st = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    if (reduce) sec.classList.add("still");
  }

})();
