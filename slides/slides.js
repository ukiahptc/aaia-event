/* 발표자료 열람 공통 로직: Supabase(비공개 저장소) 또는 모의 모드 */
(function () {
  const CFG = window.SLIDES_CONFIG || {};
  const LIVE = !!(CFG.url && CFG.key);
  const BUCKET = "aac-docs";
  const H = LIVE ? { apikey: CFG.key, Authorization: "Bearer " + CFG.key } : {};

  async function rest(path) {
    const r = await fetch(CFG.url + "/rest/v1/" + path, { headers: H, cache: "no-store" });
    if (!r.ok) throw new Error("목록을 불러오지 못했습니다.");
    return r.json();
  }
  async function rpc(name, body) {
    const r = await fetch(CFG.url + "/rest/v1/rpc/" + name, {
      method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(body)
    });
    if (!r.ok) { let m = "요청이 거부되었습니다."; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  async function fn(body) {
    const r = await fetch(CFG.url + "/functions/v1/aac-docs-upload", {
      method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "요청이 거부되었습니다.");
    return j;
  }
  // 캐시 금지: 관리자가 끄는 즉시 다음 요청부터 거부되도록
  async function object(path) {
    const r = await fetch(CFG.url + "/storage/v1/object/authenticated/" + BUCKET + "/" + path, { headers: H, cache: "no-store" });
    if (!r.ok) { const e = new Error("열람할 수 없습니다."); e.denied = true; throw e; }
    return r.blob();
  }

  // ---------- 모의 모드(설정이 비었을 때, 화면 확인용) ----------
  const MK = "slides_mock_v1";
  function mload() {
    try { const d = JSON.parse(localStorage.getItem(MK)); if (d) return d; } catch (e) {}
    const d = { docs: [
      { id: "report", sort: 10, session: "활동 보고", name: "NIA", org: "한국지능정보사회진흥원", title: "2026 얼라이언스 활동 보고", pages: 6, ver: "m", has_file: false, file_name: "", can_view: true, can_download: false },
      { id: "park", sort: 20, session: "특별강연", name: "박채근", org: "피클", title: "한국형 에이전틱 AI의 골든타임", pages: 0, ver: "", has_file: false, file_name: "", can_view: false, can_download: false },
      { id: "yoo", sort: 50, session: "2026 사업 성과", name: "유시훈", org: "카카오", title: "AI 에이전트 마켓플레이스로 생태계를 잇다", pages: 5, ver: "m", has_file: true, file_name: "카카오_발표자료.pdf", can_view: true, can_download: true },
      { id: "lee-ch", sort: 60, session: "2026 사업 성과", name: "박창우", org: "솔트웨어", title: "제조 현장의 일하는 방식을 바꾸는 AI 에이전트 플랫폼", pages: 8, ver: "m", has_file: false, file_name: "", can_view: false, can_download: false }
    ] };
    msave(d); return d;
  }
  function msave(d) { try { localStorage.setItem(MK, JSON.stringify(d)); } catch (e) {} }
  function mockPage(doc, n) {
    const ext = window.SLIDES_MOCK_PAGES && window.SLIDES_MOCK_PAGES[doc.id];
    if (ext && ext[n - 1]) return fetch(ext[n - 1]).then(r => r.blob());
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1080;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 1920, 1080);
    g.fillStyle = "#1b1d3a"; g.font = "800 72px sans-serif"; g.fillText(doc.org + " 발표자료", 120, 220);
    g.fillStyle = "#666"; g.font = "500 44px sans-serif"; g.fillText(n + "쪽 · 미리보기용 샘플", 120, 310);
    return new Promise(r => c.toBlob(r, "image/png"));
  }

  const api = {
    LIVE,
    async list() {
      if (!LIVE) return mload().docs.slice().sort((a, b) => a.sort - b.sort);
      return rest("aac_docs?select=id,sort,session,name,org,title,ver,pages,has_file,file_name,can_view,can_download,updated_at&order=sort.asc,id.asc");
    },
    pageName(n) { return "p" + String(n).padStart(3, "0") + ".webp"; },
    async page(doc, n) {
      if (!LIVE) { if (!mload().docs.find(d => d.id === doc.id && d.can_view)) { const e = new Error("열람할 수 없습니다."); e.denied = true; throw e; } return mockPage(doc, n); }
      return object(doc.id + "/" + doc.ver + "/" + api.pageName(n));
    },
    async file(doc) {
      if (!LIVE) throw new Error("미리보기 모드에서는 내려받을 수 없습니다.");
      return object(doc.id + "/" + doc.ver + "/file.pdf");
    },

    // ---------- 관리자 ----------
    async adminCheck(pw) { if (!LIVE) { if (pw !== "1218") throw new Error("비밀번호가 맞지 않습니다."); return; } await rpc("aac_docs_check", { p_pw: pw }); },
    async adminSet(pw, id, view, download) {
      if (!LIVE) { const d = mload(); const x = d.docs.find(v => v.id === id); if (view !== null) x.can_view = view; if (download !== null) x.can_download = download; msave(d); return; }
      await rpc("aac_docs_admin_set", { p_pw: pw, p_id: id, p_view: view, p_download: download });
    },
    async adminUpsert(pw, o) {
      if (!LIVE) { const d = mload(); let x = d.docs.find(v => v.id === o.id); if (!x) { x = { id: o.id, ver: "", pages: 0, has_file: false, file_name: "", can_view: false, can_download: false }; d.docs.push(x); } Object.assign(x, o); msave(d); return; }
      await rpc("aac_docs_admin_upsert", { p_pw: pw, p_id: o.id, p_sort: o.sort, p_session: o.session, p_name: o.name, p_org: o.org, p_title: o.title });
    },
    async adminPw(pw, next) { if (!LIVE) return; await rpc("aac_docs_admin_pw", { p_pw: pw, p_new: next }); },
    // blobs: [{name:"p001.webp", blob, type}] , 마지막에 file.pdf 선택
    async adminUpload(pw, id, blobs, fileName, onProgress) {
      if (!LIVE) { const d = mload(); const x = d.docs.find(v => v.id === id); x.pages = blobs.filter(b => b.name !== "file.pdf").length; x.ver = "m"; x.has_file = blobs.some(b => b.name === "file.pdf"); x.file_name = fileName || ""; msave(d); return; }
      const s = await fn({ action: "sign", pw, id, files: blobs.map(b => b.name) });
      let done = 0;
      const queue = blobs.slice();
      async function worker() {
        while (queue.length) {
          const b = queue.shift(); const t = s.files[b.name];
          const r = await fetch(CFG.url + "/storage/v1/object/upload/sign/" + BUCKET + "/" + t.path + "?token=" + encodeURIComponent(t.token), {
            method: "PUT", headers: { "Content-Type": b.type }, body: b.blob
          });
          if (!r.ok) throw new Error(b.name + " 업로드 실패");
          done++; onProgress && onProgress(done, blobs.length);
        }
      }
      await Promise.all([worker(), worker(), worker(), worker()]);
      const pages = blobs.filter(b => b.name !== "file.pdf").length;
      await fn({ action: "publish", pw, id, ver: s.ver, pages, has_file: blobs.some(b => b.name === "file.pdf"), file_name: fileName || "" });
    },
    async adminClear(pw, id) {
      if (!LIVE) { const d = mload(); const x = d.docs.find(v => v.id === id); Object.assign(x, { ver: "", pages: 0, has_file: false, file_name: "" }); msave(d); return; }
      await fn({ action: "clear", pw, id });
    },

    // 보는 사람 구분용 접속번호(개인정보 아님)
    viewerId() {
      let v = null; try { v = localStorage.getItem("slides_vid"); } catch (e) {}
      if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(3)), x => x.toString(16).padStart(2, "0")).join("").toUpperCase(); try { localStorage.setItem("slides_vid", v); } catch (e) {} }
      return v;
    }
  };
  window.Slides = api;
})();
