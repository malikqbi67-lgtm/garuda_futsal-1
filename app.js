/* Garuda Futsal — shared logic: data store, helpers, header, page controllers */
(function () {
  'use strict';

  /* ---------- Constants ---------- */
  var SESSIONS = {
    Siang: { start: 8, end: 15, rate: 110000, label: '08.00 – 15.00' },
    Sore:  { start: 16, end: 22, rate: 130000, label: '16.00 – 22.00' }
  };
  var ACCOUNTS = [
    { bank: 'Bank BRI', num: '1234-01-567890-53-1', an: 'Budi Prasetyo' },
    { bank: 'DANA', num: '0878-0009-9855', an: 'Budi Prasetyo' }
  ];
  var KEEPER_WA = '0812-3456-7890';
  var DP_PERCENT = 50;
  var DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var KEY = 'garuda_futsal_v1';

  /* ---------- Helpers ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayISO() { return iso(new Date()); }
  function addDays(s, n) { var d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function fmtLong(s) { var d = parseISO(s); return DAYS[d.getDay()] + ', ' + pad(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtShort(s) { var d = parseISO(s); return pad(d.getDate()) + ' ' + MON_SHORT[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtDayMon(s) { var d = parseISO(s); return pad(d.getDate()) + ' ' + MON_SHORT[d.getMonth()]; }
  function fmtDMY(s) { var d = parseISO(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function rp(n) { return 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function hm(h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60); return pad(hh) + '.' + pad(mm); }
  function parseTime(str) {
    var m = /^\s*(\d{1,2})[.:](\d{2})\s*$/.exec(str || '');
    if (!m) return null;
    var h = +m[1], mn = +m[2];
    if (h > 23 || mn > 59) return null;
    return h + mn / 60;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function qs(name) { return new URLSearchParams(location.search).get(name); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function sessionOf(start) { return start >= 16 ? 'Sore' : 'Siang'; }
  function codeOf(n) { return 'GF - ' + ('0000' + n).slice(-4); }

  function toast(msg) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------- Data store (localStorage) ---------- */
  function seed() {
    var t = todayISO();
    return {
      nextId: 6,
      bookings: [
        { id: 1, name: 'Fajar Nugroho', phone: '0813-9889-0177', date: t, start: 8, end: 9, session: 'Siang', total: 110000, created: addDays(t, -3), status: 'lunas', plan: 'lunas', dp: 0 },
        { id: 2, name: 'Rendi', phone: '0813-9889-0177', date: t, start: 11, end: 12, session: 'Siang', total: 110000, created: addDays(t, -2), status: 'dp', plan: 'dp', dp: 55000 },
        { id: 3, name: 'Haga Indra', phone: '0813-9889-0177', date: t, start: 13, end: 14, session: 'Siang', total: 110000, created: addDays(t, -2), status: 'belum', plan: null, dp: 0 },
        { id: 4, name: 'Rizky Pratama', phone: '0821-5550-1122', date: addDays(t, 1), start: 16, end: 18, session: 'Sore', total: 260000, created: addDays(t, -1), status: 'dp', plan: 'dp', dp: 100000 },
        { id: 5, name: 'Tim Garuda Muda', phone: '0857-2210-9981', date: addDays(t, 1), start: 18, end: 19, session: 'Sore', total: 130000, created: t, status: 'belum', plan: null, dp: 0 }
      ],
      damages: [
        { id: 1, item: 'Bola Futsal', desc: 'Kempes, perlu diganti', bookingId: 4, date: addDays(t, -14) },
        { id: 2, item: 'Net Gawang', desc: 'Sobek di sudut kiri atas', bookingId: 2, date: addDays(t, -16) },
        { id: 3, item: 'Lampu lapangan', desc: 'Satu titik lampu di sisi utara mati', bookingId: 5, date: addDays(t, -17) }
      ]
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    var s = seed();
    save(s);
    return s;
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
  var db = load();
  function byId(id) { return db.bookings.filter(function (b) { return b.id === +id; })[0]; }
  function paidAmount(b) { return b.status === 'lunas' ? b.total : b.status === 'dp' ? (b.dp || Math.round(b.total * DP_PERCENT / 100)) : 0; }

  /* ---------- Shared chrome ---------- */
  var ICONS = {
    person: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.2"/><path d="M5 20v-1a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v1z"/></svg>',
    phone: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/><path d="M14.5 3.5a6 6 0 0 1 6 6M14.5 6.5a3 3 0 0 1 3 3"/></svg>',
    calendar: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2zm-2 7v11h14V9H5z"/></svg>',
    chevron: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px"><path d="M6 9l6 6 6-6"/></svg>',
    download: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/></svg>',
    check: '<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#0f1b30" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>'
  };

  function renderHeader(active) {
    var tabs = [['jadwal', 'Jadwal', 'index.html'], ['booking', 'Booking', 'booking.html'], ['payment', 'Payment', 'verifikasi.html'], ['kerusakan', 'Kerusakan', 'kerusakan.html']];
    var h = '<header class="header">' +
      '<a class="brand" href="index.html"><img src="assets/logo.png" alt="Garuda Futsal" onerror="this.outerHTML=\'<div class=logo-ph></div>\'">' +
      '<div><div class="brand-title">Garuda Futsal</div><div class="brand-tag">Sistem Booking &amp; Operasional</div></div></a>' +
      '<nav class="tabs">' + tabs.map(function (t) {
        return '<a class="tab' + (t[0] === active ? ' active' : '') + '" href="' + t[2] + '">' + t[1] + '</a>';
      }).join('') + '</nav>' +
      '<div class="user-pill"><div class="avatar">B</div><span>Bagus . Penjaga</span></div></header>';
    var slot = $('#app-header');
    if (slot) slot.outerHTML = h;
  }
  function renderBall() {
    var el = document.createElement('div');
    el.className = 'ball';
    el.innerHTML = '<img src="assets/ball.png" alt="" onerror="this.outerHTML=\'<div class=ball-ph></div>\'">';
    document.body.appendChild(el);
  }
  function statusText(s) { return s === 'lunas' ? '<span class="st-lunas">Lunas</span>' : s === 'dp' ? '<span class="st-dp">DP</span>' : '<span class="st-belum">Belum Lunas</span>'; }
  function overlap(date, s, e, ignoreId) {
    return db.bookings.some(function (b) { return b.date === date && b.id !== ignoreId && s < b.end && e > b.start; });
  }

  /* ---------- Page: Jadwal ---------- */
  function pageJadwal() {
    var date = qs('date') || todayISO();
    $('#sub').textContent = fmtLong(date) + ' • Lapangan Garuda Futsal Purbalingga';
    var day = db.bookings.filter(function (b) { return b.date === date; });
    var slots = [];
    [SESSIONS.Siang, SESSIONS.Sore].forEach(function (S) { for (var h = S.start; h < S.end; h++) slots.push(h); });
    var open = slots.filter(function (h) { return !day.some(function (b) { return h >= b.start && h < b.end; }); }).length;
    $('#stat-today').textContent = day.length;
    $('#stat-open').textContent = open;
    $('#stat-dp').textContent = db.bookings.filter(function (b) { return b.status === 'dp'; }).length;
    var newDmg = db.damages.filter(function (d) { return d.date >= addDays(todayISO(), -7); }).length;
    $('#stat-dmg').textContent = newDmg ? newDmg + ' Baru' : '0';
    $('#date-input').value = date;
    $('#date-input').addEventListener('change', function (e) { if (e.target.value) location.href = 'index.html?date=' + e.target.value; });

    var html = '';
    slots.forEach(function (h) {
      var b = day.filter(function (x) { return h >= x.start && h < x.end; })[0];
      if (b && h !== b.start) return; // multi-hour booking: render once
      if (b) {
        var dur = b.end - b.start;
        var badge = b.status === 'lunas' ? 'badge-lunas">Lunas' : b.status === 'dp' ? 'badge-dp">DP' : 'badge-belum">Belum Lunas';
        html += '<div class="slot"><div class="t">' + hm(b.start) + ' - ' + hm(b.end) + '</div>' +
          '<div class="who">' + esc(b.name) + '<small>' + esc(b.phone) + ' • ' + dur + ' jam</small></div>' +
          '<span class="badge ' + badge + '</span></div>';
      } else {
        html += '<div class="slot"><div class="t">' + hm(h) + ' - ' + hm(h + 1) + '</div>' +
          '<div class="free">Kosong - slot tersedia</div>' +
          '<a class="slot-action" href="booking.html?date=' + date + '&start=' + h + '">Booking Slot Ini</a></div>';
      }
    });
    $('#timeline').innerHTML = html;
  }

  /* ---------- Page: Tambah Booking ---------- */
  function pageBooking() {
    var sel = 'Siang';
    var mainDate = qs('date') || '';
    var startQ = qs('start');
    $('#sub').textContent = fmtLong(todayISO()) + ' . Lapangan Garuda Futsal Purbalingga';
    $('#tgl-booking').value = fmtDMY(todayISO());
    if (mainDate) $('#tgl-main').value = mainDate;
    if (startQ !== null) {
      $('#jam-mulai').value = hm(+startQ);
      $('#jam-selesai').value = hm(+startQ + 1);
      sel = sessionOf(+startQ);
    }
    function setSession(name) {
      sel = name;
      $$('.session-card').forEach(function (c) { c.classList.toggle('selected', c.dataset.s === name); });
      $('#sess-help').textContent = 'Harga mengikuti tabel produk; sesi terpilih: ' + name + ' (' + SESSIONS[name].label.replace(/ /g, '').replace('–', '–') + ')';
      update();
    }
    function calc() {
      var s = parseTime($('#jam-mulai').value), e = parseTime($('#jam-selesai').value);
      if (s === null || e === null || e <= s) return null;
      return { s: s, e: e, hours: e - s, total: (e - s) * SESSIONS[sel].rate };
    }
    function update() {
      var c = calc();
      $('#est-amt').textContent = c ? rp(c.total) : 'Rp0';
      $('#est-formula').textContent = c ? '(' + (Math.round(c.hours * 100) / 100) + ' jam × ' + rp(SESSIONS[sel].rate) + ')' : '';
    }
    $$('.session-card').forEach(function (c) { c.addEventListener('click', function () { setSession(c.dataset.s); }); });
    ['#jam-mulai', '#jam-selesai'].forEach(function (id) { $(id).addEventListener('input', update); });
    setSession(sel);

    function invalid(id, msg) { var f = $(id).closest('.field'); f.classList.add('invalid'); $('.error-text', f).textContent = msg; return false; }
    $$('.input').forEach(function (i) { i.addEventListener('input', function () { var f = i.closest('.field'); if (f) f.classList.remove('invalid'); }); });

    $('#btn-cancel').addEventListener('click', function () { location.href = 'index.html'; });
    $('#form-booking').addEventListener('submit', function (ev) {
      ev.preventDefault();
      $$('.field').forEach(function (f) { f.classList.remove('invalid'); });
      var ok = true;
      var name = $('#nama').value.trim(), phone = $('#telp').value.trim(), date = $('#tgl-main').value;
      if (!name) ok = invalid('#nama', 'Nama pelanggan wajib diisi'); 
      if (!/^[0-9+\-\s]{8,16}$/.test(phone)) ok = invalid('#telp', 'Nomor telepon tidak valid');
      if (!date) ok = invalid('#tgl-main', 'Pilih tanggal main');
      var c = calc();
      if (!c) { ok = invalid('#jam-mulai', 'Format jam HH.MM, selesai harus setelah mulai'); }
      else {
        var S = SESSIONS[sel];
        if (c.s < S.start || c.e > S.end) ok = invalid('#jam-mulai', 'Jam di luar sesi ' + sel + ' (' + S.label + ')');
        else if (date && overlap(date, c.s, c.e)) ok = invalid('#jam-mulai', 'Jam bentrok dengan booking lain');
      }
      if (!ok) return;
      var b = { id: db.nextId++, name: name, phone: phone, date: date, start: c.s, end: c.e, session: sel, total: Math.round(c.total), created: todayISO(), status: 'belum', plan: null, dp: 0 };
      db.bookings.push(b);
      save(db);
      location.href = 'payment.html?id=' + b.id;
    });
  }

  /* ---------- Page: Daftar Booking ---------- */
  function pageDaftar() {
    $('#sub').textContent = fmtLong(todayISO()) + ' . Lapangan Garuda Futsal Purbalingga';
    function render() {
      var q = $('#f-q').value.trim().toLowerCase(), d = $('#f-date').value, s = $('#f-sess').value, st = $('#f-status').value;
      var rows = db.bookings.filter(function (b) {
        return (!q || b.name.toLowerCase().indexOf(q) > -1 || b.phone.replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '\u0000') > -1) &&
          (!d || b.date === d) && (!s || b.session === s) && (!st || b.status === st);
      }).sort(function (a, b) { return a.id - b.id; });
      $('#tbody').innerHTML = rows.length ? rows.map(function (b) {
        return '<tr><td>' + codeOf(b.id) + '</td><td>' + fmtDMY(b.date) + '</td><td>' + hm(b.start) + '-' + hm(b.end) + '</td><td>' + b.session + '</td><td>' + fmtShort(b.created) + '</td><td>' + statusText(b.status) + '</td></tr>';
      }).join('') : '<tr class="empty-row"><td colspan="6">Tidak ada booking yang cocok.</td></tr>';
    }
    ['#f-q', '#f-date', '#f-sess', '#f-status'].forEach(function (id) { $(id).addEventListener('input', render); });
    render();
  }

  /* ---------- Page: Payment (choose plan) ---------- */
  function pagePayment() {
    var b = byId(qs('id'));
    if (!b) { location.href = 'booking.html'; return; }
    var plan = 'dp';
    $('#s-name').textContent = b.name + ' . ' + codeOf(b.id);
    $('#s-meta').innerHTML = esc(b.phone) + ' · ' + fmtDayMon(b.date) + ' ' + parseISO(b.date).getFullYear() + ' · ' + hm(b.start) + '–' + hm(b.end) + ' · <span class="chip pagi-blue">' + b.session + '</span>';
    $('#s-total').textContent = 'Rp.' + rp(b.total).slice(2);
    var minDp = Math.round(b.total * DP_PERCENT / 100);
    $('#dp-input').value = rp(minDp);
    $('#opt-lunas-sub').textContent = 'Kirim ' + rp(b.total) + ' penuh sekarang .';
    $('#opt-dp-sub').textContent = 'DP ' + DP_PERCENT + '% dari harga penuh';
    $('#accts').innerHTML = ACCOUNTS.map(function (a) {
      return '<div class="acct"><div class="bank">' + a.bank + '</div><div class="num">' + a.num + '</div><div class="an">a.n. ' + a.an + '</div></div>';
    }).join('');
    $('#wa-note').textContent = 'Setelah transfer, kirim bukti ke WhatsApp penjaga (' + KEEPER_WA + ') menyertakan kode booking.';
    function setPlan(p) {
      plan = p;
      $('#opt-dp').classList.toggle('selected', p === 'dp');
      $('#opt-lunas').classList.toggle('selected', p === 'lunas');
      $('#dp-card').classList.toggle('hidden', p !== 'dp');
    }
    $('#opt-dp').addEventListener('click', function () { setPlan('dp'); });
    $('#opt-lunas').addEventListener('click', function () { setPlan('lunas'); });
    $('#dp-input').addEventListener('input', function (e) {
      var digits = e.target.value.replace(/\D/g, '');
      e.target.value = digits ? rp(+digits) : '';
      $('#dp-card').classList.remove('invalid');
    });
    setPlan('dp');
    $('#btn-back').addEventListener('click', function () { history.length > 1 ? history.back() : (location.href = 'booking.html'); });
    $('#btn-done').addEventListener('click', function () {
      var amt = 0;
      if (plan === 'dp') {
        amt = +($('#dp-input').value.replace(/\D/g, '') || 0);
        if (amt < minDp || amt > b.total) { $('#dp-card').classList.add('invalid'); toast('DP minimal ' + rp(minDp)); return; }
      }
      b.plan = plan; b.dp = plan === 'dp' ? amt : 0;
      save(db);
      location.href = 'terima-kasih.html?id=' + b.id;
    });
  }

  /* ---------- Page: Verifikasi Pembayaran (admin) ---------- */
  function pageVerifikasi() {
    function render() {
      var rows = db.bookings.slice().sort(function (a, b) { return b.id - a.id; });
      $('#verif').innerHTML = rows.map(function (b) {
        return '<div class="verif-row"><div class="verif-info"><b>' + esc(b.name) + '</b><br>' + fmtDayMon(b.date) + ' ' + parseISO(b.date).getFullYear() + ' . ' + hm(b.start) + ' - ' + hm(b.end) + '<br><span class="price">' + rp(b.total) + '</span></div>' +
          '<span class="chip">' + b.session + '</span>' +
          '<div class="verif-chips">' +
          (b.plan === 'dp' ? '<button class="chip chip-status" style="background:var(--dp-bg);color:var(--dp-text)' + (b.status === 'dp' ? '' : ';opacity:.55') + '" data-id="' + b.id + '" data-set="dp">DP ' + rp(b.dp) + '</button>' : '') +
          '<button class="chip chip-status chip-lunas' + (b.status === 'lunas' ? '' : ' dim') + '" data-id="' + b.id + '" data-set="lunas">Lunas</button>' +
          '<button class="chip chip-status chip-belum' + (b.status === 'belum' ? '' : ' dim') + '" data-id="' + b.id + '" data-set="belum">Belum Lunas</button>' +
          '</div></div>';
      }).join('') || '<div class="verif-row">Belum ada booking.</div>';
    }
    $('#verif').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-set]');
      if (!btn) return;
      var b = byId(btn.dataset.id);
      b.status = btn.dataset.set;
      save(db); render();
      toast('Status ' + b.name + ': ' + (b.status === 'lunas' ? 'Lunas' : b.status === 'dp' ? 'DP' : 'Belum Lunas'));
    });
    render();
  }

  /* ---------- Page: Terima Kasih ---------- */
  function pageThanks() {
    var b = byId(qs('id'));
    if (!b) { location.href = 'index.html'; return; }
    var paid = paidAmount(b);
    $('#t-no').textContent = 'No. Booking #' + ('0000' + b.id).slice(-4);
    $('#t-code').textContent = codeOf(b.id);
    $('#t-date').textContent = fmtLong(b.date);
    $('#t-time').textContent = hm(b.start) + ' - ' + hm(b.end) + ' (' + (Math.round((b.end - b.start) * 100) / 100) + ' jam)';
    $('#t-sess').textContent = b.session + ' . ' + rp(SESSIONS[b.session].rate) + '/jam';
    $('#t-total').textContent = rp(b.total);
    $('#t-paid').textContent = rp(paid);
    $('#t-rest').textContent = rp(b.total - paid);
    $('#t-alert').classList.toggle('hidden', b.total - paid <= 0);
    $('#t-accts').innerHTML = ACCOUNTS.map(function (a) {
      return '<div class="acct-outline"><div class="bank">' + a.bank + '</div><div class="num">' + a.num + '</div><div class="an">a. n. ' + a.an + '</div></div>';
    }).join('');
    var dl = $('#btn-download');
    if (dl) dl.addEventListener('click', function () { window.print(); });
  }

  /* ---------- Page: Kerusakan ---------- */
  function pageKerusakan() {
    $('#sub-list').textContent = 'Riwayat laporan kerusakan fasilitas Garuda Futsal.';
    function bookingLabel(b) { return b.name + ' - ' + fmtDayMon(b.date) + ' , ' + hm(b.start) + '-' + hm(b.end); }
    function renderList() {
      var rows = db.damages.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      $('#damage-list').innerHTML = rows.length ? rows.map(function (d) {
        var b = byId(d.bookingId);
        var rel = b ? ' · Terkait booking: ' + esc(b.name) + ' (' + fmtDayMon(b.date) + ', ' + hm(b.start) + '–' + hm(b.end) + ')' : '';
        return '<div class="damage-row"><div><div class="d-title">' + esc(d.item) + '</div><div class="d-desc">' + esc(d.desc) + rel + '</div></div><div class="d-date">' + fmtShort(d.date) + '</div></div>';
      }).join('') : '<div class="damage-row">Belum ada laporan.</div>';
    }
    $('#sel-booking').innerHTML = db.bookings.slice().sort(function (a, b) { return b.id - a.id; }).map(function (b) { return '<option value="' + b.id + '">' + esc(bookingLabel(b)) + '</option>'; }).join('');
    $('#tgl-laporan').value = fmtDMY(todayISO());
    var form = $('#form-wrap'), openBtn = $('#btn-toggle');
    function setOpen(o) {
      form.classList.toggle('hidden', !o);
      openBtn.textContent = o ? 'Tutup Form' : '+ Tambah Laporan';
      $('#list-wrap').classList.toggle('hidden', o);
    }
    openBtn.addEventListener('click', function () { setOpen(form.classList.contains('hidden')); });
    $('#btn-cancel').addEventListener('click', function () { setOpen(false); });
    $$('.input', form).forEach(function (i) { i.addEventListener('input', function () { i.closest('.field').classList.remove('invalid'); }); });
    $('#form-damage').addEventListener('submit', function (e) {
      e.preventDefault();
      var item = $('#d-item').value.trim(), desc = $('#d-desc').value.trim(), ok = true;
      if (!item) { $('#d-item').closest('.field').classList.add('invalid'); ok = false; }
      if (!desc) { $('#d-desc').closest('.field').classList.add('invalid'); ok = false; }
      if (!ok) return;
      db.damages.push({ id: Date.now(), item: item, desc: desc, bookingId: +$('#sel-booking').value, date: todayISO() });
      save(db);
      $('#d-item').value = ''; $('#d-desc').value = '';
      renderList(); setOpen(false); toast('Laporan tersimpan');
    });
    renderList();
    setOpen(false);
  }

  /* ---------- Boot ---------- */
  var page = document.body.dataset.page;
  renderHeader(document.body.dataset.tab);
  if (document.body.dataset.ball !== 'off') renderBall();
  // inject icons
  $$('[data-icon]').forEach(function (el) { el.insertAdjacentHTML('beforeend', ICONS[el.dataset.icon] || ''); });
  var pages = { jadwal: pageJadwal, booking: pageBooking, daftar: pageDaftar, payment: pagePayment, verifikasi: pageVerifikasi, thanks: pageThanks, kerusakan: pageKerusakan };
  if (pages[page]) pages[page]();
})();
