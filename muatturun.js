// MySCHOOL: muat turun retan harian (PDF), hari ini atau tarikh pilihan
(function () {
  var pilihTarikh = "";

  async function teksRetan(t) {
    var ref = await muatRef();
    var r = await Promise.all([
      sb.from("hari_retan").select("*").eq("tarikh", t).maybeSingle(),
      sb.from("kehadiran").select("murid_id,sebab").eq("tarikh", t),
      sb.from("keberadaan_staf").select("staf_id,alasan").eq("tarikh", t)
    ]);
    if (r.some(function (x) { return x.error; }) || !ref.murid.length) throw new Error("Data tidak dapat dimuatkan. Cuba lagi.");
    var H = r[0].data, ab = {}, sf = {};
    r[1].data.forEach(function (x) { ab[x.murid_id] = x.sebab; });
    r[2].data.forEach(function (x) { sf[x.staf_id] = x.alasan; });
    if (!H && !r[1].data.length && !r[2].data.length) return null;
    H = H || {};

    function nm(id) { var s = ref.staf.filter(function (x) { return x.id === id; })[0]; return s ? s.nama : "-"; }
    var gpki = ref.staf.filter(function (s) { return s.peranan === "guru"; });
    var ppm = ref.staf.filter(function (s) { return s.peranan === "ppm"; });
    function tiada(l) { return l.filter(function (s) { return sf[s.id] != null; }); }
    var gAb = tiada(gpki), pAb = tiada(ppm), tj = 0, th = 0, kelas = [];
    ref.kelas.forEach(function (c) {
      var ms = ref.murid.filter(function (m) { return m.kelas_id === c.id; });
      var x = ms.filter(function (m) { return ab[m.id] != null && !hw(ab[m.id]); }).map(function (m) { return m.nama; });
      tj += ms.length; th += ms.length - x.length;
      kelas.push(c.nama + " : " + (ms.length - x.length) + "/" + ms.length + (x.length ? " (" + x.join(", ") + ")" : ""));
    });
    var L = ["*PPKI SMKS*", tglPendek(t), "", "GURU BERTUGAS : " + nm(H.guru_bertugas), "PPM BERTUGAS : " + nm(H.ppm_bertugas), "",
      "*1. KEBERADAAN GURU*", "GPKI (B) : " + (gpki.length - gAb.length) + "/" + gpki.length];
    gAb.forEach(function (s) { L.push(s.nama + " - " + sf[s.id]); });
    L.push("", "*2. KEBERADAAN PPM*", (ppm.length - pAb.length) + "/" + ppm.length);
    pAb.forEach(function (s) { L.push(s.nama + " - " + sf[s.id]); });
    L.push("", "*3. KEHADIRAN MURID*", "");
    L = L.concat(kelas);
    L.push("", "JUMLAH KESELURUHAN *" + th + "/" + tj + "*", "PERATUS KEHADIRAN MURID *" + (tj ? Math.round(th / tj * 100) : 0) + "%*");
    if (H.apdm) L.push("", "(SAYA MENGESAHKAN KE SEMUA MURID " + tj + " ORANG TELAH DIKEMASKINI DI DALAM SISTEM APDM DENGAN DATA YANG TEPAT)");
    return L.join("\n");
  }

  function muatPdfLib() {
    if (window.jspdf) return Promise.resolve();
    return new Promise(function (ok, gagal) {
      var s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.onload = ok;
      s.onerror = function () { s.remove(); gagal(new Error("Tiada sambungan untuk menjana PDF.")); };
      document.head.appendChild(s);
    });
  }

  function simpanPdf(teks, t) {
    var d = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), y = 20;
    d.setFontSize(12);
    teks.split("\n").forEach(function (b) {
      d.setFont("helvetica", b.indexOf("*") > -1 ? "bold" : "normal");
      d.splitTextToSize(b.replace(/\*/g, "") || " ", 170).forEach(function (s) {
        if (y > 280) { d.addPage(); y = 20; }
        d.text(s, 20, y); y += 6;
      });
    });
    // Ruang tandatangan guru bertugas
    var nama = (teks.match(/^GURU BERTUGAS : (.*)$/m) || [])[1];
    if (y > 240) { d.addPage(); y = 20; }
    y += 8;
    d.setFont("helvetica", "normal");
    d.text("Disediakan oleh,", 20, y);
    y += 20;
    d.line(20, y, 90, y);
    y += 6;
    d.text("Guru Bertugas", 20, y);
    y += 6;
    d.splitTextToSize("Nama: " + (nama && nama !== "-" ? nama : ""), 170).forEach(function (s) { d.text(s, 20, y); y += 6; });
    d.text("Tarikh:", 20, y);
    d.save("retan-PPKI-" + t + ".pdf");
  }

  async function muatTurunRetan(t, butang, pratonton) {
    butang.disabled = true;
    pratonton.hidden = true;
    try {
      var teks = await teksRetan(t);
      if (!teks) { toast("Tiada rekod pada " + tglPendek(t)); return; }
      pratonton.textContent = teks; pratonton.hidden = false;
      await muatPdfLib();
      simpanPdf(teks, t);
    } catch (e) { toast(e.message); }
    finally { butang.disabled = false; }
  }

  function pasang() {
    if (TAB !== "retan") return;
    var acts = document.querySelector("#app .card > .acts");
    if (!acts || acts.parentNode.querySelector(".mt-retan")) return;
    var w = el("div", "mt-retan"), pv = el("pre"), hariIni = ymd(new Date());
    pv.hidden = true; pv.style.marginTop = "10px";
    var b1 = el("button", "btn", "Muat turun hari ini (PDF)");
    b1.onclick = function () { muatTurunRetan(ymd(new Date()), b1, pv); };
    var l = el("label", null, "Atau pilih tarikh laporan"), i = el("input");
    l.setAttribute("for", "mt_t"); i.id = "mt_t"; i.type = "date"; i.max = hariIni; i.value = pilihTarikh;
    i.onchange = function () { pilihTarikh = i.value; pv.hidden = true; };
    var b2 = el("button", "btn", "Muat turun tarikh dipilih (PDF)");
    b2.onclick = function () { if (!i.value) { toast("Pilih tarikh dahulu"); return; } muatTurunRetan(i.value, b2, pv); };
    [b1, l, i, b2, pv].forEach(function (x) { w.appendChild(x); });
    acts.parentNode.appendChild(w);
  }

  new MutationObserver(pasang).observe(document.getElementById("app"), { childList: true, subtree: true });
  pasang();
})();
