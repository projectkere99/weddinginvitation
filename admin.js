// ═══════════════════════════════════════════════════════════
// ADMIN.JS - Panel admin logic (hanya jalan di ?admin=1)
// Bergantung pada fungsi global dari app.js
// ═══════════════════════════════════════════════════════════

const Admin = {
  SESSION_KEY: 'wedding_admin_session',
  PWD_KEY: 'wedding_admin_pwd',
  SESSION_TIMEOUT: 30 * 60 * 1000,

  state: {
    settings: { ...DEFAULT_SETTINGS },
    events: [...DEFAULT_EVENTS],
    gallery: [],
    gifts: [...DEFAULT_GIFTS],
    guestbook: []
  },

  getPwd() { return sessionStorage.getItem(this.PWD_KEY) || ''; },

  isLoggedIn() {
    const t = sessionStorage.getItem(this.SESSION_KEY);
    if (!t) return false;
    if (Date.now() - Number(t) > this.SESSION_TIMEOUT) { sessionStorage.clear(); return false; }
    sessionStorage.setItem(this.SESSION_KEY, String(Date.now()));
    return true;
  },

  async verifyPwd(pwd) {
    try { return (await apiPost({ action: 'login', password: pwd })).success === true; }
    catch(e) { return false; }
  },

  async loadAll() {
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
      this.state.guestbook = data.guestbook || [];
      return true;
    } catch(err) { console.error('Load error:', err); return false; }
  },

  async saveSettings() {
    try { return (await apiPost({ action: 'save_settings', password: this.getPwd(), settings: this.state.settings })).success; }
    catch(e) { return false; }
  },
  async saveEvents() {
    try { return (await apiPost({ action: 'save_events', password: this.getPwd(), events: this.state.events })).success; }
    catch(e) { return false; }
  },
  async saveGallery() {
    try { return (await apiPost({ action: 'save_gallery', password: this.getPwd(), gallery: this.state.gallery })).success; }
    catch(e) { return false; }
  },
  async saveGifts() {
    try { return (await apiPost({ action: 'save_gifts', password: this.getPwd(), gifts: this.state.gifts })).success; }
    catch(e) { return false; }
  },

  async uploadImage(file) {
    const dataUrl = await resizeImage(file, 900);
    const res = await apiPost({
      action: 'upload_image', password: this.getPwd(),
      base64: dataUrl, filename: 'photo_' + Date.now() + '.jpg', mimeType: 'image/jpeg'
    });
    if (!res.success) throw new Error(res.error || 'Upload gagal');
    return res.url;
  },

  // ─── LOGIN ────────────────────────────────────
  bindLogin() {
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pwd = document.getElementById('loginPwd').value;
      const btn = document.getElementById('loginBtn');
      const err = document.getElementById('loginError');
      err.textContent = '';
      btn.disabled = true; btn.textContent = 'Memproses...';

      if (!API_URL || API_URL.includes('PASTE_')) {
        err.textContent = '⚠️ API URL belum dikonfigurasi di app.js';
        btn.disabled = false; btn.textContent = 'Login'; return;
      }

      const ok = await this.verifyPwd(pwd);
      if (ok) {
        sessionStorage.setItem(this.SESSION_KEY, String(Date.now()));
        sessionStorage.setItem(this.PWD_KEY, pwd);
        document.getElementById('loginView').classList.add('hidden');
        document.getElementById('adminApp').classList.remove('hidden');
        const loaded = await this.loadAll();
        if (!loaded) showToast('Gagal memuat data dari server', 'error');
        this.renderTab('dashboard');
      } else {
        err.textContent = 'Password salah atau server error';
        document.getElementById('loginPwd').value = '';
      }
      btn.disabled = false; btn.textContent = 'Login';
    });
  },

  bindLogout() {
    document.getElementById('logoutBtn').addEventListener('click', () => {
      if (confirm('Logout dari admin?')) { sessionStorage.clear(); location.href = location.pathname; }
    });
  },

  bindNav() {
    document.querySelectorAll('#adminApp .sidebar nav a').forEach(a => {
      a.addEventListener('click', () => {
        document.querySelectorAll('#adminApp .sidebar nav a').forEach(x => x.classList.remove('active'));
        a.classList.add('active');
        const titles = { dashboard: 'Dashboard', settings: 'Pengaturan Umum', couple: 'Mempelai', events: 'Acara', gallery: 'Galeri', gifts: 'Hadiah', guestbook: 'Ucapan Tamu', account: 'Akun' };
        document.getElementById('pageTitle').textContent = titles[a.dataset.tab] || a.dataset.tab;
        this.renderTab(a.dataset.tab);
      });
    });
  },

  renderTab(tab) {
    const area = document.getElementById('contentArea');
    const fn = this['render' + tab.charAt(0).toUpperCase() + tab.slice(1)];
    if (typeof fn === 'function') fn.call(this, area);
  },

  // ─── DASHBOARD ────────────────────────────────
  async renderDashboard(area) {
    await this.loadAll();
    const gb = this.state.guestbook || [];
    const count = (att) => gb.filter(g => g.attendance === att).length;
    area.innerHTML = `
      <div class="stats">
        <div class="stat"><h4>Total Ucapan</h4><div class="num">${gb.length}</div></div>
        <div class="stat"><h4>Hadir</h4><div class="num">${count('hadir')}</div></div>
        <div class="stat"><h4>Tidak Hadir</h4><div class="num">${count('tidak_hadir')}</div></div>
        <div class="stat"><h4>Ragu</h4><div class="num">${count('ragu')}</div></div>
      </div>
      <div class="card">
        <h3>👋 Selamat Datang di Admin Panel</h3>
        <p style="color:var(--admin-muted);line-height:1.8">Data tersimpan di <strong>Google Sheets</strong>. Semua perubahan langsung tampil di halaman undangan.</p>
        <div class="info-box" style="margin-top:1rem">💡 <strong>Link Personal Tamu:</strong> <code>index.html?to=Nama+Tamu</code></div>
        <div class="success-box">✅ Sistem aktif: Undangan → Google Sheets → Google Drive (foto)</div>
      </div>`;
  },

  // ─── SETTINGS ─────────────────────────────────
  renderSettings(area) {
    const s = this.state.settings;
    area.innerHTML = `
      <div class="card">
        <h3>⚙️ Pengaturan Umum</h3>
        <form id="setForm">
          <div class="form-grid">
            <div class="form-group"><label>Tanggal Pernikahan</label><input type="datetime-local" name="weddingDate" value="${escapeHtml(s.weddingDate)}"></div>
            <div class="form-group"><label>Hashtag</label><input name="hashtag" value="${escapeHtml(s.hashtag)}" maxlength="50"></div>
          </div>
          <div class="form-group"><label>Kutipan / Ayat</label><textarea name="quote" maxlength="500">${escapeHtml(s.quote)}</textarea></div>
          <div class="form-group"><label>Sumber Kutipan</label><input name="quoteSource" value="${escapeHtml(s.quoteSource)}" maxlength="100"></div>
          <div class="form-group"><label>URL Musik Latar (opsional)</label><input name="musicUrl" value="${escapeHtml(s.musicUrl)}" placeholder="https://.../lagu.mp3"></div>
          <button type="submit" class="btn btn-primary">💾 Simpan Pengaturan</button>
        </form>
      </div>`;
    document.getElementById('setForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      fd.forEach((v, k) => this.state.settings[k] = v);
      const ok = await this.saveSettings();
      showToast(ok ? 'Pengaturan tersimpan!' : 'Gagal menyimpan', ok ? 'success' : 'error');
    });
  },

  // ─── COUPLE ───────────────────────────────────
  renderCouple(area) {
    const s = this.state.settings;
    area.innerHTML = `
      <div class="card">
        <h3>🤵 Mempelai Pria</h3>
        <div class="form-grid">
          <div class="form-group"><label>Nama Panggilan</label><input id="gNick" value="${escapeHtml(s.groomNickname)}" maxlength="40"></div>
          <div class="form-group"><label>Nama Lengkap</label><input id="gFull" value="${escapeHtml(s.groomFullName)}" maxlength="80"></div>
          <div class="form-group"><label>Instagram (tanpa @)</label><input id="gIG" value="${escapeHtml(s.groomInstagram)}" maxlength="50"></div>
        </div>
        <div class="form-group"><label>Orang Tua</label><input id="gParents" value="${escapeHtml(s.groomParents)}" maxlength="150"></div>
        <div class="photo-slot">
          <label class="upload-btn">📷 Upload Foto<input type="file" accept="image/*" id="gFile"></label>
          <div id="gPreview">${s.groomPhoto ? `<img class="photo-preview" src="${escapeHtml(s.groomPhoto)}">` : '<p style="color:#999;font-size:.85rem">Belum ada foto</p>'}</div>
        </div>
      </div>
      <div class="card">
        <h3>👰 Mempelai Wanita</h3>
        <div class="form-grid">
          <div class="form-group"><label>Nama Panggilan</label><input id="bNick" value="${escapeHtml(s.brideNickname)}" maxlength="40"></div>
          <div class="form-group"><label>Nama Lengkap</label><input id="bFull" value="${escapeHtml(s.brideFullName)}" maxlength="80"></div>
          <div class="form-group"><label>Instagram (tanpa @)</label><input id="bIG" value="${escapeHtml(s.brideInstagram)}" maxlength="50"></div>
        </div>
        <div class="form-group"><label>Orang Tua</label><input id="bParents" value="${escapeHtml(s.brideParents)}" maxlength="150"></div>
        <div class="photo-slot">
          <label class="upload-btn">📷 Upload Foto<input type="file" accept="image/*" id="bFile"></label>
          <div id="bPreview">${s.bridePhoto ? `<img class="photo-preview" src="${escapeHtml(s.bridePhoto)}">` : '<p style="color:#999;font-size:.85rem">Belum ada foto</p>'}</div>
        </div>
      </div>
      <button class="btn btn-primary" id="saveCouple" style="padding:.9rem 2rem;font-size:.95rem">💾 Simpan Data Mempelai</button>
    `;

    const bindUpload = (inputId, field, previewId) => {
      document.getElementById(inputId).addEventListener('change', async (e) => {
        const file = e.target.files[0]; if (!file) return;
        showToast('Mengupload foto...');
        try {
          const url = await this.uploadImage(file);
          this.state.settings[field] = url;
          document.getElementById(previewId).innerHTML = `<img class="photo-preview" src="${escapeHtml(url)}">`;
          showToast('Foto terupload! Klik Simpan untuk menyimpan');
        } catch(err) { showToast('Gagal upload: ' + err.message, 'error'); }
      });
    };
    bindUpload('gFile', 'groomPhoto', 'gPreview');
    bindUpload('bFile', 'bridePhoto', 'bPreview');

    document.getElementById('saveCouple').addEventListener('click', async () => {
      this.state.settings.groomNickname = document.getElementById('gNick').value.trim();
      this.state.settings.groomFullName = document.getElementById('gFull').value.trim();
      this.state.settings.groomInstagram = document.getElementById('gIG').value.trim();
      this.state.settings.groomParents = document.getElementById('gParents').value.trim();
      this.state.settings.brideNickname = document.getElementById('bNick').value.trim();
      this.state.settings.brideFullName = document.getElementById('bFull').value.trim();
      this.state.settings.brideInstagram = document.getElementById('bIG').value.trim();
      this.state.settings.brideParents = document.getElementById('bParents').value.trim();
      const ok = await this.saveSettings();
      showToast(ok ? 'Data mempelai tersimpan!' : 'Gagal menyimpan', ok ? 'success' : 'error');
    });
  },

  // ─── EVENTS ───────────────────────────────────
  renderEvents(area) {
    area.innerHTML = `
      <div class="card">
        <h3>📅 Daftar Acara</h3>
        <div class="table-wrap"><table class="table"><thead><tr><th>Judul</th><th>Tanggal</th><th>Lokasi</th><th>Aksi</th></tr></thead><tbody id="evBody"></tbody></table></div>
      </div>
      <div class="card">
        <h3>➕ Tambah Acara</h3>
        <form id="addEvForm">
          <div class="form-grid">
            <div class="form-group"><label>Judul</label><input name="title" required maxlength="80"></div>
            <div class="form-group"><label>Tanggal & Waktu</label><input type="datetime-local" name="date" required></div>
            <div class="form-group"><label>Nama Lokasi</label><input name="location" required maxlength="100"></div>
            <div class="form-group"><label>URL Google Maps</label><input name="maps" placeholder="https://..."></div>
          </div>
          <div class="form-group"><label>Alamat Lengkap</label><textarea name="address" maxlength="200"></textarea></div>
          <button type="submit" class="btn btn-primary">Tambah Acara</button>
        </form>
      </div>`;
    this.renderEvRows();
    document.getElementById('addEvForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const ev = { id: generateId() };
      fd.forEach((v, k) => ev[k] = v.trim());
      this.state.events.push(ev);
      const ok = await this.saveEvents();
      if (ok) { showToast('Acara ditambahkan'); e.target.reset(); this.renderEvRows(); }
      else showToast('Gagal menyimpan', 'error');
    });
  },

  renderEvRows() {
    const tb = document.getElementById('evBody'); if (!tb) return;
    if (!this.state.events.length) { tb.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#999;padding:1.5rem">Belum ada acara</td></tr>'; return; }
    tb.innerHTML = this.state.events.map(e => `
      <tr>
        <td>${escapeHtml(e.title)}</td>
        <td>${escapeHtml(formatDate(e.date))}<br><small>${escapeHtml(formatTime(e.date))}</small></td>
        <td>${escapeHtml(e.location)}</td>
        <td><button class="btn btn-danger btn-sm" data-del="${e.id}">Hapus</button></td>
      </tr>`).join('');
    tb.querySelectorAll('[data-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus acara ini?')) return;
        this.state.events = this.state.events.filter(e => e.id !== Number(btn.dataset.del));
        const ok = await this.saveEvents();
        if (ok) { showToast('Acara dihapus'); this.renderEvRows(); }
        else showToast('Gagal', 'error');
      });
    });
  },

  // ─── GALLERY ──────────────────────────────────
  renderGallery(area) {
    const folderId = this.state.settings.driveFolderId || '';
    area.innerHTML = `
      <div class="card">
        <h3>📁 Google Drive Folder (Rekomendasi)</h3>
        <div class="info-box">
          <strong>Cara pakai:</strong><br>
          1. Buat folder di Google Drive<br>
          2. Upload semua foto ke folder itu<br>
          3. Klik kanan folder → <em>Share</em> → <em>Anyone with the link</em><br>
          4. Copy ID folder dari URL: <code>drive.google.com/drive/folders/<strong>FOLDER_ID</strong></code><br>
          5. Paste di bawah → klik <strong>Load dari Drive</strong>
        </div>
        <div class="form-group"><label>Folder ID Google Drive</label><input id="driveFolderId" value="${escapeHtml(folderId)}" placeholder="1AbC...xyz"></div>
        <button class="btn btn-primary" id="loadDriveBtn">🔄 Load dari Drive</button>
        <button class="btn btn-secondary" id="saveFolderBtn">💾 Simpan Folder ID</button>
      </div>
      <div class="card">
        <h3>📤 Upload Manual (opsional)</h3>
        <p style="color:var(--admin-muted);font-size:.85rem;margin-bottom:1rem">Upload langsung ke Google Drive (folder WeddingPhotos).</p>
        <label class="upload-btn" style="padding:.8rem 1.5rem">📷 Pilih Foto<input type="file" accept="image/*" id="galUp" multiple></label>
      </div>
      <div class="card">
        <h3>🖼️ Galeri Saat Ini (${this.state.gallery.length} foto)</h3>
        <div id="galList" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:1rem"></div>
      </div>`;
    this.renderGalList();

    document.getElementById('saveFolderBtn').addEventListener('click', async () => {
      this.state.settings.driveFolderId = document.getElementById('driveFolderId').value.trim();
      const ok = await this.saveSettings();
      showToast(ok ? 'Folder ID tersimpan' : 'Gagal', ok ? 'success' : 'error');
    });

    document.getElementById('loadDriveBtn').addEventListener('click', async () => {
      const id = document.getElementById('driveFolderId').value.trim();
      if (!id) return showToast('Isi Folder ID dulu', 'error');
      showToast('Memuat foto dari Drive...');
      try {
        const r = await apiPost({ action: 'get_folder_images', folderId: id });
        if (!r.success) throw new Error(r.error || 'Failed');
        if (!r.images || !r.images.length) return showToast('Folder kosong / tidak ada gambar', 'error');
        this.state.gallery = r.images.map(i => ({ id: i.id, url: i.url, thumb: i.thumb, caption: i.name }));
        await this.saveGallery();
        this.state.settings.driveFolderId = id;
        await this.saveSettings();
        showToast(`✅ ${r.images.length} foto dimuat`);
        this.renderTab('gallery');
      } catch(err) { showToast('Gagal: ' + err.message, 'error'); }
    });

    document.getElementById('galUp').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files); if (!files.length) return;
      showToast('Mengupload ' + files.length + ' foto...');
      let ok = 0;
      for (const f of files) {
        try {
          const url = await this.uploadImage(f);
          this.state.gallery.push({ id: generateId(), url, thumb: url, caption: '' });
          ok++;
        } catch(err) { console.error(err); }
      }
      const saved = await this.saveGallery();
      if (saved) { showToast(`✅ ${ok} foto ditambahkan`); this.renderGalList(); }
      else showToast('Foto terupload tapi gagal simpan', 'error');
      e.target.value = '';
    });
  },

  renderGalList() {
    const list = document.getElementById('galList'); if (!list) return;
    if (!this.state.gallery.length) {
      list.innerHTML = '<p style="color:#999;grid-column:1/-1;text-align:center;padding:2rem">Belum ada foto</p>';
      return;
    }
    list.innerHTML = this.state.gallery.map((g, i) => `
      <div style="background:#fafafa;border-radius:8px;overflow:hidden;border:1px solid #eee;position:relative">
        <div style="position:absolute;top:4px;left:4px;background:rgba(0,0,0,.6);color:#fff;padding:2px 6px;border-radius:4px;font-size:.65rem;z-index:2">#${i+1}</div>
        <img src="${escapeHtml(g.thumb || g.url)}" style="width:100%;height:120px;object-fit:cover" loading="lazy">
        <div style="padding:.5rem">
          <input value="${escapeHtml(g.caption || '')}" data-cap="${g.id}" placeholder="Caption..." style="width:100%;padding:.3rem .5rem;border:1px solid #ddd;border-radius:4px;font-size:.75rem;margin-bottom:.3rem">
          <button class="btn btn-danger btn-sm" data-delg="${g.id}" style="width:100%">Hapus</button>
        </div>
      </div>`).join('');

    list.querySelectorAll('[data-delg]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus foto ini?')) return;
        this.state.gallery = this.state.gallery.filter(g => g.id !== Number(btn.dataset.delg));
        const ok = await this.saveGallery();
        if (ok) { showToast('Foto dihapus'); this.renderGalList(); }
        else showToast('Gagal', 'error');
      });
    });
    list.querySelectorAll('[data-cap]').forEach(inp => {
      inp.addEventListener('blur', async () => {
        const g = this.state.gallery.find(x => x.id === Number(inp.dataset.cap));
        if (g) { g.caption = inp.value.trim(); await this.saveGallery(); }
      });
    });
  },

  // ─── GIFTS ────────────────────────────────────
  renderGifts(area) {
    area.innerHTML = `
      <div class="card">
        <h3>🎁 Daftar Rekening</h3>
        <div class="table-wrap"><table class="table"><thead><tr><th>Bank</th><th>Nomor</th><th>Atas Nama</th><th>Aksi</th></tr></thead><tbody id="giftBody"></tbody></table></div>
      </div>
      <div class="card">
        <h3>➕ Tambah Rekening</h3>
        <form id="addGiftForm">
          <div class="form-grid">
            <div class="form-group"><label>Bank</label><input name="bank" required maxlength="30"></div>
            <div class="form-group"><label>Nomor Rekening</label><input name="number" required maxlength="30"></div>
            <div class="form-group"><label>Atas Nama</label><input name="name" required maxlength="60"></div>
          </div>
          <button type="submit" class="btn btn-primary">Tambah</button>
        </form>
      </div>`;
    this.renderGiftRows();
    document.getElementById('addGiftForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const g = { id: generateId() };
      fd.forEach((v, k) => g[k] = v.trim());
      this.state.gifts.push(g);
      const ok = await this.saveGifts();
      if (ok) { showToast('Rekening ditambahkan'); e.target.reset(); this.renderGiftRows(); }
      else showToast('Gagal', 'error');
    });
  },

  renderGiftRows() {
    const tb = document.getElementById('giftBody'); if (!tb) return;
    if (!this.state.gifts.length) { tb.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#999;padding:1.5rem">Belum ada rekening</td></tr>'; return; }
    tb.innerHTML = this.state.gifts.map(g => `
      <tr>
        <td>${escapeHtml(g.bank)}</td>
        <td>${escapeHtml(g.number)}</td>
        <td>${escapeHtml(g.name)}</td>
        <td><button class="btn btn-danger btn-sm" data-delgf="${g.id}">Hapus</button></td>
      </tr>`).join('');
    tb.querySelectorAll('[data-delgf]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus rekening ini?')) return;
        this.state.gifts = this.state.gifts.filter(g => g.id !== Number(btn.dataset.delgf));
        const ok = await this.saveGifts();
        if (ok) { showToast('Dihapus'); this.renderGiftRows(); }
        else showToast('Gagal', 'error');
      });
    });
  },

  // ─── GUESTBOOK ────────────────────────────────
  async renderGuestbook(area) {
    await this.loadAll();
    const gb = this.state.guestbook || [];
    const labels = { hadir: 'Hadir', tidak_hadir: 'Tidak Hadir', ragu: 'Ragu' };
    area.innerHTML = `
      <div class="card">
        <h3>💬 Ucapan & Konfirmasi (${gb.length})</h3>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Nama</th><th>Status</th><th>Ucapan</th><th>Waktu</th><th>Aksi</th></tr></thead>
            <tbody>
              ${gb.length ? gb.map(g => `
                <tr>
                  <td><strong>${escapeHtml(g.name)}</strong></td>
                  <td><span class="badge badge-${escapeHtml(g.attendance)}">${escapeHtml(labels[g.attendance] || g.attendance)}</span></td>
                  <td>${escapeHtml(g.message)}</td>
                  <td><small>${escapeHtml(formatDateTime(g.created))}</small></td>
                  <td><button class="btn btn-danger btn-sm" data-delgbr="${g.row}">Hapus</button></td>
                </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;color:#999;padding:1.5rem">Belum ada ucapan</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
    area.querySelectorAll('[data-delgbr]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('Hapus ucapan ini?')) return;
        try {
          const res = await apiPost({ action: 'delete_guestbook', password: this.getPwd(), row: Number(btn.dataset.delgbr) });
          if (res.success) { showToast('Ucapan dihapus'); this.renderTab('guestbook'); }
          else showToast('Gagal', 'error');
        } catch(e) { showToast('Error: ' + e.message, 'error'); }
      });
    });
  },

  // ─── ACCOUNT ──────────────────────────────────
  renderAccount(area) {
    area.innerHTML = `
      <div class="card">
        <h3>🔑 Ganti Password Admin</h3>
        <div class="warn-box">Password minimal 6 karakter. Simpan di tempat aman!</div>
        <form id="pwdForm">
          <div class="form-group"><label>Password Lama</label><input type="password" id="oldPwd" required></div>
          <div class="form-group"><label>Password Baru (min. 6 karakter)</label><input type="password" id="newPwd" minlength="6" required></div>
          <button type="submit" class="btn btn-primary">Ganti Password</button>
        </form>
      </div>
      <div class="card">
        <h3>ℹ️ Info Sistem</h3>
        <p style="color:var(--admin-muted);font-size:.85rem;line-height:1.8">
          <strong>Backend:</strong> Google Apps Script<br>
          <strong>Database:</strong> Google Sheets<br>
          <strong>Storage Foto:</strong> Google Drive<br>
          <strong>Hosting:</strong> GitHub Pages<br><br>
          <strong>API URL:</strong> <code style="font-size:.75rem;word-break:break-all">${escapeHtml(API_URL)}</code>
        </p>
      </div>`;
    document.getElementById('pwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const oldPwd = document.getElementById('oldPwd').value;
      const newPwd = document.getElementById('newPwd').value;
      if (newPwd.length < 6) return showToast('Password minimal 6 karakter', 'error');
      try {
        const res = await apiPost({ action: 'change_password', oldPassword: oldPwd, newPassword: newPwd });
        if (res.success) { showToast('Password berhasil diganti!'); e.target.reset(); sessionStorage.setItem(this.PWD_KEY, newPwd); }
        else showToast(res.error || 'Gagal', 'error');
      } catch(err) { showToast('Error: ' + err.message, 'error'); }
    });
  },

  // ─── INIT ─────────────────────────────────────
  async init() {
    if (!API_URL || API_URL.includes('PASTE_')) {
      const err = document.getElementById('loginError');
      if (err) err.textContent = '⚠️ Konfigurasi API_URL di app.js belum diisi!';
    }
    this.bindLogin();
    this.bindLogout();
    this.bindNav();
    if (this.isLoggedIn() && this.getPwd()) {
      document.getElementById('loginView').classList.add('hidden');
      document.getElementById('adminApp').classList.remove('hidden');
      await this.loadAll();
      this.renderTab('dashboard');
    }
  }
};

// ─── INIT ADMIN ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const isAdmin = new URLSearchParams(location.search).get('admin') === '1';
  if (!isAdmin) return;
  Admin.init();
});