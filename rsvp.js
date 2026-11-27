/* ============================================================
   RSVP & Guest Book — Firebase Firestore
   Undangan Suyano & Monica
   ============================================================ */
(function () {
  'use strict';

  /* ⬇⬇⬇ GANTI dengan config Firebase Anda (Langkah 1) ⬇⬇⬇ */
  const FIREBASE_CONFIG = {
    apiKey:            "AIzaSyAjXiGIVlCMzPOKO6cXybdmoA6ysc9OgmU",
    authDomain:        "wedding-invitation-b0f53.firebaseapp.com",
    projectId:         "wedding-invitation-b0f53",
    storageBucket:     "wedding-invitation-b0f53.firebasestorage.app",
    messagingSenderId: "346808234886",
    appId:             "1:346808234886:web:5bf90a1db36eeca235b207"
  };
  /* ⬆⬆⬆ GANTI dengan config Firebase Anda (Langkah 1) ⬆⬆⬆ */

  // ---------- Helpers ----------
  const escapeHTML = (str) => String(str == null ? '' : str)
    .replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  const formatDate = (ts) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const $alert   = document.getElementById('rsvpAlert');
  const $form    = document.getElementById('rsvpForm');
  const $btn     = document.getElementById('rsvpBtn');
  const $list    = document.getElementById('guestbookList');
  const $count   = document.getElementById('guestbookCount');

  function showAlert(type, msg) {
    if (!$alert) return;
    $alert.className = 'rsvp-alert' + (type ? ' ' + type : '');
    $alert.textContent = msg || '';
  }

  // ---------- Guard: config belum diisi ----------
  const isConfigured =
    FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.includes('GANTI') &&
    FIREBASE_CONFIG.projectId && !FIREBASE_CONFIG.projectId.includes('GANTI');

  if (!isConfigured) {
    console.warn('[RSVP] Firebase belum dikonfigurasi. Isi FIREBASE_CONFIG di rsvp.js.');
    if ($list) $list.innerHTML =
      '<p style="text-align:center;padding:2rem;font-size:.85rem;opacity:.7">' +
      '⚠️ Firebase belum dikonfigurasi.<br><small>Isi FIREBASE_CONFIG di <code>rsvp.js</code></small></p>';
    if ($form) $form.addEventListener('submit', (e) => {
      e.preventDefault();
      showAlert('error', 'Firebase belum dikonfigurasi oleh admin.');
    });
    return;
  }

  // ---------- Init Firebase ----------
  try {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
  } catch (err) {
    console.error('[RSVP] Firebase init error:', err);
    showAlert('error', 'Gagal menghubungi server.');
    if ($list) $list.innerHTML =
      '<p style="text-align:center;color:#a1231b;padding:2rem;font-size:.85rem">Gagal inisialisasi Firebase.</p>';
    return;
  }

  const db        = firebase.firestore();
  const wishesRef = db.collection('wishes');

  // Expose untuk admin-rsvp.js
  window.__rsvpFirestore = { db, wishesRef, firebase };

  /* ============================================================
     1. SUBMIT FORM
     ============================================================ */
  if ($form && $btn) {
    $form.addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('', '');

      const nameInput   = document.getElementById('rsvpName');
      const attendInput = document.getElementById('rsvpAttend');
      const msgInput    = document.getElementById('rsvpMsg');

      const name       = (nameInput.value || '').trim();
      const attendance = attendInput.value || '';
      const message    = (msgInput.value || '').trim();

      // Validasi
      if (!name)                           { showAlert('error', 'Nama harus diisi.');              nameInput.focus(); return; }
      if (name.length > 80)                { showAlert('error', 'Nama maksimal 80 karakter.');     return; }
      if (!attendance)                     { showAlert('error', 'Pilih konfirmasi kehadiran.');     attendInput.focus(); return; }
      if (!message)                        { showAlert('error', 'Ucapan tidak boleh kosong.');      msgInput.focus(); return; }
      if (message.length > 500)            { showAlert('error', 'Ucapan maksimal 500 karakter.');   return; }

      // Loading state
      const originalHTML = $btn.innerHTML;
      const labelSpan = $btn.querySelector('span');
      $btn.disabled = true;
      if (labelSpan) labelSpan.textContent = 'Mengirim...';

      try {
        await wishesRef.add({
          name,
          attendance,
          message,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          createdAtClient: Date.now(),
          userAgent: navigator.userAgent.slice(0, 200)
        });

        $form.reset();
        showAlert('success', 'Terima kasih! Ucapan Anda telah terkirim 💕');
        if (labelSpan) labelSpan.textContent = 'Terkirim ✓';

        setTimeout(() => {
          $btn.disabled = false;
          $btn.innerHTML = originalHTML;
        }, 2500);
      } catch (err) {
        console.error('[RSVP] Submit error:', err);
        let userMsg = 'Gagal mengirim. Periksa koneksi internet Anda lalu coba lagi.';
        if (err.code === 'permission-denied') userMsg = 'Ditolak server. Cek Firestore rules.';
        if (err.code === 'unavailable')       userMsg = 'Server tidak terjangkau. Coba lagi.';
        showAlert('error', userMsg);
        $btn.disabled = false;
        $btn.innerHTML = originalHTML;
      }
    });
  }

  /* ============================================================
     2. LOAD GUESTBOOK (real-time)
     ============================================================ */
  if ($list) {
    $list.innerHTML =
      '<p style="text-align:center;padding:2rem;font-size:.85rem;opacity:.6">Memuat ucapan...</p>';

    let initialized = false;

    const handleSnapshot = (snapshot) => {
      initialized = true;
      $list.innerHTML = '';

      if ($count) $count.textContent = snapshot.size + ' wishes';

      if (snapshot.empty) {
        $list.innerHTML =
          '<p style="text-align:center;padding:2rem;font-size:.85rem;opacity:.6">' +
          'Belum ada ucapan. Jadilah yang pertama! ✨</p>';
        return;
      }

      // Kumpulkan & urutkan client-side (lebih tahan banting terhadap missing timestamp)
      const docs = [];
      snapshot.forEach((doc) => docs.push({ id: doc.id, data: doc.data() }));
      docs.sort((a, b) => {
        const ta = a.data.timestamp && a.data.timestamp.toMillis
          ? a.data.timestamp.toMillis()
          : (a.data.createdAtClient || 0);
        const tb = b.data.timestamp && b.data.timestamp.toMillis
          ? b.data.timestamp.toMillis()
          : (b.data.createdAtClient || 0);
        return tb - ta;
      });

      const frag = document.createDocumentFragment();
      docs.forEach(({ data: w }) => {
        let badge = '';
        if (w.attendance === 'hadir')            badge = '✅ Hadir';
        else if (w.attendance === 'tidak_hadir') badge = '❌ Tidak Hadir';
        else if (w.attendance === 'ragu')        badge = '❔ Masih Ragu';

        const dateStr = formatDate(w.timestamp);

        const el = document.createElement('div');
        el.className = 'guestbook-item';
        el.innerHTML =
          '<div class="guestbook-item-head">' +
            '<strong>' + escapeHTML(w.name) + '</strong>' +
            '<span class="guestbook-badge">' + badge + '</span>' +
          '</div>' +
          '<p>' + escapeHTML(w.message) + '</p>' +
          (dateStr ? '<small class="guestbook-date">' + dateStr + '</small>' : '');

        frag.appendChild(el);
      });
      $list.appendChild(frag);
    };

    const handleError = (err) => {
      console.error('[RSVP] Guestbook read error:', err);
      let msg = 'Gagal memuat ucapan.';
      if (err.code === 'permission-denied')    msg += ' Periksa Firestore rules.';
      if (err.code === 'failed-precondition')  msg += ' Index Firestore belum dibuat — buka Firebase Console → Firestore → Indexes.';
      if (err.code === 'unavailable')          msg += ' Server tidak terjangkau.';
      $list.innerHTML =
        '<p style="text-align:center;color:#a1231b;padding:2rem;font-size:.85rem">' + msg + '</p>';
    };

    // Coba dengan orderBy; fallback ke tanpa orderBy jika error index
    try {
      wishesRef
        .orderBy('timestamp', 'desc')
        .limit(100)
        .onSnapshot((snap) => handleSnapshot(snap), (err) => {
          // Fallback untuk error index/orderBy
          if (err.code === 'failed-precondition' || err.code === 'invalid-argument') {
            console.warn('[RSVP] orderBy failed, fallback:', err.message);
            wishesRef.limit(100).onSnapshot(handleSnapshot, handleError);
          } else {
            handleError(err);
          }
        });
    } catch (err) {
      console.warn('[RSVP] orderBy threw, fallback:', err);
      wishesRef.limit(100).onSnapshot(handleSnapshot, handleError);
    }
  }
})();
