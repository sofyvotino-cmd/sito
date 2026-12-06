/* Motore del sito: legge window.SITE (da contenuti.js) e disegna le pagine.
   Non serve modificare questo file per cambiare i contenuti. */
(function () {
  var app = document.getElementById("app");
  var imgMap = {};      // usato solo dall'anteprima dell'editor per le foto non ancora salvate
  var filtro = "";      // categoria selezionata nella griglia lavori
  var observer;

  var FONTS = {
    editoriale: ['"Inter Tight", system-ui, sans-serif', '"Inter Tight", system-ui, sans-serif', '"Instrument Serif", Georgia, serif'],
    grotesk: ['"Space Grotesk", system-ui, sans-serif', '"Inter", system-ui, sans-serif', '"Instrument Serif", Georgia, serif'],
    serif: ['"Cormorant Garamond", Georgia, serif', '"Inter", system-ui, sans-serif', '"Cormorant Garamond", Georgia, serif'],
    classico: ['Verdana, Geneva, sans-serif', 'Verdana, Geneva, sans-serif', 'Georgia, serif']
  };

  function S() {
    var s = window.SITE;
    s.home = s.home || {};
    s.home.servizi = s.home.servizi || [];
    s.home.collaborazioni = s.home.collaborazioni || [];
    s.aspetto = s.aspetto || {};
    return s;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function src(p) { return imgMap[p] || p; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  // L'ultima parola del nome in corsivo elegante
  function fancyName(n) { var w = String(n || "").trim().split(/\s+/); if (w.length < 2) return esc(n); var last = w.pop(); return esc(w.join(" ")) + " <em>" + esc(last) + "</em>"; }

  function videoEmbed(url, autoplay) {
    if (!url) return "";
    url = url.trim();
    var ap = autoplay ? "autoplay=1&" : "";
    var m = url.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)([\w-]{11})/);
    if (m) {
      // Aperto dal computer (file://) YouTube rifiuta il player (errore 153): lo faccio passare dal sito online (player.html).
      if (location.protocol === "file:") return '<iframe src="https://www.sofiavotinotinygrade.com/player.html?v=' + m[1] + '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy"></iframe>';
      return '<iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + "?" + ap + 'rel=0&modestbranding=1&playsinline=1" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy"></iframe>';
    }
    m = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]+))?/);
    if (m) {
      var h = m[2] || (url.match(/[?&]h=([0-9a-f]+)/) || [])[1];
      return '<iframe src="https://player.vimeo.com/video/' + m[1] + "?" + (h ? "h=" + h + "&" : "") + ap + 'title=0&byline=0&portrait=0&dnt=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
    }
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return '<video src="' + esc(url) + '" controls playsinline preload="metadata"' + (autoplay ? " autoplay" : "") + "></video>";
    if (/^https?:\/\//.test(url)) return '<iframe src="' + esc(url) + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe>';
    return "";
  }

  function applyLook() {
    var a = S().aspetto, r = document.documentElement.style;
    if (a.sfondo) r.setProperty("--bg", a.sfondo);
    if (a.testo) r.setProperty("--fg", a.testo);
    if (a.accento) r.setProperty("--accent", a.accento);
    var f = FONTS[a.font] || FONTS.editoriale;
    r.setProperty("--font-title", f[0]); r.setProperty("--font-body", f[1]); r.setProperty("--font-accent", f[2]);
    var g = S().generale;
    document.querySelector("[data-logo]").textContent = g.logo || g.nome;
  }

  // ---------- griglia lavori ----------
  function categories() {
    var seen = {}, out = [];
    S().progetti.forEach(function (p) { var c = (p.categoria || "").trim(); if (c && !seen[c.toLowerCase()]) { seen[c.toLowerCase()] = 1; out.push(c); } });
    return out;
  }
  // righe alternate da 2 e da 3 progetti, l'ultima riga sempre piena
  function spans(n) {
    var out = [], i = 0;
    while (n > 0) {
      var k = i % 2 === 0 ? 2 : 3;
      if (n <= 3) k = n;
      else if (n - k === 1) k = k === 2 ? 3 : 2;
      for (var j = 0; j < k; j++) out.push(k === 1 ? "s6" : k === 2 ? "s3" : "");
      n -= k; i++;
    }
    return out;
  }
  function worksGrid() {
    var all = S().progetti;
    var list = filtro ? all.filter(function (p) { return (p.categoria || "").toLowerCase() === filtro.toLowerCase(); }) : all;
    var sp = spans(list.length);
    return '<div class="works">' + list.map(function (p, i) {
      var meta = [p.categoria, p.anno].filter(Boolean).join(" — ");
      return '<a class="work reveal ' + sp[i] + '" href="#/work/' + esc(p.slug) + '">' +
        '<div class="work-media">' + (p.copertina ? '<img src="' + esc(src(p.copertina)) + '" alt="' + esc(p.titolo) + '" loading="lazy">' : "") +
        '<span class="work-num">' + pad(all.indexOf(p) + 1) + "</span>" +
        (p.video ? '<span class="play">Play</span>' : '<span class="play">View</span>') + "</div>" +
        '<div class="work-info"><span class="work-title">' + esc(p.titolo) + "</span>" + (meta ? '<span class="work-meta">' + esc(meta) + "</span>" : "") + "</div></a>";
    }).join("") + "</div>";
  }
  function filtersBar() {
    var cats = categories();
    if (cats.length < 2) return "";
    return '<div class="filters">' + ['<button class="chip' + (filtro ? "" : " on") + '" data-filtro="">All</button>']
      .concat(cats.map(function (c) { return '<button class="chip' + (filtro.toLowerCase() === c.toLowerCase() ? " on" : "") + '" data-filtro="' + esc(c) + '">' + esc(c) + "</button>"; })).join("") + "</div>";
  }
  function worksSection(num, title) {
    var n = S().progetti.length;
    return '<section class="section" id="lavori"><header class="sec-head reveal"><span class="sec-num">' + num + "</span><h2>" + title + '</h2><span class="sec-count">' + pad(n) + " projects</span></header>" +
      filtersBar() + '<div data-grid>' + worksGrid() + "</div></section>";
  }

  // ---------- pagine ----------
  function home() {
    var s = S(), g = s.generale, h = s.home, c = s.contatti;
    var media = g.videoCopertina
      ? '<video autoplay muted loop playsinline ' + (g.immagineCopertina ? 'poster="' + esc(src(g.immagineCopertina)) + '"' : "") + ' src="' + esc(g.videoCopertina) + '"></video>'
      : (g.immagineCopertina ? '<img class="hero-img" src="' + esc(src(g.immagineCopertina)) + '" alt="">' : "");
    var titles = s.progetti.map(function (p) { return "<span>" + esc(p.titolo) + '</span><span class="sep">✦</span>'; }).join("");
    var out = '<section class="hero">' + media +
      '<div class="hero-inner"><p class="eyebrow rise">' + esc(g.sottotitolo) + (g.luogo ? " · " + esc(g.luogo) : "") + "</p>" +
      '<h1 class="hero-name rise d1">' + fancyName(g.nome) + "</h1>" +
      '<div class="hero-bottom rise d2">' + (g.frase ? '<p class="hero-claim">' + esc(g.frase) + "</p>" : "<span></span>") +
      '<div class="hero-cta">' + (!g.showreel ? '<a class="btn" href="#/work" data-scroll="lavori"><span class="dot"></span>See the work</a>'
        : /(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)[\w-]{11}|vimeo\.com\/(?:video\/)?\d+|\.(mp4|webm|mov)(\?|$)/i.test(g.showreel)
          ? '<button class="btn" data-reel><span class="dot"></span>Watch showreel</button>'
          : '<a class="btn" href="' + esc(g.showreel) + '" target="_blank" rel="noopener"><span class="dot"></span>' + (/youtube\.com|youtu\.be/i.test(g.showreel) ? "YouTube channel" : /vimeo\.com/i.test(g.showreel) ? "Vimeo channel" : "Watch my work") + ' ↗</a>') +
      '<a class="btn ghost" href="#/contact">Work with me</a></div></div></div>' +
      '<a class="scroll-cue" href="#/work" data-scroll="lavori">Scroll</a></section>' +
      (titles ? '<div class="marquee" aria-hidden="true"><div class="track">' + titles + titles + "</div></div>" : "") +
      worksSection("01", "Selected <em>work</em>");
    if (h.manifesto) out += '<section class="statement" data-statement><p class="eyebrow" style="margin-bottom:28px">Approach</p><p>' +
      esc(h.manifesto).split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ") +
      '</p><a class="link-arrow" href="#/about">More about me →</a></section>';
    if (h.servizi.length) out += '<section class="section"><header class="sec-head reveal"><span class="sec-num">02</span><h2>What I <em>do</em></h2><span class="sec-count"></span></header>' +
      '<div class="services">' + h.servizi.map(function (v, i) { return '<div class="svc reveal"><span class="svc-n">(' + pad(i + 1) + ")</span><h3>" + esc(v.titolo) + "</h3><p>" + esc(v.testo) + "</p></div>"; }).join("") + "</div></section>";
    if (h.collaborazioni.length) out += '<section class="section"><header class="sec-head reveal"><span class="sec-num">03</span><h2>Worked <em>with</em></h2><span class="sec-count"></span></header>' +
      '<div class="collabs reveal' + (h.collaborazioni.some(function (c) { return c && c.logo; }) ? " has-logos" : "") + '">' + h.collaborazioni.map(function (c) {
        if (typeof c === "string") c = { nome: c };
        return c.logo ? '<span class="logo-item" title="' + esc(c.nome) + '"><img src="' + esc(src(c.logo)) + '" alt="' + esc(c.nome) + '" loading="lazy"></span>' : "<span>" + esc(c.nome) + "</span>";
      }).join("") + "</div></section>";
    return out + cta();
  }

  function cta() {
    var h = S().home, c = S().contatti;
    return '<section class="cta reveal"><p class="eyebrow"><span class="live"></span>Available for new projects</p>' +
      "<h2>" + esc(h.ctaTitolo || "Let's work together.") + "</h2>" + (h.ctaTesto ? '<p class="lead">' + esc(h.ctaTesto) + "</p>" : "") +
      '<div class="row"><a class="btn" href="#/contact">Start a project →</a>' + (c.email ? '<a class="mail" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "") + "</div></section>";
  }

  function work() { return '<div style="height:40px"></div>' + worksSection("", "All <em>work</em>") + cta(); }

  function project(slug) {
    var list = S().progetti, i = list.findIndex(function (p) { return p.slug === slug; });
    if (i < 0) return work();
    var p = list[i], next = list[(i + 1) % list.length];
    var v = videoEmbed(p.video);
    var meta = [];
    if (p.categoria) meta.push("<div>Type<b>" + esc(p.categoria) + "</b></div>");
    if (p.anno) meta.push("<div>Year<b>" + esc(p.anno) + "</b></div>");
    var foto = (p.foto || []);
    return '<article class="project">' +
      '<div class="project-head"><div><p class="eyebrow rise">Project ' + pad(i + 1) + " / " + pad(list.length) + '</p><h1 class="rise d1">' + esc(p.titolo) + "</h1></div>" +
      (meta.length ? '<div class="meta-list rise d2">' + meta.join("") + "</div>" : "") + "</div>" +
      (v ? '<div class="player rise d2">' + v + "</div>" : (p.copertina ? '<div class="player rise d2"><img src="' + esc(src(p.copertina)) + '" alt="" style="width:100%;height:100%;object-fit:cover"></div>' : "")) +
      (p.descrizione ? '<div class="desc reveal"><span class="eyebrow">About the project</span><p>' + esc(p.descrizione) + "</p></div>" : "") +
      (foto.length ? '<div class="gallery">' + foto.map(function (f) { return '<img class="reveal" src="' + esc(src(f)) + '" alt="' + esc(p.titolo) + '" loading="lazy">'; }).join("") + "</div>" : "") +
      (list.length > 1 ? '<a class="next reveal" href="#/work/' + esc(next.slug) + '">' + (next.copertina ? '<img src="' + esc(src(next.copertina)) + '" alt="">' : "") +
        '<div class="next-inner"><div><p class="eyebrow">Next project</p><h3>' + esc(next.titolo) + '</h3></div><span class="arrow">→</span></div></a>' : "") +
      "</article>" + cta();
  }

  function paragraphs(t) { return String(t || "").split(/\n\s*\n/).map(function (b) { return "<p>" + esc(b).replace(/\n/g, "<br>") + "</p>"; }).join(""); }

  function socialLinks(c) {
    return [["Instagram", c.instagram], ["Vimeo", c.vimeo], ["YouTube", c.youtube]].filter(function (x) { return x[1]; });
  }
  function socials(c) {
    var l = socialLinks(c);
    return l.length ? '<div class="socials">' + l.map(function (x) { return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + x[0] + " ↗</a>"; }).join("") + "</div>" : "";
  }

  function about() {
    var a = S().about, c = S().contatti, h = S().home;
    return '<section class="page"><p class="eyebrow rise">About</p><h1 class="rise d1">' + fancyName(a.titolo || "About me") + "</h1>" +
      '<div class="about-wrap' + (a.foto ? " has-photo" : "") + '">' +
      (a.foto ? '<img class="reveal" src="' + esc(src(a.foto)) + '" alt="' + esc(S().generale.nome) + '">' : "") +
      '<div class="about-text rise d2">' + paragraphs(a.testo) + socials(c) + "</div></div></section>" +
      (h.servizi.length ? '<section class="section"><header class="sec-head reveal"><span class="sec-num">—</span><h2>What I <em>do</em></h2><span class="sec-count"></span></header><div class="services">' +
        h.servizi.map(function (v, i) { return '<div class="svc reveal"><span class="svc-n">(' + pad(i + 1) + ")</span><h3>" + esc(v.titolo) + "</h3><p>" + esc(v.testo) + "</p></div>"; }).join("") + "</div></section>" : "") +
      cta();
  }

  function contact() {
    var c = S().contatti, h = S().home;
    var tipi = h.servizi.map(function (v) { return v.titolo; }).concat(["Something else"]);
    return '<section class="page"><p class="eyebrow rise"><span class="live"></span>Available for new projects</p><h1 class="rise d1">' + fancyName(c.titolo || "Let's talk") + "</h1>" +
      '<div class="contact-grid"><div class="rise d2">' + (c.intro ? '<p class="lead">' + esc(c.intro) + "</p>" : "") +
      (c.email ? '<a class="big-mail" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "") + socials(c) + "</div>" +
      (c.mostraModulo ? '<form class="form rise d3" name="contatti" data-form>' +
        '<input type="hidden" name="form-name" value="contatti"><p hidden><input name="bot-field"></p>' +
        '<label>Your name<input name="nome" required autocomplete="name"></label>' +
        '<label>Email<input name="email" type="email" required autocomplete="email"></label>' +
        '<label>Project type<select name="progetto">' + tipi.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("") + "</select></label>" +
        '<label>Tell me about it<textarea name="messaggio" required placeholder="Artist, idea, timing, budget…"></textarea></label>' +
        '<button class="btn" type="submit"><span class="dot"></span>Send message</button><p class="ok" data-ok hidden></p></form>' : "<div></div>") +
      "</div></section>";
  }

  function footer() {
    var s = S(), g = s.generale, c = s.contatti;
    var links = socialLinks(c).map(function (x) { return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + x[0] + "</a>"; });
    if (c.email) links.unshift('<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>");
    links.push('<a href="#" data-top>Back to top ↑</a>');
    document.querySelector("[data-footer]").innerHTML =
      '<div class="foot-big">' + fancyName(g.nome) + "</div>" +
      '<div class="foot-row"><span>© ' + new Date().getFullYear() + " " + esc(g.nome) + (g.luogo ? " · " + esc(g.luogo) : "") + '</span><span class="foot-links">' + links.join("") + "</span></div>";
  }

  function bindForm() {
    var f = document.querySelector("[data-form]");
    if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(f), ok = f.querySelector("[data-ok]");
      var mailto = function () {
        location.href = "mailto:" + S().contatti.email + "?subject=" + encodeURIComponent(data.get("progetto") + " — " + data.get("nome")) +
          "&body=" + encodeURIComponent(data.get("messaggio") + "\n\n" + data.get("nome") + " — " + data.get("email"));
      };
      if (!/^https?:/.test(location.protocol)) return mailto();
      fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(data).toString() })
        .then(function (r) { if (!r.ok) throw 0; f.reset(); ok.hidden = false; ok.textContent = "Thank you! I'll get back to you soon."; })
        .catch(mailto);
    });
  }

  // ---------- effetti ----------
  function reveal() {
    if (observer) observer.disconnect();
    if (!("IntersectionObserver" in window)) { document.querySelectorAll(".reveal").forEach(function (e) { e.classList.add("in"); }); return; }
    observer = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); observer.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal:not(.in)").forEach(function (e) { observer.observe(e); });
  }
  function statement() {
    var st = document.querySelector("[data-statement]"); if (!st) return;
    var r = st.getBoundingClientRect(), words = st.querySelectorAll(".w");
    var p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3)));
    var lit = Math.round(p * words.length * 1.3);
    words.forEach(function (w, i) { w.classList.toggle("lit", i < lit); });
  }
  function openReel(url) {
    // Un canale o una playlist non si possono mostrare nel riquadro: li apro in una nuova scheda.
    var single = /(?:youtu\.be\/|[?&]v=|embed\/|shorts\/)[\w-]{11}|vimeo\.com\/(?:video\/)?\d+|\.(mp4|webm|mov)(\?|$)/i.test(url || "");
    if (!single) { window.open(url, "_blank", "noopener"); return; }
    var lb = document.createElement("div");
    lb.className = "lightbox"; lb.innerHTML = '<button class="close">Close ✕</button><div class="reel">' + videoEmbed(url, true) + "</div>";
    lb.onclick = function (e) { if (!e.target.closest(".reel")) lb.remove(); };
    document.body.appendChild(lb);
  }

  function render() {
    applyLook();
    var h = location.hash.replace(/^#\/?/, "").split("/");
    var route = h[0] || "";
    app.innerHTML = route === "work" && h[1] ? project(decodeURIComponent(h[1])) :
      route === "work" ? work() : route === "about" ? about() : route === "contact" ? contact() : home();
    footer();
    document.querySelectorAll("[data-nav]").forEach(function (a) { a.classList.toggle("active", a.dataset.nav === route); });
    document.querySelector(".nav").classList.remove("open");
    var g = S().generale, cur = route === "work" && h[1] && S().progetti.find(function (p) { return p.slug === h[1]; });
    document.title = cur ? cur.titolo + " — " + g.nome : (g.titoloScheda || g.nome);
    bindForm(); reveal(); statement(); onScroll();
  }

  function onScroll() {
    var hasHero = !!document.querySelector(".hero");
    document.querySelector(".top").classList.toggle("solid", !hasHero || scrollY > innerHeight * 0.7);
    statement();
  }

  window.addEventListener("hashchange", function () { render(); scrollTo(0, 0); });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.querySelector(".menu-btn").addEventListener("click", function () {
    var n = document.querySelector(".nav"); n.classList.toggle("open"); this.setAttribute("aria-expanded", n.classList.contains("open"));
  });
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-top]")) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); return; }
    var sc = t.closest("[data-scroll]");
    if (sc && document.getElementById(sc.dataset.scroll)) { e.preventDefault(); document.getElementById(sc.dataset.scroll).scrollIntoView({ behavior: "smooth" }); return; }
    if (t.closest("[data-reel]")) { openReel(S().generale.showreel); return; }
    var ch = t.closest("[data-filtro]");
    if (ch) { filtro = ch.dataset.filtro; var sec = ch.closest("section"); sec.querySelector(".filters").outerHTML = filtersBar(); sec.querySelector("[data-grid]").innerHTML = worksGrid(); reveal(); return; }
    if (t.matches(".gallery img")) {
      var lb = document.createElement("div");
      lb.className = "lightbox"; lb.innerHTML = '<img src="' + t.src + '" alt="">';
      lb.onclick = function () { lb.remove(); };
      document.body.appendChild(lb);
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var lb = document.querySelector(".lightbox"); if (lb) lb.remove(); } });

  // Anteprima dal pannello di modifica
  window.addEventListener("message", function (e) {
    var d = e.data || {};
    if (d.tipo === "anteprima") {
      window.SITE = d.site; imgMap = d.immagini || {};
      if (d.vai && location.hash !== d.vai) { location.hash = d.vai; } else { var y = scrollY; render(); document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); }); scrollTo(0, y); }
    }
  });

  render();
})();
