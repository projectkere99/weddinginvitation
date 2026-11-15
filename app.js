// ═══════════════════════════════════════════════════════════
// APP.JS - Shared config, utilities, and guest view logic
// ═══════════════════════════════════════════════════════════

// ─── CONFIG ──────────────────────────────────────────
const API_URL = 'AKfycbx4zdJCrbkvV9C4W84oNGmr8BRQLT3MbgmUhwNhB-iLeyUwQWnfmNLpxIhq60-yJpvI';

const DEFAULT_SETTINGS = {
  weddingDate: '2027-01-01T08:00:00',
  hashtag: '#SuyanoMonicaWedding',
  quote: 'Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu dapat ketenangan hati dan menjadikan kasih sayang di antara kamu.',
  quoteSource: 'QS. Ar-Rum: 21',
  musicUrl: '',
  driveFolderId: '',
  groomNickname: 'Suyano',
  groomFullName: 'Suyano.',
  groomParents: 'Putra dari Bapak [Nama] & Ibu [Nama]',
  groomInstagram: 'suyano',
  groomPhoto: '',
  brideNickname: 'Monica',
  brideFullName: 'Monica.',
  brideParents: 'Putri dari Bapak [Nama] & Ibu [Nama]',
  brideInstagram: 'monica',
  bridePhoto: ''
};

const DEFAULT_EVENTS = [
  { id: 1, title: 'Akad Nikah', date: '2025-12-12T08:00:00', location: 'Gedung Serbaguna', address: 'Jakarta', maps: '' },
  { id: 2, title: 'Resepsi', date: '2025-12-12T11:00:00', location: 'Gedung Serbaguna', address: 'Jakarta', maps: '' }
];

const DEFAULT_GIFTS = [
  { id: 1, bank: 'BCA', number: '1234567890', name: 'Suyano' }
];

// ─── API LAYER ───────────────────────────────────────
async function apiGet() {
  if (!API_URL || API_URL.includes('PASTE_')) throw new Error('API URL belum dikonfigurasi');
  const res = await fetch(API_URL + '?action=get_all', { method: 'GET' });
  const json = await res.json();
  if (!json.success) throw new Error(json.error || 'API error');
  return json.data;
}

async function apiPost(payload) {
  if (!API_URL || API_URL.includes('PASTE_')) throw new Error('API URL belum dikonfigurasi');
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

// ─── SECURITY ────────────────────────────────────────
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── FORMATTERS ──────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  const days = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return '';
  return `${String(d.getHours()).padStart(2,'0')}.${String(d.getMinutes()).padStart(2,'0')} WIB`;
}

function formatDateTime(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return '';
  return `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function generateId() {
  return Date.now() + Math.floor(Math.random() * 10000);
}

// ─── IMAGE HELPER ────────────────────────────────────
function resizeImage(file, maxSize = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('File bukan gambar'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('File maksimal 8MB'));
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) { height = Math.round((height * maxSize) / width); width = maxSize; }
        else if (height > maxSize) { width = Math.round((width * maxSize) / height); height = maxSize; }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gambar rusak'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal baca file'));
    reader.readAsDataURL(file);
  });
}

// ─── TOAST ───────────────────────────────────────────
function showToast(msg, type = 'success') {
  let t = document.getElementById('__toast');
  if (!t) {
    t = document.createElement('div');
    t.id = '__toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.toggle('error', type === 'error');
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ─── GUEST VIEW LOGIC ────────────────────────────────
const Guest = {
  state: { settings: {...DEFAULT_SETTINGS}, events: [...DEFAULT_EVENTS], gallery: [], gifts: [...DEFAULT_GIFTS] },
  cdTimer: null,

  getGuestName() {
    const p = new URLSearchParams(location.search);
    const raw = p.get('to') || p.get('nama') || '';
    return raw.replace(/[<>]/g, '').slice(0, 80).trim();
  },

  initCursor() {
    if (window.matchMedia('(max-width:900px)').matches) return;
    const dot = document.getElementById('cursorDot');
    const ring = document.getElementById('cursorRing');
    if (!dot || !ring) return;
    let mx = 0, my = 0, rx = 0, ry = 0;
    window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
    (function anim() {
      rx += (mx - rx) * 0.15;
      ry += (my - ry) * 0.15;
      dot.style.left = mx + 'px'; dot.style.top = my + 'px';
      ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
      requestAnimationFrame(anim);
    })();
    document.querySelectorAll('a, button, input, select, textarea, .gallery-thumb, .gallery-arrow').forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('hover'));
      el.addEventListener('mouseleave', () => ring.classList.remove('hover'));
    });
  },

  initReveal() {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); obs.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('#guestView .reveal').forEach(el => obs.observe(el));
  },

  initNavDock() {
    const dock = document.getElementById('navDock');
    if (!dock) return;
    const links = dock.querySelectorAll('a');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.dataset.section === e.target.id));
      });
    }, { threshold: 0.4 });
    ['home','couple','events','gallery','rsvp','gift'].forEach(id => {
      const el = document.getElementById(id); if (el) observer.observe(el);
    });
  },

  renderSettings() {
    const s = this.state.settings;
    const wd = new Date(s.weddingDate);
    if (!isNaN(wd)) {
      document.getElementById('heroDay').textContent = String(wd.getDate()).padStart(2, '0');
      document.getElementById('heroMonth').textContent = String(wd.getMonth() + 1).padStart(2, '0');
      document.getElementById('heroYear').textContent = wd.getFullYear();
    }
    const gn = this.getGuestName();
    if (gn) document.getElementById('guestName').textContent = gn;

    document.getElementById('quoteText').textContent = s.quote || '';
    document.getElementById('quoteSource').textContent = s.quoteSource || '';
    document.getElementById('groomName').textContent = s.groomNickname || 'Suyano';
    document.getElementById('groomFull').textContent = s.groomFullName || '';
    document.getElementById('groomParents').textContent = s.groomParents || '';
    document.getElementById('brideName').textContent = s.brideNickname || 'Monica';
    document.getElementById('brideFull').textContent = s.brideFullName || '';
    document.getElementById('brideParents').textContent = s.brideParents || '';

    if (s.groomPhoto) this.setPhoto('groomPhoto', s.groomPhoto, s.groomNickname);
    if (s.bridePhoto) this.setPhoto('bridePhoto', s.bridePhoto, s.brideNickname);
    this.setIG('groomIG', 'groomIGText', s.groomInstagram);
    this.setIG('brideIG', 'brideIGText', s.brideInstagram);

    document.getElementById('closingNames').textContent = (s.groomNickname || 'Suyano') + ' & ' + (s.brideNickname || 'Monica');

    if (s.musicUrl) {
      document.getElementById('bgMusic').src = s.musicUrl;
      document.getElementById('musicBtn').classList.remove('hidden');
    }
  },

  setPhoto(id, url, alt) {
    const el = document.getElementById(id);
    el.innerHTML = '';
    const img = new Image(); img.src = url; img.alt = alt || '';
    el.appendChild(img);
  },

  setIG(linkId, textId, username) {
    const a = document.getElementById(linkId);
    const t = document.getElementById(textId);
    if (username && username.trim()) {
      const clean = username.replace('@', '').trim();
      a.href = 'https://instagram.com/' + encodeURIComponent(clean);
      a.style.display = '';
      t.textContent = '@' + clean;
    } else a.style.display = 'none';
  },

  renderEvents() {
    const grid = document.getElementById('eventsGrid');
    const evs = this.state.events || [];
    if (!evs.length) {
      grid.innerHTML = '<p style="color:var(--admin-muted);text-align:center;grid-column:1/-1;padding:2rem">Belum ada acara</p>';
      return;
    }
    grid.innerHTML = '';
    evs.forEach((e, i) => {
      const card = document.createElement('div');
      card.className = 'ev-card reveal';
      card.style.transitionDelay = (i * 0.1) + 's';
      card.innerHTML = `
        <span class="ev-tag">${escapeHtml((e.title || '').toUpperCase())}</span>
        <h3 class="ev-title">${escapeHtml(e.title)}</h3>
        <div class="ev-divider"></div>
        <p class="ev-date">${escapeHtml(formatDate(e.date))}</p>
        <p class="ev-time">${escapeHtml(formatTime(e.date))}</p>
        <p class="ev-loc-label">Location</p>
        <p class="ev-loc">${escapeHtml(e.location)}</p>
        <p class="ev-address">${escapeHtml(e.address || '')}</p>
        ${e.maps ? `<a class="ev-maps" href="${escapeHtml(e.maps)}" target="_blank" rel="noopener">View Map <svg viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>` : ''}
      `;
      grid.appendChild(card);
    });
    setTimeout(() => this.initReveal(), 100);
  },

  renderGifts() {
    const grid = document.getElementById('giftGrid');
    const g = this.state.gifts || [];
    if (!g.length) {
      grid.innerHTML = '<p style="color:var(--admin-muted);text-align:center;grid-column:1/-1;padding:2rem">Belum ada info hadiah</p>';
      return;
    }
    grid.innerHTML = '';
    g.forEach((item, i) => {
      const card = document.createElement('div');
      card.className = 'gift-card reveal';
      card.style.transitionDelay = (i * 0.1) + 's';
      card.innerHTML = `
        <p class="gift-bank">${escapeHtml(item.bank)}</p>
        <p class="gift-num">${escapeHtml(item.number)}</p>
        <p class="gift-owner">a.n. ${escapeHtml(item.name)}</p>
        <button class="gift-copy">
          <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy
        </button>
      `;
      card.querySelector('.gift-copy').addEventListener('click', () => {
        navigator.clipboard.writeText(item.number).then(() => showToast('Nomor rekening disalin')).catch(() => showToast('Gagal menyalin', 'error'));
      });
      grid.appendChild(card);
    });
    setTimeout(() => this.initReveal(), 100);
  },

  startCountdown(dateStr) {
    if (this.cdTimer) clearInterval(this.cdTimer);
    const target = new Date(dateStr).getTime();
    if (isNaN(target)) return;
    const set = (id, v) => document.getElementById(id).textContent = String(v).padStart(2, '0');
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) { ['cdD','cdH','cdM','cdS'].forEach(id => set(id, 0)); clearInterval(this.cdTimer); return; }
      set('cdD', Math.floor(diff / 86400000));
      set('cdH', Math.floor((diff % 86400000) / 3600000));
      set('cdM', Math.floor((diff % 3600000) / 60000));
      set('cdS', Math.floor((diff % 60000) / 1000));
    };
    tick();
    this.cdTimer = setInterval(tick, 1000);
  },

  renderGuestbook(entries) {
    const list = document.getElementById('guestbookList');
    const count = document.getElementById('guestbookCount');
    const total = (entries || []).length;
    count.textContent = total + ' wish' + (total === 1 ? '' : 'es');
    if (!total) {
      list.innerHTML = '<p style="color:var(--admin-muted);text-align:center;padding:2rem;font-size:.85rem;font-style:italic">Belum ada ucapan. Jadilah yang pertama.</p>';
      return;
    }
    const labels = { hadir: 'Hadir', tidak_hadir: 'Tidak Hadir', ragu: 'Ragu' };
    list.innerHTML = entries.map(g => `
      <div class="gb-item">
        <div class="gb-head">
          <span class="gb-name">${escapeHtml(g.name)}</span>
          <span class="gb-status ${escapeHtml(g.attendance)}">${escapeHtml(labels[g.attendance] || g.attendance)}</span>
        </div>
        <p class="gb-message">${escapeHtml(g.message)}</p>
        <p class="gb-time">${escapeHtml(formatDateTime(g.created))}</p>
      </div>
    `).join('');
  },

  async loadData() {
    try {
      const data = await apiGet();
      const merged = { ...DEFAULT_SETTINGS };
      for (const k in (data.settings || {})) {
        if (data.settings[k] !== '' && data.settings[k] !== undefined) merged[k] = data.settings[k];
      }
      this.state.settings = merged;
      this.state.events = (data.events && data.events.length) ? data.events : DEFAULT_EVENTS;
      this.state.gallery = data.gallery || [];
      this.state.gifts = (data.gifts && data.gifts.length) ? data.gifts : DEFAULT_GIFTS;

      // Auto-load from Drive folder if gallery empty
      if (merged.driveFolderId && !this.state.gallery.length) {
        try {
          const r = await apiPost({ action: 'get_folder_images', folderId: merged.driveFolderId });
          if (r.success && r.images && r.images.length) this.state.gallery = r.images;
        } catch(e) { console.warn('Drive load failed:', e); }
      }

      this.renderSettings();
      this.renderEvents();
      this.renderGifts();
      this.startCountdown(merged.weddingDate);
      Gallery.init(this.state.gallery);
      this.renderGuestbook(data.guestbook || []);
    } catch(err) {
      console.warn('API error, using defaults:', err);
      this.renderSettings();
      this.renderEvents();
      this.renderGifts();
      this.startCountdown(DEFAULT_SETTINGS.weddingDate);
      Gallery.init([]);
      this.renderGuestbook([]);
    }
  },

  async refreshGuestbook() {
    try {
      const data = await apiGet();
      this.renderGuestbook(data.guestbook || []);
      if (data.gallery && data.gallery.length) {
        this.state.gallery = data.gallery;
        Gallery.init(this.state.gallery);
      }
    } catch(e) { console.error(e); }
  },

  initForm() {
    document.getElementById('rsvpForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('rsvpName').value.trim();
      const attendance = document.getElementById('rsvpAttend').value;
      const message = document.getElementById('rsvpMsg').value.trim();
      if (!name || !attendance || !message) return showToast('Lengkapi semua kolom', 'error');
      if (name.length > 80 || message.length > 500) return showToast('Input terlalu panjang', 'error');
      const last = Number(sessionStorage.getItem('last_rsvp') || 0);
      if (Date.now() - last < 30000) return showToast('Tunggu 30 detik sebelum kirim lagi', 'error');

      const btn = document.getElementById('rsvpBtn');
      const origHTML = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Sending...';

      try {
        const res = await apiPost({ action: 'add_rsvp', name, attendance, message });
        if (res.success) {
          sessionStorage.setItem('last_rsvp', String(Date.now()));
          e.target.reset();
          showToast('Terima kasih atas ucapan & doanya');
          setTimeout(() => this.refreshGuestbook(), 800);
        } else throw new Error(res.error || 'Failed');
      } catch(err) {
        showToast('Gagal: ' + err.message, 'error');
      } finally {
        btn.disabled = false; btn.innerHTML = origHTML;
      }
    });
  },

  initButtons() {
    document.getElementById('openBtn').addEventListener('click', () => {
      window.scrollTo({ top: window.innerHeight, behavior: 'smooth' });
      setTimeout(() => document.getElementById('navDock').classList.add('show'), 400);
      const audio = document.getElementById('bgMusic');
      if (audio.src) {
        audio.volume = 0.6;
        audio.play().then(() => document.getElementById('musicBtn').classList.add('playing')).catch(()=>{});
      }
    });

    document.getElementById('musicBtn').addEventListener('click', () => {
      const a = document.getElementById('bgMusic');
      const b = document.getElementById('musicBtn');
      if (a.paused) a.play().then(() => b.classList.add('playing')).catch(()=>{});
      else { a.pause(); b.classList.remove('playing'); }
    });

    window.addEventListener('scroll', () => {
      if (window.scrollY > window.innerHeight * 0.5) document.getElementById('navDock').classList.add('show');
    }, { passive: true });
  },

  async init() {
    this.initCursor();
    this.initButtons();
    this.initForm();
    await this.loadData();
    this.initReveal();
    this.initNavDock();
    setTimeout(() => {
      const pre = document.getElementById('preloader');
      if (pre) { pre.classList.add('fade'); setTimeout(() => pre.remove(), 900); }
    }, 1000);
  }
};

// ─── GALLERY SLIDER (global) ─────────────────────────
const Gallery = {
  items: [], index: 0, autoInterval: 6000, autoTimer: null, isPaused: false,

  init(items) {
    this.items = items || [];
    this.index = 0;
    this.render();
    this.bind();
    if (this.items.length > 1) this.startAuto();
  },

  render() {
    const slidesEl = document.getElementById('gallerySlides');
    const thumbsEl = document.getElementById('galleryThumbs');
    if (!this.items.length) {
      slidesEl.innerHTML = `<div class="gallery-empty"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg><p>Belum ada foto. Upload dari admin panel.</p></div>`;
      document.getElementById('galleryCurrent').textContent = '00';
      document.getElementById('galleryTotal').textContent = '00';
      thumbsEl.innerHTML = '';
      return;
    }
    slidesEl.innerHTML = this.items.map((it, i) => `
      <div class="gallery-slide ${i === 0 ? 'active' : ''}" data-index="${i}">
        <img src="${escapeHtml(it.url || it.image || '')}" alt="${escapeHtml(it.caption || '')}" loading="${i === 0 ? 'eager' : 'lazy'}">
      </div>
    `).join('');
    thumbsEl.innerHTML = this.items.map((it, i) => `
      <div class="gallery-thumb ${i === 0 ? 'active' : ''}" data-index="${i}">
        <img src="${escapeHtml(it.thumb || it.url || it.image || '')}" alt="" loading="lazy">
      </div>
    `).join('');
    document.getElementById('galleryTotal').textContent = String(this.items.length).padStart(2, '0');
    this.updateInfo();
  },

  updateInfo() {
    const it = this.items[this.index];
    if (!it) return;
    document.getElementById('galleryCurrent').textContent = String(this.index + 1).padStart(2, '0');
    document.getElementById('galleryNum').textContent = String(this.index + 1).padStart(2, '0') + ' / ' + String(this.items.length).padStart(2, '0');
    document.getElementById('galleryTitle').textContent = it.caption || 'Our Moment';
    document.getElementById('gallerySub').textContent = 'Chapter ' + String(this.index + 1).padStart(2, '0');
  },

  goTo(i) {
    if (!this.items.length) return;
    this.index = ((i % this.items.length) + this.items.length) % this.items.length;
    document.querySelectorAll('.gallery-slide').forEach((el, idx) => {
      el.classList.toggle('active', idx === this.index);
      if (idx === this.index) {
        const img = el.querySelector('img');
        if (img) { img.style.animation = 'none'; void img.offsetHeight; img.style.animation = ''; }
      }
    });
    document.querySelectorAll('.gallery-thumb').forEach((el, idx) => {
      el.classList.toggle('active', idx === this.index);
      if (idx === this.index) el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    });
    this.updateInfo();
    this.resetAuto();
  },

  next() { this.goTo(this.index + 1); },
  prev() { this.goTo(this.index - 1); },

  startAuto() {
    this.stopAuto();
    this.autoTimer = setInterval(() => { if (!this.isPaused) this.next(); }, this.autoInterval);
  },
  stopAuto() { if (this.autoTimer) { clearInterval(this.autoTimer); this.autoTimer = null; } },
  resetAuto() { this.stopAuto(); if (this.items.length > 1) this.startAuto(); },

  bind() {
    document.getElementById('galleryPrev').addEventListener('click', () => this.prev());
    document.getElementById('galleryNext').addEventListener('click', () => this.next());
    document.getElementById('galleryThumbs').addEventListener('click', (e) => {
      const t = e.target.closest('.gallery-thumb'); if (t) this.goTo(Number(t.dataset.index));
    });
    const stage = document.getElementById('galleryStage');
    stage.addEventListener('mouseenter', () => { this.isPaused = true; });
    stage.addEventListener('mouseleave', () => { this.isPaused = false; });

    document.addEventListener('keydown', (e) => {
      const rect = stage.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        if (e.key === 'ArrowLeft') this.prev();
        else if (e.key === 'ArrowRight') this.next();
      }
    });

    let sx = 0, sy = 0;
    stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? this.next() : this.prev();
    }, { passive: true });

    document.getElementById('galleryFS').addEventListener('click', () => {
      const it = this.items[this.index]; if (it) openLightbox(it.url || it.image);
    });
    document.getElementById('gallerySlides').addEventListener('click', (e) => {
      const s = e.target.closest('.gallery-slide');
      if (s && s.classList.contains('active')) { const it = this.items[this.index]; if (it) openLightbox(it.url || it.image); }
    });
    document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
    document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });
  }
};

function openLightbox(src) {
  if (!src) return;
  document.getElementById('lightboxImg').src = src;
  document.getElementById('lightbox').classList.add('show');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('show');
  document.body.style.overflow = '';
}

// ─── INIT GUEST VIEW ─────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const isAdmin = new URLSearchParams(location.search).get('admin') === '1';
  if (isAdmin) {
    document.getElementById('guestView').classList.add('hidden');
    document.getElementById('adminView').classList.remove('hidden');
    return;
  }
  await Guest.init();
});