// MySCHOOL: guru pilih murid RPI/PASM di Profil, tag dipapar di Data murid
(function () {
  var jenis = "rpi", LABEL = { rpi: "RPI", pasm: "PASM" };

  async function data() {
    var r = await Promise.all([
      sb.from("tugasan_murid").select("*"),
      sb.from("senarai_staf").select("id,nama"),
      muatRef()
    ]);
    if (r[0].error) throw new Error(r[0].error.message);
    var nama = {}, T = {};
    (r[1].data || []).forEach(function (s) { nama[s.id] = s.nama; });
    r[0].data.forEach(function (t) { T[t.murid_id + "|" + t.jenis] = t.staf_id; });
    return { T: T, nama: nama, ref: r[2] };
  }

  async function lukisProfil(k) {
    var X;
    try { X = await data(); }
    catch (e) { k.innerHTML = ""; k.appendChild(el("p", "err", "Tidak dapat memuatkan murid: " + e.message + ". Pastikan SQL tugasan sudah dijalankan.")); return; }
    k.innerHTML = "";
    k.appendChild(el("h2", null, "Murid di bawah saya"));
    var pl = pilihan("Program", "tm_j", [["rpi", "RPI"], ["pasm", "PASM"]], jenis, function (v) { jenis = v; lukisProfil(k); });
    k.appendChild(pl[0]); k.appendChild(pl[1]);
    var bil = X.ref.murid.filter(function (m) { return X.T[m.id + "|" + jenis] === String(ME.id); }).length;
    k.appendChild(el("p", "sub", "Ketik nama untuk pilih atau buang. " + bil + " murid dipilih.")).style.marginTop = "8px";
    X.ref.kelas.forEach(function (c) {
      var ms = X.ref.murid.filter(function (m) { return m.kelas_id === c.id; });
      if (!ms.length) return;
      k.appendChild(el("div", "cls", c.nama));
      var w = el("div", "chips"); k.appendChild(w);
      ms.forEach(function (m) {
        var s = X.T[m.id + "|" + jenis], saya = s === String(ME.id), lain = s && !saya;
        var b = el("button", "chip", (saya ? "\u2713 " : "") + m.nama + (lain ? " (" + (X.nama[s] || "staf lama") + ")" : ""));
        b.setAttribute("aria-pressed", saya);
        if (!saya) { b.style.borderColor = "var(--line)"; b.style.background = "var(--bg)"; }
        if (lain) b.style.color = "var(--mut)";
        var sah = false;
        b.onclick = async function () {
          if (lain && ME.peranan !== "admin") { toast("Sudah dipilih oleh " + (X.nama[s] || "staf lain")); return; }
          if (lain && !sah) { sah = true; toast("Ketik sekali lagi untuk buang tag ini"); setTimeout(function () { sah = false; }, 4000); return; }
          b.disabled = true;
          var q = s ? sb.from("tugasan_murid").delete().eq("murid_id", String(m.id)).eq("jenis", jenis)
                    : sb.from("tugasan_murid").insert({ murid_id: String(m.id), jenis: jenis, staf_id: String(ME.id) });
          var r = await q;
          if (r.error) toast("Gagal menyimpan");
          lukisProfil(k);
        };
        w.appendChild(b);
      });
    });
  }

  async function tagData(kad) {
    var X;
    try { X = await data(); } catch (e) { return; }
    var ms = X.ref.murid.filter(function (m) { return m.kelas_id === PR.kelas; });
    kad.querySelectorAll(".row .nm").forEach(function (nm) {
      var m = ms.filter(function (x) { return x.nama === nm.firstChild.textContent; })[0];
      if (!m) return;
      ["rpi", "pasm"].forEach(function (j) {
        var s = X.T[m.id + "|" + j];
        var t = el("small", null, LABEL[j] + ": " + (s ? X.nama[s] || "staf lama" : "belum ditetapkan"));
        nm.appendChild(t);
      });
    });
  }

  // Senarai murid ikut guru di bawah tajuk Fail RPI / Fail PASM
  async function senaraiFail(w, j) {
    var X;
    try { X = await data(); } catch (e) { w.textContent = "Senarai murid tidak dapat dimuatkan."; return; }
    var G = {};
    X.ref.kelas.forEach(function (c) {
      X.ref.murid.forEach(function (m) {
        var s = m.kelas_id === c.id && X.T[m.id + "|" + j];
        if (s) (G[s] = G[s] || []).push(m.nama + " (" + c.nama + ")");
      });
    });
    w.innerHTML = "";
    if (!Object.keys(G).length) w.appendChild(el("p", "sub", "Belum ada murid dipilih. Pilih melalui Profil."));
    Object.keys(G).forEach(function (s) {
      w.appendChild(el("div", "cls", (X.nama[s] || "staf lama") + " (" + G[s].length + ")"));
      G[s].forEach(function (n) { w.appendChild(el("div", null, n)); });
    });
  }

  // Guru kelas: kelas dan nama murid di tab Kurikulum
  async function kadKelas(k) {
    var r = await Promise.all([sb.rpc("tm_guru_kelas"), sb.from("senarai_staf").select("id,nama"), muatRef()]);
    k.innerHTML = "";
    k.appendChild(el("h2", null, "Guru kelas"));
    if (r[0].error) { k.appendChild(el("p", "err", "Tidak dapat memuatkan: " + r[0].error.message + ". Pastikan SQL guru kelas sudah dijalankan.")); return; }
    var nama = {}, ada = false;
    (r[1].data || []).forEach(function (s) { nama[s.id] = s.nama; });
    r[2].kelas.forEach(function (c) {
      var guru = r[0].data.filter(function (g) { return String(g.guru_kelas || "").split(", ").indexOf(c.nama) > -1; })
        .map(function (g) { return nama[g.staf_id]; }).filter(Boolean);
      if (!guru.length) return;
      ada = true;
      var d = el("details"), ms = r[2].murid.filter(function (m) { return m.kelas_id === c.id; });
      d.style.cssText = "padding:10px 0;border-top:1px solid var(--line)";
      d.appendChild(el("summary", null, c.nama + " (" + ms.length + " murid) - " + guru.join(", ")));
      ms.forEach(function (m, i) { d.appendChild(el("div", null, (i + 1) + ". " + m.nama)); });
      k.appendChild(d);
    });
    if (!ada) k.appendChild(el("p", "sub", "Belum ada guru kelas. Pilih Guru Kelas di Profil, kemudian tekan Simpan profil."));
  }

  function pasang() {
    var nav = TAB === "kurikulum" && document.querySelector("#app > div nav");
    if (nav && !nav.parentNode.dataset.tg) {
      nav.parentNode.dataset.tg = "1";
      var g = el("div", "card"); g.appendChild(el("p", "sub", "Memuatkan guru kelas..."));
      nav.parentNode.insertBefore(g, nav);
      kadKelas(g);
    }
    document.querySelectorAll("#app h2").forEach(function (h) {
      var kad = h.parentNode;
      if (kad.dataset.tm) return;
      if (h.textContent === "Fail RPI" || h.textContent === "Fail PASM") {
        kad.dataset.tm = "1";
        var w = el("div", null, "Memuatkan murid..."); w.style.marginBottom = "12px";
        kad.insertBefore(w, h.nextSibling);
        senaraiFail(w, h.textContent === "Fail RPI" ? "rpi" : "pasm");
      } else if (TAB === "profil" && h.textContent === "Profil saya") {
        kad.dataset.tm = "1";
        var k = el("div", "card"); k.appendChild(el("p", "sub", "Memuatkan murid..."));
        kad.parentNode.insertBefore(k, kad.nextSibling);
        lukisProfil(k);
      } else if (h.textContent === "Data murid lengkap") {
        kad.dataset.tm = "1";
        tagData(kad);
      }
    });
  }

  new MutationObserver(pasang).observe(document.getElementById("app"), { childList: true, subtree: true });
  pasang();
})();
