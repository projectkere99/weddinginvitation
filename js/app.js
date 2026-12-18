/* ====== LOADER ====== */
window.addEventListener('load', () => {
  setTimeout(() => {
    document.getElementById('loader')?.classList.add('hidden');
  }, 400);
});

/* ====== CONTENT BINDING ====== */
let contentData = null;

async function loadContent() {
  try {
    const res = await fetch('/data/content.json?t=' + Date.now());
    if (!res.ok) throw new Error('Gagal load content');
    contentData = await res.json();
    bindContent(contentData);
    return contentData;
  } catch (e) {
    console.error('Content load error:', e);
  }
}

function getPath(obj, path) {
  return path.split('.').reduce((acc, k) => acc?.[k], obj);
}

function bindContent(data) {
  // Text binding
  document.querySelectorAll('[data-bind]').forEach(el => {
    const val = getPath(data, el.dataset.bind);
    if (val !== undefined && val !== null) el.textContent = val;
  });

  // Attribute binding: data-bind-attr="href:event.akad.mapsUrl"
  document.querySelectorAll('[data-bind-attr]').forEach(el => {
    el.dataset.bindAttr.split(',').forEach(pair => {
      const [attr, path] = pair.trim().split(':');
      const val = getPath(data, path);
      if (val !== undefined) el.setAttribute(attr.trim(), val);
    });
  });

  // Background image binding
  document.querySelectorAll('[data-bind-bg]').forEach(el => {
    const val = getPath(data, el.dataset.bindBg);
    if (val) el.style.backgroundImage = `url('${val}')`;
  });

  // Image src binding
  document.querySelectorAll('[data-bind-src]').forEach(el => {
    const val = getPath(data, el.dataset.bindSrc);
    if (val) el.src = val;
  });

  // Loops
  bindStory(data.story || []);
  bindGallery(data.gallery || []);
  bindGiftAccounts(data.gift?.accounts || []);

  // Hide gift section if disabled
  if (data.gift && data.gift.enabled === false) {
    document.getElementById('gift')?.style.setProperty('display', 'none');
  }

  // Update document title
  if (data.meta?.title) document.title = data.meta.title;
}

/* ====== STORY LOOP ====== */
function bindStory(stories) {
  const container = document.getElementById('storyTimeline');
  if (!container) return;
  if (!stories.length) { container.innerHTML = '<p style="text-align:center;color:var(--text-light)">Belum ada cerita.</p>'; return; }
  container.innerHTML = stories.map((s, i) => `
    <div class="story-item reveal">
      <div class="story-content">
        <div class="story-year">${escapeHtml(s.year)}</div>
        <div class="story-title">${escapeHtml(s.title)}</div>
        <div class="story-text">${escapeHtml(s.text)}</div>
      </div>
      <div class="story-dot"></div>
      <div class="story-empty"></div>
    </div>
  `).join('');
  observeReveals();
}

/* ====== GALLERY ====== */
function bindGallery(photos) {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;
  if (!photos.length) {
    grid.innerHTML = '<div class="gallery-empty">✨ Foto-foto akan segera hadir ✨</div>';
    return;
  }
  grid.innerHTML = photos.map((p, i) => `
    <div class="gallery-item reveal-zoom" data-index="${i}">
      <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.caption || '')}" loading="lazy">
    </div>
  `).join('');
  observeReveals();
  initLightbox(photos);
}

function initLightbox(photos) {
  let lb = document.querySelector('.lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = `
      <button class="lightbox-btn lightbox-close" aria-label="Close">✕</button>
      <button class="lightbox-btn lightbox-prev" aria-label="Previous">‹</button>
      <img class="lightbox-img" src="" alt="">
      <button class="lightbox-btn lightbox-next" aria-label="Next">›</button>
      <div class="lightbox-caption"></div>
    `;
    document.body.appendChild(lb);
  }

  let current = 0;
  const imgEl = lb.querySelector('.lightbox-img');
  const capEl = lb.querySelector('.lightbox-caption');

  function show(i) {
    current = (i + photos.length) % photos.length;
    imgEl.src = photos[current].url;
    capEl.textContent = photos[current].caption || '';
  }

  document.querySelectorAll('.gallery-item').forEach(el => {
    el.addEventListener('click', () => {
      show(parseInt(el.dataset.index));
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  });

  lb.querySelector('.lightbox-close').onclick = close;
  lb.querySelector('.lightbox-prev').onclick = () => show(current - 1);
  lb.querySelector('.lightbox-next').onclick = () => show(current + 1);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });

  function close() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });

  // Swipe mobile
  let touchStartX = 0;
  lb.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
  });
}

/* ====== GIFT ACCOUNTS ====== */
function bindGiftAccounts(accounts) {
  const container = document.getElementById('giftAccounts');
  if (!container) return;
  if (!accounts.length) { container.innerHTML = ''; return; }
  container.innerHTML = accounts.map(a => `
    <div class="gift-account reveal">
      <div class="gift-bank">${escapeHtml(a.bank)}</div>
      <div class="gift-number" title="Klik untuk copy">${escapeHtml(a.number)}</div>
      <div class="gift-name">a/n ${escapeHtml(a.name)}</div>
    </div>
  `).join('');
  // Copy to clipboard
  container.querySelectorAll('.gift-number').forEach(el => {
    el.addEventListener('click', () => {
      navigator.clipboard.writeText(el.textContent.trim());
      const orig = el.textContent;
      el.style.color = 'var(--accent)';
      el.textContent = '✓ Tersalin!';
      setTimeout(() => { el.textContent = orig; el.style.color = ''; }, 1500);
    });
  });
  observeReveals();
}

/* ====== SCROLL REVEAL ====== */
function observeReveals() {
  const els = document.querySelectorAll('.reveal:not(.visible), .reveal-zoom:not(.visible)');
  if (!('IntersectionObserver' in window)) {
    els.forEach(e => e.classList.add('visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
  els.forEach(el => io.observe(el));
}

/* ====== PROGRESS BAR ====== */
function updateProgressBar() {
  const bar = document.getElementById('progressBar');
  if (!bar) return;
  const scrollTop = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = (scrollTop / docHeight) * 100;
  bar.style.width = progress + '%';
}

/* ====== NAVBAR SCROLL ====== */
function updateNavbar() {
  const nav = document.getElementById('navbar');
  if (!nav) return;
  if (window.scrollY > 60) nav.classList.add('scrolled');
  else nav.classList.remove('scrolled');
}

/* ====== PARALLAX HERO ====== */
function updateParallax() {
  const heroBg = document.getElementById('heroBg');
  if (!heroBg) return;
  const scrollY = window.scrollY;
  if (scrollY < window.innerHeight) {
    heroBg.style.transform = `translateY(${scrollY * 0.4}px)`;
  }
}

/* ====== SCROLL LISTENER ====== */
let ticking = false;
window.addEventListener('scroll', () => {
  if (!ticking) {
    requestAnimationFrame(() => {
      updateProgressBar();
      updateNavbar();
      updateParallax();
      ticking = false;
    });
    ticking = true;
  }
}, { passive: true });

/* ====== NAV TOGGLE (mobile) ====== */
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', () => menu.classList.toggle('open'));
    menu.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => menu.classList.remove('open'));
    });
  }
});

/* ====== COUNTDOWN ====== */
function initCountdown() {
  const target = new Date('2026-12-25T10:00:00').getTime();
  const els = {
    d: document.getElementById('cdDays'),
    h: document.getElementById('cdHours'),
    m: document.getElementById('cdMinutes'),
    s: document.getElementById('cdSeconds')
  };
  if (!els.d) return;

  function tick() {
    const now = Date.now();
    const diff = target - now;
    if (diff <= 0) {
      Object.values(els).forEach(e => e && (e.textContent = '0'));
      return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    if (els.d) els.d.textContent = d;
    if (els.h) els.h.textContent = String(h).padStart(2, '0');
    if (els.m) els.m.textContent = String(m).padStart(2, '0');
    if (els.s) els.s.textContent = String(s).padStart(2, '0');
  }
  tick();
  setInterval(tick, 1000);
}

/* ====== UTILS ====== */
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

/* ====== INIT ====== */
document.addEventListener('DOMContentLoaded', async () => {
  await loadContent();
  observeReveals();
  initCountdown();
});