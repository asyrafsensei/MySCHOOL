// MySCHOOL: Mode Pemantauan (RPI, PASM, KVS, HEM, Kokurikulum, Lain-lain). Untuk Admin dan staf yang diberi "Akses data murid".
(function () {
  var P = { sub: "ov", prog: "rpi", paparan: false }, X = null, box = null;
  var LBL = { rpi: "RPI", pasm: "PASM", kvsroti: "KVS ROTI" };
  var PROG = [["rpi", "RPI"], ["pasm", "PASM"], ["kvsroti", "KVS"], ["hem", "HEM"], ["koko", "Kokurikulum"], ["lain", "Lain-lain"]];
  var SUBS = [["ov", "Overview"], ["ev", "Evidence"], ["an", "Analytics"], ["ac", "Action Plan"]];

  function norm(s) { return " " + String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " "; }
  function singkat(n) { return String(n).split(/\s+/).filter(function (w) { return !/^(bin|binti|bt|a\/l|a\/p)$/i.test(w); }).map(function (w) { return w.charAt(0).toUpperCase(); }).join("."); }
  function namaMurid(m) { return P.paparan ? singkat(m.nama) : m.nama; }
  function kad(tajuk) { var c = el("div", "card"); c.appendChild(el("h2", null, tajuk)); box.appendChild(c); return c; }
  function meter(c, label, a, b) {
    c.appendChild(el("div", null, label + ": " + a + "/" + b + (b ? " (" + Math.round(a / b * 100) + "%)" : "")));
    var t = el("div"), i = el("div");
    t.style.cssText = "height:10px;border-radius:5px;background:var(--line);margin:4px 0 10px;overflow:hidden";
    i.style.cssText = "height:100%;background:var(--ac2);width:" + (b ? a / b * 100 : 0) + "%";
    t.appendChild(i); c.appendChild(t);
  }

  async function muat() {
    var r = await Promise.all([
      sb.from("dokumen_ruang").select("*").in("unit", ["rpi", "pasm", "kvsroti"]),
      sb.from("unit_rekod").select("unit").in("unit", ["rpi", "pasm", "kvsroti"]),
      sb.from("tugasan_murid").select("*"),
      sb.from("senarai_staf").select("id,nama"),
      muatRef(),
      sb.from("minit").select("id"),
      sb.from("kejohanan").select("id,tarikh,tajuk,peringkat,gambar"),
      sb.from("kes_murid").select("*").order("tarikh", { ascending: false }),
      sb.from("unit_rekod").select("tarikh,tajuk,gambar").eq("unit", "hem"),
      sb.from("unit_koko").select("id,nama").eq("aktif", true).order("nama"),
      sb.from("keahlian").select("murid_id,unit_id,tahun"),
      sb.from("pencapaian_murid").select("kejohanan_id,murid_id,hasil")
    ]);
    var e = [r[0], r[1], r[2], r[3], r[6], r[7], r[8], r[9], r[10], r[11]].filter(function (x) { return x.error; })[0];
    if (e) throw new Error(e.error.message);
    var nama = {}, T = {};
    r[3].data.forEach(function (s) { nama[s.id] = s.nama; });
    r[2].data.forEach(function (t) { T[t.murid_id + "|" + t.jenis] = t.staf_id; });
    return { dok: r[0].data, rek: r[1].data, T: T, nama: nama, kelas: r[4].kelas, murid: r[4].murid, minit: (r[5].data || []).length, kej: r[6].data, kes: r[7].data, hem: r[8].data, unit: r[9].data, ahli: r[10].data, pen: r[11].data };
  }

  function failKat(j, k) { return X.dok.filter(function (d) { return d.unit === j && d.kategori === k; }); }
  function bilKat(j, k) { return failKat(j, k).length + (k === FAIL_KAT[7] ? X.rek.filter(function (x) { return x.unit === j; }).length : 0); }
  // RPI: semua murid aktif. PASM: murid yang ditag sahaja.
  function senaraiMurid(j) {
    if (j === "kvsroti") return [];
    return X.murid.filter(function (m) { return j === "rpi" || X.T[m.id + "|" + j]; }).map(function (m) {
      var s = X.T[m.id + "|" + j], kls = X.kelas.filter(function (c) { return c.id === m.kelas_id; })[0];
      var fail = X.dok.filter(function (d) { return d.unit === j && norm(d.tajuk + " " + d.nama_fail).indexOf(norm(m.nama)) > -1; });
      return { m: m, guru: s ? X.nama[s] || "staf lama" : "Belum ditetapkan", ada: !!s, kelas: kls ? kls.nama : "-", fail: fail };
    });
  }
  function ringkas(j) {
    var M = senaraiMurid(j);
    return { M: M, kat: FAIL_KAT.filter(function (k) { return bilKat(j, k); }).length, fail: M.filter(function (x) { return x.fail.length; }).length };
  }
  function tindakan(j) {
    var A = [];
    [j].forEach(function (j) {
      FAIL_KAT.forEach(function (k) { if (!bilKat(j, k)) A.push({ id: j + k, t: "Muat naik " + k + " (" + LBL[j] + ")", s: "Penyelaras" }); });
      senaraiMurid(j).forEach(function (x) {
        if (!x.ada) A.push({ id: j + "g" + x.m.id, t: "Tetapkan guru " + LBL[j] + " untuk " + namaMurid(x.m), s: x.kelas });
        else if (!x.fail.length) A.push({ id: j + "f" + x.m.id, t: "Muat naik fail " + LBL[j] + " " + namaMurid(x.m), s: x.guru });
      });
    });
    return A;
  }

  async function buka(d) {
    var u = await sb.storage.from("dokumen").createSignedUrl(d.laluan, 600, { download: d.nama_fail });
    if (u.error) { toast("Fail tidak dapat dibuka"); return; }
    var a = document.createElement("a"); a.href = u.data.signedUrl; document.body.appendChild(a); a.click(); a.remove();
  }

  function laporan() {
    var j = P.prog, R = ringkas(j), L = ["Kategori fail: " + R.kat + "/" + FAIL_KAT.length];
    if (j !== "kvsroti") L.push("Fail murid: " + R.fail + "/" + R.M.length);
    L.push("");
    FAIL_KAT.forEach(function (k, i) { L.push((i + 1) + ". " + k + " - " + (bilKat(j, k) ? "Ada (" + bilKat(j, k) + ")" : "Belum ada")); });
    if (R.M.length) L.push("", "MURID");
    R.M.forEach(function (x, i) { L.push((i + 1) + ". " + singkat(x.m.nama) + " (" + x.kelas + ") - " + x.guru + " - " + (x.fail.length ? "Ada" : "Belum ada")); });
    cetakDok({ tajuk: "LAPORAN PEMANTAUAN " + LBL[j], sub: hariPanjang(ymd(new Date())), teks: L.join("\n"), tandatangan: true, disediakan: "Disediakan oleh (Penyelaras)" });
  }

  // ---- HEM & Kokurikulum (rekod tahun semasa) ----
  function tahun() { return String(new Date().getFullYear()); }
  function ini(a) { return a.filter(function (x) { return String(x.tarikh).slice(0, 4) === tahun(); }); }
  function murid(id) { return X.murid.filter(function (m) { return m.id === id; })[0]; }
  function kelas(m) { var c = X.kelas.filter(function (k) { return k.id === m.kelas_id; })[0]; return c ? c.nama : "-"; }
  function kira(a, f) { var o = {}; a.forEach(function (x) { var k = f(x); o[k] = (o[k] || 0) + 1; }); return o; }
  function senarai(c, rows) {
    if (!rows.length) c.appendChild(el("p", "sub", "Tiada rekod."));
    rows.forEach(function (x) { var r = el("div", "row"), n = el("div", "nm"); n.appendChild(el("b", null, x[0])); n.appendChild(el("small", null, x[1])); r.appendChild(n); c.appendChild(r); });
  }
  function graf(tajuk, o) { kad(tajuk).appendChild(hbars(o, "var(--ac2)")); }
  function butangPdf(tajuk, baris) {
    var b = el("button", "btn", "Laporan " + tajuk + " (PDF)");
    b.onclick = function () { cetakDok({ tajuk: "LAPORAN PEMANTAUAN " + tajuk.toUpperCase(), sub: hariPanjang(ymd(new Date())), teks: baris.join("\n"), tandatangan: true, disediakan: "Disediakan oleh (Penyelaras)" }); };
    box.appendChild(b);
  }
  function rekod() {
    var th = tahun();
    if (P.prog === "hem") {
      var kes = ini(X.kes).filter(function (k) { return murid(k.murid_id); }), lap = ini(X.hem);
      var buka_ = kes.filter(function (k) { return k.status !== "Selesai"; });
      var baris = function (k) { var m = murid(k.murid_id); return [namaMurid(m) + " - " + k.kategori, kelas(m) + " \u00b7 " + k.tarikh + " \u00b7 " + k.status]; };
      if (P.sub === "ov") {
        var c = kad("HEM " + th); meter(c, "Kes selesai", kes.length - buka_.length, kes.length);
        c.appendChild(el("div", null, "Disiplin: " + kes.filter(function (k) { return k.jenis === "disiplin"; }).length));
        c.appendChild(el("div", null, "Kebajikan: " + kes.filter(function (k) { return k.jenis === "kebajikan"; }).length));
        c.appendChild(el("div", null, "Laporan aktiviti: " + lap.length));
        butangPdf("HEM", ["Jumlah kes: " + kes.length, "Selesai: " + (kes.length - buka_.length), "Laporan aktiviti: " + lap.length, ""].concat(kes.map(function (k, i) { var m = murid(k.murid_id); return (i + 1) + ". " + singkat(m.nama) + " (" + kelas(m) + ") - " + k.kategori + " - " + k.status; })));
      } else if (P.sub === "ev") {
        senarai(kad("Laporan HEM"), lap.map(function (x) { return [x.tajuk, x.tarikh + " \u00b7 " + (x.gambar || []).length + " gambar"]; }));
        senarai(kad("Rekod kes"), kes.map(baris));
      } else if (P.sub === "an") {
        graf("Kes ikut kategori", kira(kes, function (k) { return k.kategori; }));
        graf("Kes ikut kelas", kira(kes, function (k) { return kelas(murid(k.murid_id)); }));
      } else senarai(kad("Kes belum selesai (" + buka_.length + ")"), buka_.map(baris));
      return;
    }
    var kej = ini(X.kej), ids = {}; kej.forEach(function (k) { ids[k.id] = k; });
    var ahli = X.ahli.filter(function (a) { return String(a.tahun) === th && murid(a.murid_id); });
    var pen = X.pen.filter(function (p) { return ids[p.kejohanan_id]; });
    var tiada = X.murid.filter(function (m) { return !ahli.some(function (a) { return a.murid_id === m.id; }); });
    var bilAhli = function (u) { return ahli.filter(function (a) { return a.unit_id === u.id; }).length; };
    if (P.sub === "ov") {
      var c2 = kad("Kokurikulum " + th); meter(c2, "Murid ada unit", X.murid.length - tiada.length, X.murid.length);
      meter(c2, "Kejohanan bergambar", kej.filter(function (k) { return (k.gambar || []).length; }).length, kej.length);
      c2.appendChild(el("div", null, "Unit: " + X.unit.length + " \u00b7 Pencapaian: " + pen.length));
      butangPdf("Kokurikulum", ["Murid ada unit: " + (X.murid.length - tiada.length) + "/" + X.murid.length, "Pencapaian: " + pen.length, "", "UNIT"].concat(X.unit.map(function (u) { return u.nama + " - " + bilAhli(u) + " ahli"; }), ["", "KEJOHANAN"], kej.map(function (k, i) { return (i + 1) + ". " + k.tarikh + " - " + k.tajuk + " (" + k.peringkat + ")"; })));
    } else if (P.sub === "ev") {
      senarai(kad("Unit"), X.unit.map(function (u) { return [u.nama, bilAhli(u) + " ahli"]; }));
      senarai(kad("Kejohanan"), kej.map(function (k) { return [k.tajuk, k.tarikh + " \u00b7 " + k.peringkat + " \u00b7 " + (k.gambar || []).length + " gambar"]; }));
    } else if (P.sub === "an") {
      graf("Kejohanan ikut peringkat", kira(kej, function (k) { return k.peringkat; }));
      graf("Pencapaian ikut keputusan", kira(pen, function (p) { return p.hasil; }));
    } else {
      var A = tiada.map(function (m) { return ["Daftarkan unit: " + namaMurid(m), kelas(m)]; })
        .concat(X.unit.filter(function (u) { return !bilAhli(u); }).map(function (u) { return ["Isi keahlian " + u.nama, "Tiada ahli"]; }))
        .concat(kej.filter(function (k) { return !(k.gambar || []).length; }).map(function (k) { return ["Tambah gambar bukti", k.tajuk]; }));
      senarai(kad("Tindakan diperlukan (" + A.length + ")"), A);
    }
  }

  var VIEW = {
    ov: function () {
      var j = P.prog, R = ringkas(j), c = kad("Kesiapan " + LBL[j]);
      meter(c, "Kategori fail", R.kat, FAIL_KAT.length);
      if (j !== "kvsroti") meter(c, "Fail murid", R.fail, R.M.length);
      var b = el("button", "btn", "Laporan " + LBL[j] + " (PDF)"); b.onclick = laporan; box.appendChild(b);
    },
    ev: function () {
      var j = P.prog, c = kad("Senarai semak " + LBL[j]);
      FAIL_KAT.forEach(function (k, i) {
        var n = bilKat(j, k), d = el("details"); d.style.cssText = "padding:10px 0;border-top:1px solid var(--line)";
        var s = el("summary", null, (n ? "\u2713 " : "\u2717 ") + (i + 1) + ". " + k + " (" + n + ")"); if (!n) s.style.color = "var(--no)"; d.appendChild(s);
        if (P.paparan) d.appendChild(el("p", "sub", "Tajuk dan fail disembunyikan dalam Mod Paparan."));
        else failKat(j, k).forEach(function (f) { var b = el("button", "btn2", f.tajuk); b.style.cssText = "display:block;width:100%;text-align:left;margin-top:6px"; b.onclick = function () { buka(f); }; d.appendChild(b); });
        c.appendChild(d);
      });
      if (j === "kvsroti") return;
      var M = senaraiMurid(j), c2 = kad("Murid " + LBL[j] + " (" + M.length + ")");
      if (!M.length) c2.appendChild(el("p", "sub", "Belum ada murid ditag. Pilih melalui Profil."));
      M.forEach(function (x) {
        var r = el("div", "row"), n = el("div", "nm"); n.appendChild(el("b", null, namaMurid(x.m))); n.appendChild(el("small", null, x.kelas + " \u00b7 " + x.guru)); r.appendChild(n);
        r.appendChild(el("span", x.fail.length ? "badge" : "badge w", x.fail.length ? "Ada fail" : "Belum ada"));
        if (x.fail.length && !P.paparan) { var b = el("button", "btn2", "Buka"); b.onclick = function () { buka(x.fail[x.fail.length - 1]); }; r.appendChild(b); }
        c2.appendChild(r);
      });
    },
    an: function () {
      if (P.prog === "kvsroti") { var k0 = kad("Analytics KVS ROTI"), R = ringkas("kvsroti"); meter(k0, "Kategori fail", R.kat, FAIL_KAT.length); return; }
      var M = senaraiMurid(P.prog);
      [["Fail murid ikut guru", "guru"], ["Fail murid ikut kelas", "kelas"]].forEach(function (g) {
        var c = kad(g[0]), o = {};
        M.forEach(function (x) { var k = x[g[1]], v = o[k] = o[k] || [0, 0]; v[1]++; if (x.fail.length) v[0]++; });
        if (!M.length) c.appendChild(el("p", "sub", "Tiada data."));
        Object.keys(o).forEach(function (k) { meter(c, k, o[k][0], o[k][1]); });
      });
    },
    ac: function () {
      var A = tindakan(P.prog), c = kad("Tindakan diperlukan (" + A.length + ")");
      c.appendChild(el("p", "sub", "Item hilang sendiri apabila selesai. Tarikh sasaran disimpan pada peranti ini sahaja."));
      if (!A.length) c.appendChild(el("p", null, "Semua lengkap."));
      A.forEach(function (a) {
        var r = el("div", "row"), n = el("div", "nm"); n.appendChild(el("b", null, a.t)); n.appendChild(el("small", null, a.s)); r.appendChild(n);
        var d = el("input"), key = "pm_" + a.id; d.type = "date"; d.style.width = "160px"; d.setAttribute("aria-label", "Tarikh sasaran: " + a.t);
        try { d.value = localStorage.getItem(key) || ""; } catch (e) {}
        d.onchange = function () { try { localStorage.setItem(key, d.value); } catch (e) {} };
        r.appendChild(d); c.appendChild(r);
      });
    }
  };

  function lukis() {
    box.innerHTML = "";
    var m = el("button", "btn2", P.paparan ? "Mod Paparan: HIDUP" : "Mod Paparan: MATI");
    m.style.cssText = "width:100%"; m.setAttribute("aria-pressed", P.paparan); m.onclick = function () { P.paparan = !P.paparan; lukis(); }; box.appendChild(m);
    function deret(senarai, kunci) {
      var nav = el("nav"); box.appendChild(nav);
      senarai.forEach(function (s) { var b = el("button", null, s[1]); b.setAttribute("aria-selected", P[kunci] === s[0]); b.onclick = function () { P[kunci] = s[0]; lukis(); }; nav.appendChild(b); });
    }
    deret(PROG, "prog");
    if (P.prog === "lain") {
      var l = kad("Lain-lain");
      l.appendChild(el("div", null, "Minit mesyuarat: " + X.minit));
      return;
    }
    deret(SUBS, "sub");
    if (P.prog === "hem" || P.prog === "koko") rekod(); else VIEW[P.sub]();
  }

  async function buPemantauan(nav, tab) {
    TAB = "pantau";
    Array.prototype.forEach.call(nav.children, function (b) { b.setAttribute("aria-selected", b === tab); });
    box = el("div"); nav.parentNode.replaceChild(box, nav.nextSibling);
    var kini = box; kini.appendChild(el("p", "sub", "Memuatkan..."));
    try { var d = await muat(); if (box !== kini) return; X = d; lukis(); }
    catch (e) { kini.innerHTML = ""; kini.appendChild(el("p", "err", "Tidak dapat memuatkan pemantauan: " + e.message)); }
  }

  function pasang() {
    if (!ME || !(ME.peranan === "admin" || ME.akses_profil)) return;
    var nav = document.querySelector("#app > nav");
    if (!nav || !nav.nextSibling || nav.dataset.pm) return;
    nav.dataset.pm = "1";
    var b = el("button", null, "Pemantauan"); b.setAttribute("aria-selected", "false");
    b.onclick = function () { buPemantauan(nav, b); };
    nav.appendChild(b);
    if (TAB === "pantau") buPemantauan(nav, b);
  }

  new MutationObserver(pasang).observe(document.getElementById("app"), { childList: true });
  pasang();
})();
