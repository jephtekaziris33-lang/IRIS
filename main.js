/* IRIS Corporation — interactions du site */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var connection = navigator.connection || {};
  var saveData = !!connection.saveData;

  /* En-tête : fond plein dès que l'on fait défiler */
  var header = document.querySelector('[data-header]');
  function onScroll() { if (header) header.classList.toggle('is-scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Menu mobile */
  var toggle = document.querySelector('[data-menu-toggle]');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  }
  if (toggle) {
    toggle.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
  }
  document.querySelectorAll('[data-mobile-menu] a').forEach(function (link) {
    link.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  /* Lecteur vidéo plein écran (toutes les vidéos avec le son) */
  var modal = document.querySelector('[data-video-modal]');
  var player = modal ? modal.querySelector('video') : null;
  function resetPlayer() {
    if (!player) return;
    player.pause();
    player.removeAttribute('src');
    player.load();
  }
  function closeModal() {
    if (!modal) return;
    if (typeof modal.close === 'function' && modal.open) modal.close();
    else { modal.removeAttribute('open'); resetPlayer(); }
  }
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-video]');
    if (!trigger || !modal || !player) return;
    e.preventDefault();
    player.poster = trigger.getAttribute('data-poster') || '';
    player.src = trigger.getAttribute('data-video');
    modal.setAttribute('aria-label', trigger.getAttribute('data-title') || 'Vidéo');
    if (typeof modal.showModal === 'function') modal.showModal();
    else modal.setAttribute('open', '');
    var playing = player.play();
    if (playing && playing.catch) playing.catch(function () {});
  });
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('[data-close]')) closeModal();
    });
    modal.addEventListener('close', resetPlayer);
  }

  /* Aperçus muets : lecture seulement quand ils sont visibles, jamais en mode économie de données */
  var previews = document.querySelectorAll('video[data-autopreview]');
  if (previews.length && !reduceMotion && !saveData && 'IntersectionObserver' in window) {
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target;
        if (entry.isIntersecting) {
          video.preload = 'auto';
          var p = video.play();
          if (p && p.catch) p.catch(function () {});
        } else if (!video.paused) {
          video.pause();
        }
      });
    }, { threshold: 0.4 });
    previews.forEach(function (video) { watcher.observe(video); });
  }

  /* Filtres des réalisations */
  var filterButtons = document.querySelectorAll('[data-filter]');
  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var filter = button.getAttribute('data-filter');
      filterButtons.forEach(function (b) { b.setAttribute('aria-pressed', b === button ? 'true' : 'false'); });
      document.querySelectorAll('[data-cat]').forEach(function (item) {
        var cats = item.getAttribute('data-cat').split(' ');
        item.hidden = !(filter === 'tout' || cats.indexOf(filter) > -1);
      });
    });
  });

  /* Formulaire de contact (envoi par FormSubmit) */
  var form = document.getElementById('contactForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var button = form.querySelector('[type="submit"]');
      var status = document.getElementById('formStatus');
      var label = button.textContent;
      button.disabled = true;
      button.textContent = 'Envoi en cours…';
      status.textContent = '';
      status.removeAttribute('data-state');
      fetch('https://formsubmit.co/ajax/iriscorporation13@gmail.com', {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: new FormData(form)
      })
        .then(function (res) { if (!res.ok) throw new Error('envoi'); return res.json(); })
        .then(function () {
          status.textContent = 'Demande envoyée. Nous vous répondons sous 24 heures.';
          status.setAttribute('data-state', 'ok');
          form.reset();
        })
        .catch(function () {
          status.innerHTML = 'La demande n’est pas partie. Écrivez-nous sur <a href="https://wa.me/243962652198">WhatsApp au +243 962 652 198</a>.';
          status.setAttribute('data-state', 'error');
        })
        .then(function () { button.disabled = false; button.textContent = label; });
    });
  }

  /* Hero : le diaphragme s'ouvre sur l'iris */
  var lens = document.querySelector('[data-lens]');
  if (lens) initLens(lens);

  /* Immersion : en défilant, on « entre » dans la pupille jusqu'à la section vidéo */
  var hero = document.querySelector('[data-hero]');
  if (hero && !reduceMotion) initImmersiveHero(hero);

  function initImmersiveHero(hero) {
    var stage = hero.querySelector('.hero__stage');
    var visual = hero.querySelector('.hero__visual');
    var copy = hero.querySelector('.hero__copy');
    var curtain = hero.querySelector('.hero__curtain');
    var cue = hero.querySelector('.hero__cue');
    var eye = hero.querySelector('.lens');
    if (!stage || !visual || !copy || !curtain || !eye) return;
    var probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    var g = null, lastWidth = 0, ticking = false;

    function measure() {
      lastWidth = window.innerWidth;
      hero.classList.add('hero--immersive');
      visual.style.transform = 'none';
      var vh = probe.getBoundingClientRect().height || window.innerHeight;
      var stageH = stage.offsetHeight;                    // hauteur naturelle, au moins un écran
      var zoom = Math.round(vh * 0.85);                   // défilement consacré à l'entrée dans l'iris
      hero.style.height = (stageH + zoom) + 'px';
      hero.style.setProperty('--stage-top', Math.min(0, vh - stageH) + 'px');
      var s = stage.getBoundingClientRect(), l = eye.getBoundingClientRect();
      g = {
        vh: vh, w: s.width, stageH: stageH, zoom: zoom,
        pin: Math.max(0, stageH - vh),                    // défilement avant que la scène se fige
        cx: l.left - s.left + l.width / 2,
        cy: l.top - s.top + l.height / 2,
        targetY: stageH - vh / 2,                         // centre de la partie visible de la scène
        pupil: l.width * 0.098
      };
      update();
    }

    function update() {
      ticking = false;
      if (!g) return;
      var p = clamp((-hero.getBoundingClientRect().top - g.pin) / g.zoom);
      var move = smooth(0, 0.7, p);
      var scale = 1 + 1.35 * Math.pow(p, 2.2);
      var tx = (g.w / 2 - g.cx) * move, ty = (g.targetY - g.cy) * move;
      visual.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + scale.toFixed(4) + ')';
      var fade = 1 - smooth(0, 0.26, p);
      copy.style.opacity = fade.toFixed(3);
      copy.style.transform = 'translate3d(0,' + (-70 * smooth(0, 0.5, p)).toFixed(1) + 'px,0)';
      copy.style.visibility = fade < 0.02 ? 'hidden' : '';
      /* la pupille s'ouvre en rideau jusqu'à couvrir l'écran */
      var open = smooth(0.38, 0.94, p);
      var px = g.cx + tx, py = g.cy + ty;
      var far = Math.hypot(Math.max(px, g.w - px), Math.max(py, g.stageH - py));
      var r0 = g.pupil * scale;
      curtain.style.opacity = smooth(0.38, 0.55, p).toFixed(3);
      curtain.style.clipPath = 'circle(' + (open > 0 ? r0 + (far - r0) * open : 0).toFixed(1) + 'px at ' + px.toFixed(1) + 'px ' + py.toFixed(1) + 'px)';
      if (cue) cue.style.opacity = (1 - smooth(0, 0.1, p)).toFixed(3);
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    /* sur téléphone, la barre d'adresse change la hauteur : on ne recalcule que si la largeur change */
    window.addEventListener('resize', function () {
      if (window.innerWidth !== lastWidth) requestAnimationFrame(measure);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { requestAnimationFrame(measure); });
    measure();
  }

  /* Profondeur : le téléphone s'incline et les images glissent dans leur cadre */
  var depthItems = document.querySelectorAll('[data-depth]');
  var onScreen = [], depthTicking = false;
  if (depthItems.length && !reduceMotion && 'IntersectionObserver' in window) {
    var depthWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var i = onScreen.indexOf(entry.target);
        if (entry.isIntersecting && i < 0) onScreen.push(entry.target);
        else if (!entry.isIntersecting && i > -1) onScreen.splice(i, 1);
      });
      requestDepth();
    }, { rootMargin: '15% 0px' });
    depthItems.forEach(function (el) { depthWatch.observe(el); });
    window.addEventListener('scroll', requestDepth, { passive: true });
    window.addEventListener('resize', requestDepth);
  }
  function requestDepth() {
    if (!depthTicking) { depthTicking = true; requestAnimationFrame(applyDepth); }
  }
  function applyDepth() {
    depthTicking = false;
    var vh = window.innerHeight;
    onScreen.forEach(function (el) {
      var r = el.getBoundingClientRect();
      /* q vaut 1 quand l'élément entre par le bas, 0 au centre de l'écran, -1 quand il sort par le haut */
      var q = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2)));
      if (el.getAttribute('data-depth') === 'tilt') {
        el.style.transform = 'perspective(1100px) rotateX(' + (q * 14).toFixed(2) + 'deg) rotateY(' + (q * -10).toFixed(2) + 'deg) translate3d(0,' + (q * 26).toFixed(1) + 'px,0)';
      } else {
        var img = el.querySelector('img');
        if (img) img.style.transform = 'translate3d(0,' + (q * 6).toFixed(2) + '%,0) scale(1.14)';
      }
    });
  }

  function clamp(x) { return Math.min(1, Math.max(0, x)); }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }

  function initLens(lens) {
    var canvas = lens.querySelector('canvas');
    var blades = lens.querySelectorAll('[data-blade]');
    var seams = lens.querySelectorAll('[data-seam]');
    var edge = lens.querySelector('[data-edge]');
    var glow = lens.querySelector('[data-edge-glow]');
    var N = blades.length;
    var OPEN = 84, CLOSED = 2.5, TWIST = -0.9;

    paintIris(canvas);
    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { paintIris(canvas); }, 150);
    });

    if (reduceMotion || !N) {
      if (N) setAperture(OPEN, 0);
      lens.classList.add('is-ready', 'is-open');
      return;
    }

    setAperture(CLOSED, TWIST);
    lens.classList.add('is-ready');
    var start = null, DELAY = 380, DURATION = 1750;
    requestAnimationFrame(function step(now) {
      if (start === null) { start = now; lens.classList.add('is-opening'); }
      var t = Math.min(1, Math.max(0, (now - start - DELAY) / DURATION));
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setAperture(CLOSED + (OPEN - CLOSED) * e, TWIST * (1 - e));
      if (t < 1) requestAnimationFrame(step);
      else lens.classList.add('is-open');
    });

    /* L'iris suit légèrement la souris, comme un regard */
    if (window.matchMedia('(pointer: fine)').matches) {
      var zone = lens.closest('.hero') || document.body;
      zone.addEventListener('pointermove', function (ev) {
        var r = lens.getBoundingClientRect();
        var dx = (ev.clientX - (r.left + r.width / 2)) / window.innerWidth;
        var dy = (ev.clientY - (r.top + r.height / 2)) / window.innerHeight;
        lens.style.setProperty('--lx', (dx * 20).toFixed(1) + 'px');
        lens.style.setProperty('--ly', (dy * 20).toFixed(1) + 'px');
      });
      zone.addEventListener('pointerleave', function () {
        lens.style.setProperty('--lx', '0px');
        lens.style.setProperty('--ly', '0px');
      });
    }

    function setAperture(rho, phi) {
      var V = [], k, L = 400;
      for (k = 0; k < N; k++) {
        var a = phi + k * 2 * Math.PI / N - Math.PI / 2;
        V.push([rho * Math.cos(a), rho * Math.sin(a)]);
      }
      var edgeD = '';
      for (k = 0; k < N; k++) {
        var A = V[k], B = V[(k + 1) % N], P = V[(k - 1 + N) % N];
        var E = extend(A, B, L), F = extend(P, A, L);
        var mx = (E[0] + F[0]) / 2, my = (E[1] + F[1]) / 2, m = Math.hypot(mx, my) || 1;
        var G = [mx / m * L * 1.6, my / m * L * 1.6];
        blades[k].setAttribute('d', 'M' + pt(A) + 'L' + pt(B) + 'L' + pt(E) + 'L' + pt(G) + 'L' + pt(F) + 'Z');
        seams[k].setAttribute('d', 'M' + pt(B) + 'L' + pt(E));
        edgeD += (k ? 'L' : 'M') + pt(A);
      }
      edge.setAttribute('d', edgeD + 'Z');
      if (glow) glow.setAttribute('d', edgeD + 'Z');
    }
    function extend(from, to, L) {
      var dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1;
      return [to[0] + dx / l * L, to[1] + dy / l * L];
    }
    function pt(p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }
  }

  /* Texture de l'iris, dessinée une fois (graine fixe : même rendu à chaque visite) */
  function paintIris(canvas) {
    if (!canvas || !canvas.getContext) return;
    /* résolution renforcée : l'iris grossit quand on défile vers la section vidéo */
    var dpr = Math.min((window.devicePixelRatio || 1) * 1.5, 3);
    var size = Math.min(2048, Math.round(canvas.offsetWidth * dpr));
    if (!size) return;
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size / 2, R = size / 2, s = size / 600;
    var rnd = seeded(20261215);
    var i, a, r0, r1, g;

    g = ctx.createRadialGradient(c, c, 0, c, c, R);
    [[0, '#01040c'], [0.18, '#020a1f'], [0.22, '#0b318a'], [0.32, '#1c5fe8'], [0.48, '#3b8cff'],
     [0.62, '#2f7af5'], [0.78, '#174fc4'], [0.9, '#0a2a6e'], [1, '#030b20']]
      .forEach(function (stop) { g.addColorStop(stop[0], stop[1]); });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    /* fibres */
    ctx.lineCap = 'round';
    var colours = ['#cfe6ff', '#9fcbff', '#79b4ff', '#4f97ff', '#2a6cf0', '#0d3a9e'];
    for (i = 0; i < 1500; i++) {
      a = rnd() * Math.PI * 2;
      r0 = R * (0.2 + rnd() * 0.07);
      r1 = R * (0.48 + rnd() * 0.42);
      var wobble = (rnd() - 0.5) * 0.09, rm = (r0 + r1) / 2;
      ctx.globalAlpha = 0.05 + rnd() * 0.3;
      ctx.strokeStyle = colours[(rnd() * colours.length) | 0];
      ctx.lineWidth = (0.35 + rnd() * 1.15) * s;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.quadraticCurveTo(c + Math.cos(a + wobble) * rm, c + Math.sin(a + wobble) * rm,
        c + Math.cos(a + wobble * 0.3) * r1, c + Math.sin(a + wobble * 0.3) * r1);
      ctx.stroke();
    }

    /* traits lumineux, comme l'œil de la vidéo IRIS */
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 70; i++) {
      a = rnd() * Math.PI * 2;
      r0 = R * (0.24 + rnd() * 0.06);
      r1 = R * (0.42 + rnd() * 0.3);
      ctx.globalAlpha = 0.12 + rnd() * 0.3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = (0.5 + rnd() * 0.9) * s;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    /* collerette */
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#a8d4ff';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    for (var k = 0; k <= 240; k++) {
      var t = k / 240 * Math.PI * 2;
      var rr = R * (0.39 + Math.sin(t * 11) * 0.012 + (rnd() - 0.5) * 0.018);
      var x = c + Math.cos(t) * rr, y = c + Math.sin(t) * rr;
      if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    /* cryptes */
    ctx.globalAlpha = 1;
    for (i = 0; i < 30; i++) {
      a = rnd() * Math.PI * 2;
      var rc = R * (0.44 + rnd() * 0.36);
      ctx.save();
      ctx.translate(c + Math.cos(a) * rc, c + Math.sin(a) * rc);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(2,10,34,' + (0.08 + rnd() * 0.12).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(0, 0, (5 + rnd() * 9) * s, (2 + rnd() * 3) * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* anneau sombre au bord et ombre autour de la pupille */
    g = ctx.createRadialGradient(c, c, R * 0.74, c, c, R);
    g.addColorStop(0, 'rgba(3,11,32,0)');
    g.addColorStop(0.55, 'rgba(3,11,32,.5)');
    g.addColorStop(1, 'rgba(2,7,20,.96)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    g = ctx.createRadialGradient(c, c, R * 0.17, c, c, R * 0.3);
    g.addColorStop(0, 'rgba(1,4,12,.95)');
    g.addColorStop(1, 'rgba(1,4,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
})();
