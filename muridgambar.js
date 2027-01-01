// MySCHOOL: gambar murid dalam Kurikulum > Data murid
(function () {
  async function pasang() {
    var kp = document.getElementById("pf_no_kp");
    if (!kp) return;
    var kad = kp.closest(".card");
    if (!kad || kad.querySelector(".gm-murid")) return;
    var id = PR.id, w = el("div", "gm-murid");
    kad.insertBefore(w, kad.children[1] || null);

    var pv = el("div"), l = el("label", null, "Gambar murid"), fi = el("input"), x = el("button", "btn2 no", "Padam gambar"), st = el("p", "sub", "Memuatkan gambar...");
    l.setAttribute("for", "gm_f"); fi.id = "gm_f"; fi.type = "file"; fi.accept = "image/*";
    x.style.cssText = "width:100%;margin-top:8px"; x.hidden = true; fi.disabled = true;
    [pv, l, fi, x, st].forEach(function (e) { w.appendChild(e); });

    function papar(g) {
      pv.innerHTML = ""; x.hidden = !g;
      if (!g) return;
      var im = gambarBulat(g); im.alt = "Gambar murid"; pv.appendChild(im);
    }
    async function simpan(g) {
      fi.disabled = x.disabled = true; st.textContent = "Menyimpan...";
      var r = await sb.from("murid_profil").upsert({ murid_id: id, gambar: g, oleh: ME.id, dikemas: new Date().toISOString() });
      fi.disabled = x.disabled = false; fi.value = "";
      if (r.error) { st.textContent = "Gagal menyimpan: " + r.error.message; return; }
      st.textContent = ""; papar(g); toast(g ? "Gambar disimpan" : "Gambar dipadam");
    }
    fi.onchange = async function () {
      if (!fi.files[0]) return;
      var g = await gambarKecil(fi.files[0]);
      if (!g) { toast("Gambar tidak dapat dibaca"); return; }
      simpan(g);
    };
    var sah = false;
    x.onclick = function () {
      if (!sah) { sah = true; x.textContent = "Pasti? Ketik lagi"; setTimeout(function () { sah = false; x.textContent = "Padam gambar"; }, 4000); return; }
      simpan(null);
    };

    var r = await sb.from("murid_profil").select("gambar").eq("murid_id", id).maybeSingle();
    if (r.error) { st.textContent = "Gambar tidak dapat dimuatkan: " + r.error.message + ". Pastikan SQL gambar sudah dijalankan."; return; }
    st.textContent = ""; fi.disabled = false; papar(r.data && r.data.gambar);
  }

  new MutationObserver(pasang).observe(document.getElementById("app"), { childList: true, subtree: true });
  pasang();
})();
