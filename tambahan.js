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
