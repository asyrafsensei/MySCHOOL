// Tambahan MySCHOOL: RPH, Jadual Waktu, pautan PASM
var PAUTAN_RPH = "https://share.google/MiP4MSPKYJ7xdGNbo";
var PAUTAN_PASM = "https://share.google/DYjSBNKpBEphWRFZm";

function kadPautan(tajuk, teks, url) {
  var c = el("div", "card"), a = el("a", "btn", teks);
  c.appendChild(el("h2", null, tajuk));
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  a.style.cssText = "display:block;text-align:center;text-decoration:none";
  c.appendChild(a); return c;
}

tabKurikulum = function (box) {
  sub2(box, [["minit", "Minit"], ["rph", "RPH"], ["jadual", "Jadual Waktu"], ["ruang", "RPI / KVS / PASM"], ["murid", "Data murid"]], KUR, function (b) {
    if (KUR.sub === "minit") tabMinit(b, "Kurikulum");
    else if (KUR.sub === "rph") b.appendChild(kadPautan("Rancangan Pengajaran Harian (RPH)", "Buka RPH", PAUTAN_RPH));
    else if (KUR.sub === "jadual") tabJadual(b);
    else if (KUR.sub === "ruang") tabBilik(b);
    else tabProfil(b);
  });
};

var failRuangAsal = failRuang;
failRuang = async function (box, unit) {
  function letak() {
    if (unit !== "pasm" || BILIK.sub !== "pasm" || box.querySelector(".pautan-pasm")) return;
    var k = kadPautan("PASM", "Buka pautan PASM", PAUTAN_PASM); k.className += " pautan-pasm";
    box.insertBefore(k, box.firstChild);
  }
  var p = failRuangAsal(box, unit); letak(); await p; letak();
};

async function tabJadual(box) {
  box.innerHTML = ""; box.appendChild(el("p", "sub", "Memuatkan..."));
  var r = await sb.from("dokumen_ruang").select("*").eq("unit", "jadual").order("tarikh", { ascending: false });
  if (KUR.sub !== "jadual" || !box.isConnected) return;
  box.innerHTML = "";
  if (r.error) { box.appendChild(el("p", "err", "Tidak dapat memuatkan jadual: " + r.error.message)); return; }

  var f = el("div", "card"); box.appendChild(f); f.appendChild(el("h2", null, "Muat naik jadual waktu"));
  function medan(id, t, type) { var l = el("label", null, t), i = el("input"); l.setAttribute("for", id); i.id = id; i.type = type; f.appendChild(l); f.appendChild(i); return i; }
  var tj = medan("jw_j", "Tajuk (contoh: Jadual 1 PKKS ARIF 2027)", "text");
  var fi = medan("jw_f", "Fail Excel, PDF atau Word (maksimum 10 MB)", "file");
  fi.accept = ".pdf,.doc,.docx,.xls,.xlsx";
  var sv = el("button", "btn", "Muat naik"); f.appendChild(sv);
  sv.onclick = async function () {
    var x = fi.files[0];
    if (!x) { toast("Pilih fail dahulu"); return; }
    if (!/\.(pdf|docx?|xlsx?)$/i.test(x.name)) { toast("Hanya fail Excel, PDF atau Word"); return; }
    if (x.size > 10485760) { toast("Fail melebihi 10 MB"); return; }
    sv.disabled = true; sv.textContent = "Memuat naik...";
    function gagal(m) { toast(m); sv.disabled = false; sv.textContent = "Muat naik"; }
    var p = ME.id + "/" + Date.now() + "-" + x.name.replace(/[^a-z0-9._-]+/gi, "_");
    var up = await sb.storage.from("dokumen").upload(p, x);
    if (up.error) { gagal("Gagal memuat naik: " + up.error.message); return; }
    var s = await sb.from("dokumen_ruang").insert({ unit: "jadual", kategori: "Jadual Kerja", tajuk: tj.value.trim() || x.name, tarikh: ymd(new Date()), nama_fail: x.name, laluan: p, oleh: ME.id });
    if (s.error) { await sb.storage.from("dokumen").remove([p]); gagal("Gagal menyimpan: " + s.error.message); return; }
    toast("Jadual disimpan"); tabJadual(box);
  };

  var c = el("div", "card"); box.appendChild(c); c.appendChild(el("h2", null, "Senarai jadual (" + r.data.length + ")"));
  if (!r.data.length) c.appendChild(el("p", "sub", "Belum ada jadual. Muat naik fail di atas."));
  r.data.forEach(function (d) {
    var q = el("div", "row"), n = el("div", "nm"), act = el("div", "act");
    n.appendChild(el("b", null, d.tajuk)); n.appendChild(el("small", null, d.tarikh + " \u00b7 " + d.nama_fail)); q.appendChild(n);
    var m = el("button", "btn2", "Muat turun");
    m.onclick = async function () {
      var u = await sb.storage.from("dokumen").createSignedUrl(d.laluan, 600, { download: d.nama_fail });
      if (u.error) { toast("Fail tidak dapat dibuka"); return; }
      var a = document.createElement("a"); a.href = u.data.signedUrl; document.body.appendChild(a); a.click(); a.remove();
    };
    act.appendChild(m);
    if (d.oleh === ME.id || ME.peranan === "admin") {
      var h = el("button", "btn2 no", "Padam"), y = 0;
      h.onclick = async function () {
        if (!y) { y = 1; h.textContent = "Pasti?"; setTimeout(function () { y = 0; h.textContent = "Padam"; }, 4000); return; }
        var st = await sb.storage.from("dokumen").remove([d.laluan]); if (st.error) { toast("Gagal memadam"); return; }
        var z = await sb.from("dokumen_ruang").delete().eq("id", d.id); if (z.error) { toast("Gagal memadam"); return; }
        tabJadual(box);
      };
      act.appendChild(h);
    }
    q.appendChild(act); c.appendChild(q);
  });
}

// ===== Gaya dashboard baharu =====
(function () {
  var s = document.createElement("style");
  s.textContent = [
    "body.ms{--bg:#efe9fb;--card:#fff;--ink:#2a1f52;--mut:#6b6193;--line:#e2daf5;--ac:#6d4fc4;--ac2:#8b6fe0;background:linear-gradient(160deg,#e9defa,#f8eef4) fixed}",
    "@media(prefers-color-scheme:dark){body.ms{--bg:#171229;--card:#221b3d;--ink:#eee9ff;--mut:#b0a6d6;--line:#3a3062;--ac:#b9a2ff;--ac2:#cbbaff;background:#171229}}",
    "body.ms .hdr{display:none}body.ms main{padding-bottom:110px}",
    "body.ms .card{border:0;border-radius:20px;padding-left:14px;background:var(--card);box-shadow:0 8px 24px rgba(80,50,160,.10)}body.ms .card::before{display:none}",
    "body.ms .btn{border-radius:99px}",
    /* bar bawah (telefon) */
    "body.ms #app>nav{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:8;margin:0;padding:7px;gap:4px;border-radius:28px;background:#7c62c9;box-shadow:0 10px 28px rgba(60,35,130,.35)}",
    "body.ms #app>nav{scrollbar-width:none}body.ms #app>nav::-webkit-scrollbar{display:none}",
    "body.ms #app>nav button{flex:0 0 auto;border:0;background:transparent;color:#fff;border-radius:20px;font-size:13px;box-shadow:none}",
    "body.ms #app>nav button[aria-selected=true]{background:#fff;color:#4a3394;font-weight:700}",
    "body.ms .toast{bottom:90px}.ms-av{display:none}",
    /* sidebar (skrin lebar) */
    "@media(min-width:820px){body.ms main{max-width:1040px;padding-left:240px;padding-bottom:40px;position:relative}",
    "body.ms #app>nav{position:absolute;left:14px;right:auto;top:16px;bottom:auto;width:208px;flex-direction:column;padding:14px 10px;border-radius:24px;overflow:visible}",
    "body.ms #app>nav button{text-align:left;font-size:15px}.ms-av{display:block;text-align:center;color:#fff;font-weight:700;margin:4px 0 10px}}",
    ".ms-av b{display:flex;align-items:center;justify-content:center;width:72px;height:72px;margin:0 auto 6px;border-radius:50%;background:#9d86e0;border:4px solid #fff;font-size:24px}",
    ".ms-hero{border-radius:24px;padding:18px;margin-bottom:12px;background:linear-gradient(120deg,#c7b2f0,#dccbf7);color:#2a1f52;box-shadow:0 10px 26px rgba(80,50,160,.18)}",
    ".ms-hero h2{font-size:21px;margin:0 0 4px}.ms-hero p{margin:0 0 12px}",
    ".ms-pintas{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ms-pintas button,.ms-pintas a{min-height:46px;display:flex;align-items:center;justify-content:center;border:0;border-radius:99px;background:#fff;color:#4a3394;font-family:inherit;font-weight:700;font-size:14px;text-decoration:none}",
    ".ms-pintas button:first-child{background:#6d4fc4;color:#fff}",
    "body.ms .sg{grid-template-columns:repeat(2,1fr)}@media(min-width:560px){body.ms .sg{grid-template-columns:repeat(3,1fr)}}",
    "body.ms .sg div{border:0;border-radius:18px;text-align:left;padding:14px;color:#2a1f52}body.ms .sg b{font-size:26px;color:#2a1f52}body.ms .sg span{color:#554a80}",
    "body.ms .sg div:nth-child(4n+1){background:#e8defa}body.ms .sg div:nth-child(4n+2){background:#fadde0}body.ms .sg div:nth-child(4n+3){background:#fdeec8}body.ms .sg div:nth-child(4n+4){background:#dee7fb}",
    "body.ms .bars div{background:var(--ac2);border-radius:8px 8px 0 0}"
  ].join("");
  document.head.appendChild(s);

  var IKON = { Profil: "👤", Dashboard: "🏠", "Retan harian": "📝", Kalendar: "📅", Kurikulum: "📚", HEM: "🤝", Kokurikulum: "🏅", Kewangan: "💰", Murid: "🎒", Staf: "👥" };

  var renderAsal = renderApp;
  renderApp = function () {
    renderAsal();
    document.body.classList.add("ms");
    var nav = app.querySelector(":scope > nav"); if (!nav) return;
    var aktif;
    Array.prototype.forEach.call(nav.children, function (b) {
      b.textContent = (IKON[b.textContent] || "") + " " + b.textContent;
      if (b.getAttribute("aria-selected") === "true") aktif = b;
    });
    var av = el("div", "ms-av"), p = ME.nama.trim().split(/\s+/);
    av.appendChild(el("b", null, (p[0][0] + (p[1] ? p[1][0] : "")).toUpperCase()));
    av.appendChild(el("span", null, "HSE MySCHOOL"));
    nav.insertBefore(av, nav.firstChild);
    if (aktif) nav.scrollLeft = aktif.offsetLeft - 60;
  };

  var loginAsal = showLogin;
  showLogin = function (i) { document.body.classList.remove("ms"); return loginAsal(i); };

  var dashAsal = tabDashboard;
  tabDashboard = async function (box) {
    await dashAsal(box);
    if (!box.isConnected) return;
    var jam = new Date().getHours(), salam = jam < 12 ? "Selamat pagi" : jam < 14 ? "Selamat tengah hari" : jam < 19 ? "Selamat petang" : "Selamat malam";
    var h = el("div", "ms-hero"), g = el("div", "ms-pintas");
    var tajuk = el("h2", null, salam + "! 👋"); h.appendChild(tajuk);
    var id = ME.id, nama = ME.nama, ppm = ME.peranan === "ppm";
    sb.from("profil_staf").select("nama_panggilan").eq("staf_id", id).maybeSingle().then(function (r) {
      var n = ((r.data && r.data.nama_panggilan) || "").trim();
      if (n && !ppm && !/^(cikgu|cg|en|encik|pn|puan|ustaz|ustazah)\b/i.test(n)) n = "Cikgu " + n;
      tajuk.textContent = salam + ", " + (n || nama) + "! 👋";
    });
    h.appendChild(el("p", null, "PPKI SMK Selinsing. Apa yang anda mahu buat hari ini?"));
    function butang(t, fnk) { var b = el("button", null, t); b.onclick = fnk; g.appendChild(b); }
    function pautan(t, u) { var a = el("a", null, t); a.href = u; a.target = "_blank"; a.rel = "noopener"; g.appendChild(a); }
    butang("📝 Isi retan", function () { TAB = "retan"; renderApp(); });
    butang("🗓️ Jadual waktu", function () { TAB = "kurikulum"; KUR.sub = "jadual"; renderApp(); });
    pautan("📘 Buka RPH", PAUTAN_RPH);
    pautan("📋 Buka PASM", PAUTAN_PASM);
    h.appendChild(g); box.insertBefore(h, box.firstChild);
  };
})();
// Kira Admin sebagai guru (akses Admin tidak berubah)
(function () {
  function masukkanAdmin(asal) {
    return async function () {
      var r = await asal();
      (r.staf || []).forEach(function (s) {
        if (s.peranan === "admin") s.peranan = "guru";
      });
      return r;
    };
  }
  muatRef = masukkanAdmin(muatRef);
  muatKoko = masukkanAdmin(muatKoko);
})();
