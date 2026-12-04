/* ============================================================
   FP STUDIO v2 — Immersive scroll engine
   ============================================================ */

(() => {
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp  = (a, b, t) => a + (b - a) * t;

  /* ========================================================
     SCROLL DRIVER — pure scroll-event based for reliability
     ======================================================== */
  const state = { y: window.scrollY };
  let scrollScheduled = false;
  const onScroll = () => {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(() => {
      state.y = window.scrollY;
      updateParallax();
      updateHScroll();
      updatePantone();
      updateProgress();
      updateRail();
      scrollScheduled = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  /* ========================================================
     CUSTOM CURSOR
     ======================================================== */
  const cursor     = $('.cursor');
  const cursorRing = $('.cursor-ring');
  let cx = window.innerWidth / 2, cy = window.innerHeight / 2;
  let rx = cx, ry = cy;
  let tx = cx, ty = cy;
  window.addEventListener('mousemove', (e) => {
    tx = e.clientX; ty = e.clientY;
  });

  const hoverable = 'a, button, .btn, .skill, .perf-card, .video-card, .tool-chip, .service, .contact-link, .pack, .h-scroll__item, .pantone-card';
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest(hoverable)) document.body.classList.add('is-hover');
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest(hoverable)) document.body.classList.remove('is-hover');
  });

  // Mark draggable galleries (only the lifestyle horizontal scroll now —
  // Pantone is plain vertical scroll, no drag cursor needed).
  $$('.h-scroll').forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('is-drag'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('is-drag'));
  });

  /* ========================================================
     BOOT INTRO
     ======================================================== */
  const boot      = $('.boot');
  const bootCount = $('.boot__count');
  const bootBar   = $('.boot__bar > i');
  const hero      = $('.hero');

  if (boot) {
    let pct = 0;
    const start = performance.now();
    // Full intro on the first visit; a quick one when coming back in the same session
    let seen = false;
    try { seen = sessionStorage.getItem('fp-boot') === '1'; sessionStorage.setItem('fp-boot', '1'); } catch (e) {}
    const dur = seen ? 450 : 1500;
    const tick = (t) => {
      const e = Math.min(1, (t - start) / dur);
      pct = Math.floor(e * 100);
      if (bootCount) bootCount.textContent = String(pct).padStart(3, '0') + ' / 100';
      if (bootBar)   bootBar.style.width = pct + '%';
      if (e < 1) requestAnimationFrame(tick);
      else {
        setTimeout(() => {
          boot.classList.add('is-done');
          if (hero) hero.classList.add('is-ready');
          // unlock scroll
          document.documentElement.style.overflow = '';
          setTimeout(() => boot.remove(), 1400);
        }, 250);
      }
    };
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(tick);
    // safety fallback
    setTimeout(() => {
      boot.classList.add('is-done');
      if (hero) hero.classList.add('is-ready');
      document.documentElement.style.overflow = '';
    }, 3200);
  } else {
    if (hero) hero.classList.add('is-ready');
  }

  /* ========================================================
     NAV CLOCK
     ======================================================== */
  const clock = $('.nav__clock');
  const closingClock = $('#closing-clock');
  const updateClock = () => {
    const d = new Date();
    const t = new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZone: 'America/Argentina/Buenos_Aires', hour12: false,
    }).format(d);
    if (clock) clock.textContent = `BA · ${t}`;
    if (closingClock) closingClock.textContent = `BA — ${t}`;
  };
  updateClock(); setInterval(updateClock, 1000);

  // Closing title — line-by-line entrance when scrolled into view
  const closingEl = $('.closing');
  if (closingEl) {
    const closingIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          closingEl.classList.add('is-ready');
          closingIO.disconnect();
        }
      });
    }, { threshold: 0.25 });
    closingIO.observe(closingEl);
  }

  /* ========================================================
     PROGRESS BAR
     ======================================================== */
  const bar = $('.progress');
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = clamp(state.y / max, 0, 1);
    if (bar) bar.style.setProperty('--p', (p * 100) + '%');
  };

  /* ========================================================
     CHAPTER RAIL — active section indicator
     ======================================================== */
  const railItems = $$('.rail__item');
  const sections  = $$('[data-chapter]');
  const updateRail = () => {
    const vp = window.innerHeight;
    let active = 0;
    sections.forEach((sec, i) => {
      const r = sec.getBoundingClientRect();
      if (r.top <= vp * 0.4 && r.bottom > vp * 0.4) active = i;
    });
    railItems.forEach((it, i) => it.classList.toggle('is-active', i === active));
  };

  /* ========================================================
     CHAPTER FLASH — full-bleed overlay on entering a section
     ======================================================== */
  const flash = $('.chapter-flash');
  const flashNum   = $('.chapter-flash__num');
  const flashTitle = $('.chapter-flash__title');
  const flashMeta  = $('.chapter-flash__meta');
  let lastFlash = -1;
  let flashTimer = null;

  // Only flash for sections that opt-in via [data-flash]
  const flashSections = $$('[data-flash]');
  const triggerFlash = (sec) => {
    if (!flash) return;
    flashNum.textContent   = sec.dataset.flashNum || '';
    flashTitle.innerHTML   = sec.dataset.flashTitle || '';
    flashMeta.textContent  = sec.dataset.flashMeta || '';
    flash.style.background = sec.dataset.flashColor || 'var(--accent)';
    flash.style.color      = sec.dataset.flashInk || 'var(--cream)';
    flash.classList.remove('is-out');
    flash.classList.add('is-in');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flash.classList.remove('is-in');
      flash.classList.add('is-out');
      setTimeout(() => flash.classList.remove('is-out'), 700);
    }, 1900);
  };

  const flashIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        const idx = flashSections.indexOf(e.target);
        if (idx !== lastFlash) {
          lastFlash = idx;
          triggerFlash(e.target);
        }
      }
    });
  }, { rootMargin: '0px 0px -55% 0px', threshold: 0 });
  flashSections.forEach((s) => flashIO.observe(s));

  /* ========================================================
     SPLIT TEXT helpers
     ======================================================== */
  $$('.split').forEach((el) => {
    const html = el.innerHTML;
    // Split by whitespace, preserve <em>
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const out = [];
    const walk = (node, italic = false) => {
      if (node.nodeType === 3) {
        const words = node.textContent.split(/(\s+)/);
        words.forEach((w) => {
          if (!w.trim()) { out.push(w); return; }
          out.push({ word: w, italic });
        });
      } else if (node.nodeName === 'EM') {
        Array.from(node.childNodes).forEach((c) => walk(c, true));
      } else {
        Array.from(node.childNodes).forEach((c) => walk(c, italic));
      }
    };
    Array.from(tmp.childNodes).forEach((c) => walk(c, false));

    el.innerHTML = '';
    let delay = 0;
    out.forEach((piece) => {
      if (typeof piece === 'string') {
        el.appendChild(document.createTextNode(piece));
      } else {
        const wrap = document.createElement('span');
        wrap.className = 'word';
        const inner = document.createElement('i');
        inner.style.setProperty('--d', delay + 's');
        inner.style.fontStyle = piece.italic ? 'italic' : 'normal';
        if (piece.italic) inner.style.fontFamily = 'var(--f-serif)';
        inner.textContent = piece.word;
        wrap.appendChild(inner);
        el.appendChild(wrap);
        delay += 0.06;
      }
    });
  });

  /* ========================================================
     REVEAL OBSERVERS
     ======================================================== */
  const revealEls = $$('.reveal, .clip-reveal, .split, .art-piece');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  revealEls.forEach((el) => io.observe(el));

  /* Scroll-based fallback — guarantees reveals fire even if the
     IntersectionObserver above misses (some browsers / iframe contexts
     don't always deliver entries reliably for elements with clip-path). */
  const scrollReveal = () => {
    const vh = window.innerHeight;
    revealEls.forEach((el) => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.92 && r.bottom > 0) {
        el.classList.add('in');
        io.unobserve(el);
      }
    });
  };
  window.addEventListener('scroll', scrollReveal, { passive: true });
  window.addEventListener('resize', scrollReveal, { passive: true });
  // Run once on init + a couple of times shortly after, in case images
  // are still loading and layout shifts.
  scrollReveal();
  setTimeout(scrollReveal, 400);
  setTimeout(scrollReveal, 1200);

  /* ========================================================
     LIGHTBOX — Studio Wall viewer
     ======================================================== */
  const lb = $('#lb');
  if (lb) {
    const lbImg = $('#lb-img');
    const lbNum = $('#lb-num');
    const lbTitle = $('#lb-title');
    const lbCounter = $('#lb-counter');
    const lbClose = $('#lb-close');
    const lbPrev = $('#lb-prev');
    const lbNext = $('#lb-next');

    const pieces = $$('.art-piece').map((el, i) => {
      const img = el.querySelector('img');
      const cap = el.querySelector('.art-piece__cap');
      const num = cap ? cap.children[0].textContent.trim() : ('AD / 0' + (i+1));
      const title = cap ? cap.children[1].textContent.trim() : '';
      return { el, src: img.src, alt: img.alt, num, title };
    });

    let current = 0;

    const pad2 = (n) => String(n).padStart(2, '0');

    const renderLb = (idx) => {
      const p = pieces[idx];
      if (!p) return;
      current = idx;
      lbImg.src = p.src;
      lbImg.alt = p.alt;
      lbNum.textContent = p.num;
      lbTitle.textContent = p.title;
      lbCounter.textContent = `${pad2(idx+1)} / ${pad2(pieces.length)}`;
    };

    const openLb = (idx) => {
      renderLb(idx);
      lb.classList.add('is-open');
      lb.setAttribute('aria-hidden', 'false');
      document.body.classList.add('lb-open');
    };
    const closeLb = () => {
      lb.classList.remove('is-open');
      lb.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('lb-open');
    };
    const next = () => renderLb((current + 1) % pieces.length);
    const prev = () => renderLb((current - 1 + pieces.length) % pieces.length);

    pieces.forEach((p, i) => {
      p.el.addEventListener('click', (e) => {
        // ignore clicks if user is dragging via the custom cursor
        if (document.body.classList.contains('is-drag')) return;
        e.preventDefault();
        openLb(i);
      });
      // a11y: make focusable + activate on Enter
      p.el.setAttribute('tabindex', '0');
      p.el.setAttribute('role', 'button');
      p.el.setAttribute('aria-label', `Abrir ${p.num} — ${p.title}`);
      p.el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLb(i);
        }
      });
    });

    lbClose.addEventListener('click', closeLb);
    lbPrev.addEventListener('click', prev);
    lbNext.addEventListener('click', next);

    // click on backdrop (but not on the frame or nav) closes
    lb.addEventListener('click', (e) => {
      const stage = e.target.closest('.lb__frame, .lb__nav, .lb__head, .lb__foot');
      if (!stage) closeLb();
    });

    window.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    });
  }

  /* ========================================================
     HORIZONTAL SCROLL (Lifestyle)
     ======================================================== */
  const hsec = $('#h-scroll');
  let hsecMaxX = 0;
  const updateHScroll = () => {
    if (!hsec) return;
    const track = hsec.querySelector('.h-scroll__track');
    const prog = hsec.querySelector('.h-scroll__progress > i');
    const counter = hsec.querySelector('.h-scroll__counter');
    const rect = hsec.getBoundingClientRect();
    const vp = window.innerHeight;
    const total = hsec.offsetHeight - vp;
    const p = clamp(-rect.top / total, 0, 1);
    hsecMaxX = track.scrollWidth - window.innerWidth;
    track.style.transform = `translate3d(${-p * hsecMaxX}px, 0, 0)`;
    if (prog) prog.style.width = (p * 100) + '%';
    if (counter) counter.textContent = `${String(Math.floor(p * 6) + 1).padStart(2,'0')} / 06`;
  };

  /* ========================================================
     PANTONE — editorial sticky scroll (v2)
     Each Pantone color is its own 100vh page (real DOM block).
     We pick the page closest to viewport center → mark it active
     → CSS handles the card lift, sticky bg gets the hue, chrome
     gets the ink color, counter / name / code update.
     Zero transform math. Cards literally cannot "miss" the center
     because they're in the layout flow.
     ======================================================== */
  const pantone = $('#pantone-section');
  const ptBg     = pantone && pantone.querySelector('.pantone-v2__bg');
  const ptChrome = pantone && pantone.querySelector('.pantone-v2__chrome');
  const ptNum    = pantone && pantone.querySelector('.pantone-v2__num');
  const ptCode   = pantone && pantone.querySelector('.pantone-v2__code');
  const ptTitle  = pantone && pantone.querySelector('.pantone-v2__title');
  const ptPages  = pantone ? $$('.pantone-v2__page', pantone) : [];

  let ptLastIdx = -1;

  const updatePantone = () => {
    if (!pantone || !ptPages.length) return;
    const vp = window.innerHeight;
    const center = vp / 2;

    // Pick the page whose vertical center is closest to viewport center.
    let bestIdx = 0, bestDist = Infinity;
    for (let i = 0; i < ptPages.length; i++) {
      const r = ptPages[i].getBoundingClientRect();
      const c = r.top + r.height / 2;
      const d = Math.abs(c - center);
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }

    if (bestIdx === ptLastIdx) return; // no change → cheap exit
    ptLastIdx = bestIdx;

    ptPages.forEach((p, i) => p.classList.toggle('is-active', i === bestIdx));

    const active = ptPages[bestIdx];
    const bg   = active.dataset.bg;
    const ink  = active.dataset.ink;
    const name = active.dataset.name;
    const code = active.dataset.code;

    if (ptBg)     ptBg.style.backgroundColor = bg;
    if (ptChrome) ptChrome.style.color = ink;
    if (ptNum)    ptNum.textContent = String(bestIdx + 1).padStart(2, '0');
    if (ptCode)   ptCode.textContent = code;
    if (ptTitle)  ptTitle.textContent = name;
  };

  /* ========================================================
     PARALLAX: hero bg, star, generic [data-parallax]
     ======================================================== */
  const heroBgImg = $('.hero__bg img');
  const heroStar  = $('.hero__star');
  const heroTitle = $('.hero__title');
  const heroBg    = $('.hero__bg');

  const parImgs = $$('[data-parallax]');

  /* Hero: eased follow instead of 1:1 with scrollY, so mouse-wheel steps
     (≈100px each) glide instead of jumping. GPU-only transforms. */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let heroCur = window.scrollY, heroRaf = 0;
  const paintHero = (y) => {
    const vh = window.innerHeight;
    if (y > vh * 1.4) return; // hero is off-screen: nothing to paint
    if (heroBgImg) heroBgImg.style.transform = `translate3d(0, ${(y * 0.3).toFixed(2)}px, 0) scale(${(1.05 + Math.min(y, vh) * 0.00005).toFixed(4)})`;
    if (heroStar)  heroStar.style.transform  = `translate3d(0, ${(y * 0.55).toFixed(2)}px, 0) rotate(${(y * 0.4).toFixed(2)}deg)`;
    if (heroTitle) heroTitle.style.transform = `translate3d(0, ${(y * -0.08).toFixed(2)}px, 0)`;
    if (heroBg) heroBg.style.opacity = (1 - Math.min(y, vh) / vh * 0.6).toFixed(3);
  };
  const heroTick = () => {
    const target = window.scrollY;
    heroCur += (target - heroCur) * 0.14;
    if (Math.abs(target - heroCur) < 0.3) heroCur = target;
    paintHero(heroCur);
    heroRaf = heroCur !== target ? requestAnimationFrame(heroTick) : 0;
  };
  // easing only smooths the existing parallax (no extra motion), so it runs
  // even with reduced-motion on — Windows often reports it by default.
  const kickHero = () => {
    if (!heroRaf) heroRaf = requestAnimationFrame(heroTick);
  };

  const updateParallax = () => {
    kickHero();

    // read all rects first, then write (avoids layout thrashing)
    const vp = window.innerHeight;
    const reads = parImgs.map((el) => el.getBoundingClientRect());
    parImgs.forEach((el, i) => {
      const rect = reads[i];
      if (rect.bottom < -200 || rect.top > vp + 200) return; // off-screen
      const center = rect.top + rect.height / 2;
      const offset = (center - vp / 2) / vp;
      const strength = parseFloat(el.dataset.parallax || '30');
      const ty = -offset * strength;
      const img = el.querySelector('img') || el;
      img.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scale(1.08)`;
    });
  };

  /* ========================================================
     Initial paint
     ======================================================== */
  updateParallax();
  updateHScroll();
  updatePantone();
  updateProgress();
  updateRail();

  /* ========================================================
     MAGNETIC BUTTONS (subtle)
     ======================================================== */
  $$('.btn').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.15;
      const y = (e.clientY - r.top  - r.height / 2) * 0.15;
      btn.style.transform = `translate(${x}px, ${y}px)`;
    });
    btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
  });

  /* ========================================================
     VIDEO CARDS — click anywhere to open modal lightbox
     ======================================================== */
  const videoModal = document.getElementById('videoModal');
  if (videoModal) {
    const modalVideo = videoModal.querySelector('.video-modal__video');
    const modalFallback = videoModal.querySelector('.video-modal__fallback');
    const modalFallbackLink = modalFallback.querySelector('a');
    const modalClose = videoModal.querySelector('.video-modal__close');

    const openModal = (src, poster) => {
      modalFallback.classList.remove('is-visible');
      modalVideo.classList.remove('is-hidden');
      modalVideo.poster = poster || '';
      modalVideo.src = src;
      modalFallbackLink.href = src;
      videoModal.classList.add('is-open');
      videoModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      // Try to play; if fails (codec), show fallback
      const tryPlay = modalVideo.play();
      if (tryPlay && tryPlay.catch) {
        tryPlay.catch(() => { /* user can hit play manually */ });
      }
      modalVideo.addEventListener('error', () => {
        modalVideo.classList.add('is-hidden');
        modalFallback.classList.add('is-visible');
      }, { once: true });
    };

    const closeModal = () => {
      modalVideo.pause();
      modalVideo.removeAttribute('src');
      modalVideo.load();
      videoModal.classList.remove('is-open');
      videoModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };

    $$('.video-card[data-video]').forEach((card) => {
      card.style.cursor = 'pointer';
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const posterVid = card.querySelector('.video-card__poster');
        const src = (posterVid && (posterVid.currentSrc || posterVid.src)) || card.dataset.video;
        openModal(src, card.dataset.poster);
      });
    });

    modalClose.addEventListener('click', closeModal);
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && videoModal.classList.contains('is-open')) closeModal();
    });
  }

  /* legacy inline-video cards (kept for future-use) */
  $$('.video-card').forEach((card) => {
    if (card.dataset.video) return; // handled above
    const v = card.querySelector('video');
    const play = card.querySelector('.video-card__play');
    if (!v || !play) return;
    play.addEventListener('click', (e) => {
      e.preventDefault();
      if (v.paused) { v.play(); v.muted = false; card.classList.add('is-playing'); }
      else { v.pause(); card.classList.remove('is-playing'); }
    });
  });

  /* ========================================================
     IMAGE LIGHTBOX (click any .img-wrap img to enlarge)
     ======================================================== */
  const imgLightbox = document.getElementById('imgLightbox');
  if (imgLightbox) {
    const lbImg     = imgLightbox.querySelector('.img-lightbox__img');
    const lbCounter = imgLightbox.querySelector('.img-lightbox__counter');
    const lbAlt     = imgLightbox.querySelector('.img-lightbox__alt');
    const lbClose   = imgLightbox.querySelector('.img-lightbox__close');
    const lbPrev    = imgLightbox.querySelector('.img-lightbox__nav--prev');
    const lbNext    = imgLightbox.querySelector('.img-lightbox__nav--next');

    let currentGroup = [];   // array of <img> elements
    let currentIndex = 0;

    // Selectors of every image-card variant present in the layout
    const cardSelectors = [
      '.img-wrap',         // (legacy)
      '.clip-reveal',      // detail grid
      '.h-scroll__item',   // lifestyle horizontal scroll
      '.pantone-card',     // pantone collection
      '.perf-card__media', // ads (Performance Creative)
      '.art-piece'         // dirección de arte
    ];
    // Group containers — when you open one image, ← → cycles through its siblings here
    const groupSelectors = '.detail-grid, .h-scroll__track, .pantone-v2, .perf__grid, .art-grid, .gallery-section, .ads-grid';

    const showAt = (i) => {
      if (!currentGroup.length) return;
      currentIndex = (i + currentGroup.length) % currentGroup.length;
      const img = currentGroup[currentIndex];
      lbImg.classList.remove('is-loaded');
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt || '';
      lbAlt.textContent = img.alt || '';
      lbCounter.textContent = String(currentIndex + 1).padStart(2,'0') + ' / ' + String(currentGroup.length).padStart(2,'0');
      lbImg.onload = () => lbImg.classList.add('is-loaded');
      if (lbImg.complete) lbImg.classList.add('is-loaded');
    };

    const openLightbox = (clicked) => {
      const card = clicked.closest(cardSelectors.join(','));
      const scope = (card && card.closest(groupSelectors)) || (card && card.parentElement) || document;
      const imgs = Array.from(scope.querySelectorAll(cardSelectors.map(s => s + ' img').join(',')));
      currentGroup = imgs.length ? imgs : [clicked];
      const idx = currentGroup.indexOf(clicked);
      imgLightbox.classList.toggle('is-single', currentGroup.length <= 1);
      imgLightbox.classList.add('is-open');
      imgLightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      showAt(idx >= 0 ? idx : 0);
    };

    const closeLightbox = () => {
      imgLightbox.classList.remove('is-open');
      imgLightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      setTimeout(() => {
        if (!imgLightbox.classList.contains('is-open')) {
          lbImg.removeAttribute('src');
          lbImg.classList.remove('is-loaded');
        }
      }, 400);
    };

    // Wire up every matching card
    document.querySelectorAll(cardSelectors.join(',')).forEach((wrap) => {
      const img = wrap.querySelector('img');
      if (!img) return;
      if (wrap.closest('.video-card')) return; // those open the video modal
      wrap.classList.add('zoomable');
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        e.preventDefault();
        openLightbox(img);
      });
    });

    lbClose.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', (e) => { e.stopPropagation(); showAt(currentIndex - 1); });
    lbNext.addEventListener('click', (e) => { e.stopPropagation(); showAt(currentIndex + 1); });
    imgLightbox.addEventListener('click', (e) => {
      if (e.target === imgLightbox || e.target.classList.contains('img-lightbox__figure')) closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (!imgLightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft')  showAt(currentIndex - 1);
      else if (e.key === 'ArrowRight') showAt(currentIndex + 1);
    });
  }

  /* ========================================================
     EXPLICATIVOS — lazy muted previews that play only in view
     ======================================================== */
  const previewCards = $$('.expl-card');
  previewCards.forEach((card, i) => card.style.setProperty('--i', i % 5));
  const loadPreview = (v) => {
    if (v.dataset.src && !v.getAttribute('src')) {
      v.src = v.dataset.src;
      v.preload = 'auto';
    }
  };
  previewCards.forEach((card) => {
    const v = card.querySelector('video');
    if (!v) return;
    v.muted = true;
    v.addEventListener('timeupdate', () => {
      if (v.duration) card.style.setProperty('--vp', (v.currentTime / v.duration).toFixed(4));
    });
  });
  // Load a bit before it's visible, play only while it's on screen
  const nearIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { loadPreview(e.target); nearIO.unobserve(e.target); } });
  }, { rootMargin: '600px 0px' });
  const playIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && !document.body.classList.contains('modal-open')) {
        loadPreview(v);
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else {
        v.pause();
      }
    });
  }, { threshold: 0.45 });
  previewCards.forEach((card) => {
    const v = card.querySelector('video');
    if (v) { nearIO.observe(v); playIO.observe(v); }
  });

  // Short-form cards (existing reels): muted preview on hover
  $$('.video-card[data-video]:not(.expl-card)').forEach((card) => {
    const v = card.querySelector('video');
    if (!v) return;
    v.muted = true; v.loop = true;
    card.addEventListener('mouseenter', () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); });
    card.addEventListener('mouseleave', () => { v.pause(); });
  });

  // Pause every preview while the modal plays with sound
  $$('.video-card[data-video]').forEach((card) => {
    card.addEventListener('click', () => {
      document.body.classList.add('modal-open');
      $$('.video-card video').forEach((v) => v.pause());
    });
  });
  const vmClose = () => {
    document.body.classList.remove('modal-open');
    // resume the previews that are on screen
    previewCards.forEach((card) => {
      const v = card.querySelector('video');
      const r = card.getBoundingClientRect();
      if (v && r.top < innerHeight && r.bottom > 0) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    });
  };
  const vm = document.getElementById('videoModal');
  if (vm) new MutationObserver(() => { if (!vm.classList.contains('is-open')) vmClose(); })
    .observe(vm, { attributes: true, attributeFilter: ['class'] });

  // Glow drift in the dark section
  const expl = $('.expl');
  if (expl) {
    window.addEventListener('scroll', () => {
      const r = expl.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      expl.style.setProperty('--glow', (r.top * -0.25).toFixed(1) + 'px');
    }, { passive: true });
  }

  // Lazy-decode every image that isn't in the first screen
  $$('img').forEach((img, i) => {
    if (img.closest('.hero')) return;
    img.loading = 'lazy';
    img.decoding = 'async';
  });

  /* ========================================================
     SMOOTH ANCHOR
     ======================================================== */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href.length <= 1) return;
      const tgt = document.querySelector(href);
      if (!tgt) return;
      e.preventDefault();
      window.scrollTo({ top: tgt.getBoundingClientRect().top + window.scrollY, behavior: 'smooth' });
    });
  });

  /* ========================================================
     CURSOR DRAW (own RAF for smoothness)
     ======================================================== */
  const drawCursor = () => {
    cx = lerp(cx, tx, 0.55);
    cy = lerp(cy, ty, 0.55);
    rx = lerp(rx, tx, 0.18);
    ry = lerp(ry, ty, 0.18);
    if (cursor)     cursor.style.transform     = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
    if (cursorRing) cursorRing.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(drawCursor);
  };
  drawCursor();
})();
