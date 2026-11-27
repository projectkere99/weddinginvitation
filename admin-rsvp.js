/* ============================================================
   Admin Panel — Daftar Ucapan (Firestore)
   Dipasang setelah rsvp.js. Read-only + link ke Firebase Console.
   ============================================================ */
(function () {
  'use strict';

  const escapeHTML = (str) => String(str == null ? '' : str)
    .replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  const formatDateTime = (ts) => {
    if (!ts) return '-';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  let activeListener = null;

  function render() {
    const contentArea = document.getElementById('contentArea');
    const pageTitle   = document.getElementById('pageTitle');
    if (!contentArea) return;

    if (pageTitle) pageTitle.textContent = 'Ucapan Tamu';

    contentArea.innerHTML = '<div class="rsvp-admin-view"><p style="padding:1rem">Memuat ucapan dari Firestore...</p></div>';

    const hook = window.__rsvpFirestore;
    if (!hook) {
      contentArea.innerHTML =
        '<div class="rsvp-admin-view" style="padding:1rem;color:#a1231b">' +
        '<p>⚠️ Modul RSVP belum dimuat. Pastikan <code>rsvp.js</code> ada dan sudah dikonfigurasi.</p></div>';
      return;
    }

    const { wishesRef, firebase } = hook;
    const projectId = firebase.app().options.projectId;
    const consoleUrl = 'https://console.firebase.google.com/project/' + projectId + '/firestore/data/~2Fwishes';

    // Hentikan listener sebelumnya jika ada
    if (activeListener) { activeListener(); activeListener = null; }

    activeListener = wishesRef.orderBy('timestamp', 'desc').limit(500).onSnapshot(
      (snap) => {
        let html = '<div class="rsvp-admin-view" style="padding:1rem">';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:1rem">';
        html += '<h2 style="margin:0;font-size:1.15rem">Daftar Ucapan <span style="font-weight:400;opacity:.6">(' + snap.size + ')</span></h2>';
        html += '<a href="' + consoleUrl + '" target="_blank" rel="noopener" ' +
                'style="padding:.55rem 1rem;background:#c9a86a;color:#fff;border-radius:6px;text-decoration:none;font-size:.85rem">Kelola di Firebase Console ↗</a>';
        html += '</div>';

        if (snap.empty) {
          html += '<p style="text-align:center;padding:2rem;opacity:.6">Belum ada ucapan.</p>';
        } else {
          html += '<div style="display:grid;gap:.75rem">';
          snap.forEach((doc) => {
            const w = doc.data();
            const badge = w.attendance === 'hadir' ? '✅ Hadir'
                        : w.attendance === 'tidak_hadir' ? '❌ Tidak Hadir'
                        : '❔ Masih Ragu';
            html += '<div style="padding:1rem;border:1px solid #e2d8c6;border-radius:8px;background:#fffdf9">';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.5rem;flex-wrap:wrap;gap:.5rem">';
            html += '<strong style="font-size:.95rem">' + escapeHTML(w.name) + '</strong>';
            html += '<span style="font-size:.72rem;opacity:.65">' + badge + ' · ' + formatDateTime(w.timestamp) + '</span>';
            html += '</div>';
            html += '<p style="margin:0;font-size:.88rem;line-height:1.55;word-wrap:break-word">' + escapeHTML(w.message) + '</p>';
            html += '</div>';
          });
          html += '</div>';
        }
        html += '</div>';
        contentArea.innerHTML = html;
      },
      (err) => {
        console.error('[Admin RSVP] Error:', err);
        let msg = 'Gagal memuat ucapan.';
        if (err.code === 'permission-denied')   msg += ' Periksa Firestore rules.';
        if (err.code === 'failed-precondition') msg += ' Index Firestore belum dibuat.';
        contentArea.innerHTML =
          '<div class="rsvp-admin-view" style="padding:1rem;color:#a1231b"><p>' + msg + '</p></div>';
      }
    );
  }

  // Hentikan listener saat pindah tab
  function stopListener() {
    if (activeListener) { activeListener(); activeListener = null; }
  }

  // Pasang hook ke tombol tab "Ucapan"
  function hookTab() {
    const tab = document.querySelector('.sidebar nav a[data-tab="guestbook"]');
    if (!tab) return false;

    tab.addEventListener('click', () => {
      // Beri waktu admin.js render, lalu kita override
      setTimeout(render, 120);
    });

    // Hentikan listener saat tab lain di-klik
    document.querySelectorAll('.sidebar nav a').forEach((a) => {
      if (a.dataset.tab !== 'guestbook') {
        a.addEventListener('click', stopListener);
      }
    });

    return true;
  }

  // Retry karena admin.js mungkin belum siap saat script ini jalan
  if (!hookTab()) {
    let tries = 0;
    const iv = setInterval(() => {
      if (hookTab() || ++tries > 30) clearInterval(iv);
    }, 250);
  }
})();
