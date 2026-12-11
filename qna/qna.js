/* 실시간 질의 공통 로직: 데이터 계층(Supabase REST/RPC 또는 모의 모드) + 유틸 */
(function () {
  const CFG = window.QNA_CONFIG || {};
  const LIVE = !!(CFG.url && CFG.key);

  // 세션·연사 (진행 순서)
  const SESSIONS = [
    { id: "talks", title: "특별강연", time: "13:40 ~ 14:40",
      speakers: [{ id: "park", time: "13:40 ~ 14:00", name: "박채근", org: "피클", title: "한국형 에이전틱 AI의 골든타임" }, { id: "lee-sh", time: "14:00 ~ 14:20", name: "이상현", org: "전 오픈AI", title: "에이전틱 AI, 세계는 지금" }, { id: "lee-mt", time: "14:20 ~ 14:40", name: "이문태", org: "LG AI연구원", title: "스스로 개선하는 AI 에이전트 기술 혁신" }] },
    { id: "results", title: "2026년 에이전틱 AI 사업 성과", short: "사업 성과", time: "15:00 ~ 16:00",
      speakers: [{ id: "yoo", time: "15:00 ~ 15:20", name: "유시훈", org: "카카오", title: "AI 에이전트 마켓플레이스로 생태계를 잇다" }, { id: "lee-ch", time: "15:20 ~ 15:40", name: "박창우", org: "솔트웨어", title: "제조 현장의 일하는 방식을 바꾸는 AI 에이전트 플랫폼" }, { id: "choi", time: "15:40 ~ 16:00", name: "최민호", org: "심심이", title: "개인정서 생활 지원을 위한 일상동행 에이전트" }] },
    { id: "preview", title: "2027년 에이전틱 AI Preview", short: "2027 Preview", time: "16:00 ~ 16:50",
      speakers: [{ id: "nia", name: "NIA", org: "한국지능정보사회진흥원" }, { id: "nipa", name: "NIPA", org: "정보통신산업진흥원" }, { id: "iitp", name: "IITP", org: "정보통신기획평가원" }, { id: "tta", name: "TTA", org: "한국정보통신기술협회" }] }
  ];

  // 기본 욕설·비속어 필터(서버 함수에도 같은 목록이 있음)
  const BAD = ["시발","씨발","ㅅㅂ","ㅆㅂ","병신","ㅂㅅ","좆","존나","ㅈㄴ","개새끼","새끼","미친놈","미친년","지랄","닥쳐","꺼져","fuck","shit","bitch"];
  function hasBad(s) {
    const t = s.toLowerCase().replace(/[\s.\-_*~!@#$%^&()]/g, "");
    return BAD.some(w => t.includes(w));
  }

  // 기기 식별값(공감 중복·도배 방지용, 개인정보 아님)
  function cid() {
    let v = null;
    try { v = localStorage.getItem("qna_cid"); } catch (e) {}
    if (!v) {
      v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, "");
      try { localStorage.setItem("qna_cid", v); } catch (e) {}
    }
    return v;
  }

  // ---------- Supabase ----------
  async function rest(path, opt = {}) {
    const r = await fetch(CFG.url + "/rest/v1/" + path, {
      ...opt,
      headers: { apikey: CFG.key, Authorization: "Bearer " + CFG.key, "Content-Type": "application/json", ...(opt.headers || {}) }
    });
    const txt = await r.text();
    const data = txt ? JSON.parse(txt) : null;
    if (!r.ok) throw new Error((data && (data.message || data.hint)) || "요청 실패");
    return data;
  }
  const rpc = (fn, args) => rest("rpc/" + fn, { method: "POST", body: JSON.stringify(args) });

  // ---------- 모의 모드(미리보기) ----------
  const MK = "qna_mock_v2";
  function mload() {
    try { const d = JSON.parse(localStorage.getItem(MK)); if (d) return d; } catch (e) {}
    const now = Date.now(), m = 60000;
    const d = {
      open: { talks: true, results: true, preview: true }, stage: {}, stageSp: {}, closedSp: {},
      q: [
        { id: "m1", session_id: "talks", body: "에이전트가 실제 업무를 대신 실행할 때 책임 소재는 어떻게 정리되고 있나요?", author: "", speaker: "lee-sh", status: "visible", created_at: now - 9 * m },
        { id: "m2", session_id: "talks", body: "국내 스타트업이 '실행 주도국' 전략에서 가장 먼저 집중해야 할 분야는 어디라고 보시나요?", author: "김OO", speaker: "park", status: "visible", created_at: now - 6 * m },
        { id: "m3", session_id: "talks", body: "스스로 개선하는 에이전트의 성능 평가는 어떤 지표로 하시나요?", author: "", speaker: "lee-mt", status: "answered", created_at: now - 4 * m },
        { id: "m4", session_id: "talks", body: "피클이 다음으로 준비 중인 서비스 방향이 궁금합니다.", author: "", speaker: "park", status: "visible", created_at: now - 1 * m }
      ]
    };
    msave(d); return d;
  }
  function msave(d) { try { localStorage.setItem(MK, JSON.stringify(d)); } catch (e) {} }

  // ---------- 공개 API ----------
  const api = {
    LIVE, SESSIONS, hasBad, cid,

    async sessionState() { // {talks:{open:true}, ...}
      if (!LIVE) { const d = mload(); const o = {}; SESSIONS.forEach(s => o[s.id] = { open: d.open[s.id] !== false, stage: (d.stage || {})[s.id] || null, speaker: (d.stageSp || {})[s.id] || null, closed: (d.closedSp || {})[s.id] || [] }); o.current = d.current || null; return o; }
      const rows = await rest("aac_sessions?select=id,is_open,stage_qid,stage_speaker,is_current,closed_speakers");
      const o = {}; rows.forEach(r => { o[r.id] = { open: r.is_open, stage: r.stage_qid, speaker: r.stage_speaker, closed: r.closed_speakers || [] }; if (r.is_current) o.current = r.id; }); return o;
    },

    async list(sessionId) { // 숨김 제외
      if (!LIVE) return mload().q.filter(x => x.session_id === sessionId && x.status !== "hidden");
      return rest("aac_questions?select=id,session_id,body,author,speaker,status,created_at&session_id=eq." + encodeURIComponent(sessionId) + "&order=created_at.desc&limit=500");
    },

    async listSince(sessionId, since) { // since 이후(포함) 새 질문만. 전송량 절감용
      if (!LIVE) return mload().q.filter(x => x.session_id === sessionId && x.status !== "hidden" && new Date(x.created_at) >= new Date(since));
      return rest("aac_questions?select=id,session_id,body,author,speaker,status,created_at&session_id=eq." + encodeURIComponent(sessionId) + "&created_at=gte." + encodeURIComponent(since) + "&order=created_at.desc&limit=500");
    },

    async submit(sessionId, body, author, speaker) {
      body = body.trim(); author = (author || "").trim();
      if (!speaker) throw new Error("질문할 연사를 먼저 선택해 주세요.");
      if (body.length < 5) throw new Error("질문을 5자 이상 입력해 주세요.");
      if (body.length > 300) throw new Error("질문은 300자 이내로 입력해 주세요.");
      if (hasBad(body) || hasBad(author)) throw new Error("부적절한 표현이 포함되어 있습니다.");
      if (!LIVE) {
        const d = mload();
        const last = +sessionStorage.getItem("qna_last") || 0;
        if (Date.now() - last < 30000) throw new Error("잠시 후 다시 등록해 주세요. (30초에 1건)");
        sessionStorage.setItem("qna_last", Date.now());
        if (d.open[sessionId] === false) throw new Error("이 세션은 질문 접수가 마감되었습니다.");
        if (((d.closedSp || {})[sessionId] || []).includes(speaker)) throw new Error("이 연사는 질문 접수가 마감되었습니다.");
        const q = { id: "m" + Date.now(), session_id: sessionId, body, author, speaker, status: "visible", created_at: Date.now() };
        d.q.push(q); msave(d); return q;
      }
      return rpc("aac_submit", { p_session: sessionId, p_body: body, p_author: author, p_speaker: speaker || "", p_cid: cid() });
    },


    // ----- 사회자 -----
    async adminList(pw, sessionId) {
      if (!LIVE) { if (pw !== "1218") throw new Error("비밀번호가 맞지 않습니다."); return mload().q.filter(x => x.session_id === sessionId); }
      return rpc("aac_admin_list", { p_pw: pw, p_session: sessionId });
    },
    async adminSet(pw, qid, status) { // visible | hidden | answered
      if (!LIVE) { const d = mload(); d.q.find(x => x.id === qid).status = status; msave(d); return true; }
      return rpc("aac_admin_set", { p_pw: pw, p_qid: qid, p_status: status });
    },
    async adminStage(pw, sessionId, speaker, qid) { // 무대 화면: 현재 세션·연사·크게 띄울 질문(null이면 목록)
      if (!LIVE) { const d = mload(); d.current = sessionId; d.stageSp = d.stageSp || {}; d.stageSp[sessionId] = speaker; d.stage[sessionId] = qid; msave(d); return true; }
      return rpc("aac_admin_stage", { p_pw: pw, p_session: sessionId, p_speaker: speaker, p_qid: qid });
    },
    async adminSpeakerOpen(pw, sessionId, speaker, open) { // 연사별 접수 열기/마감
      if (!LIVE) { const d = mload(); d.closedSp = d.closedSp || {}; const a = (d.closedSp[sessionId] || []).filter(x => x !== speaker); if (!open) a.push(speaker); d.closedSp[sessionId] = a; msave(d); return true; }
      return rpc("aac_admin_speaker_open", { p_pw: pw, p_session: sessionId, p_speaker: speaker, p_open: open });
    },
    async adminOpen(pw, sessionId, open) {
      if (!LIVE) { const d = mload(); d.open[sessionId] = open; msave(d); return true; }
      return rpc("aac_admin_open", { p_pw: pw, p_session: sessionId, p_open: open });
    }
  };

  // 연사 카드 안쪽(강연 제목이 있으면 제목 + 이름 / 소속)
  api.card = (s, extra) => s.title
    ? `<i class="tm">${api.esc(s.time || "")}</i><b class="tt">${api.esc(s.title)}</b><small>${api.esc(s.name)} / ${api.esc(s.org)}${extra || ""}</small>`
    : `<b>${api.esc(s.name)}</b><small>${api.esc(s.org)}${extra || ""}</small>`;
  // 유틸
  api.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  api.ago = t => {
    const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000);
    if (s < 60) return "방금";
    if (s < 3600) return Math.floor(s / 60) + "분 전";
    const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };
  // 화면이 보일 때만 주기 갱신
  api.poll = (fn, ms) => {
    let t = null;
    const tick = async () => { if (!document.hidden) { try { await fn(); } catch (e) { console.warn(e); } } t = setTimeout(tick, ms); };
    tick();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { clearTimeout(t); tick(); } });
  };
  window.QNA = api;
})();
