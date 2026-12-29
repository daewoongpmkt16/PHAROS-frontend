/* 품목별 상세·평가 — 화면설계서 4장 D1~D6(2026-12-23 개정: D2 허가정보 · D4 임상시험 추가 · D6 도입 전 확인은 목록 아래)
   왼쪽 후보 목록(점수순) · 오른쪽 임상·허가정보 / 국내 제품과 비교 / 세부 평가(수정·이력) / 도입 전 확인.
   원자료: 'PHAROS 원본 기록'(수집한 항목 전체)과 공식 원문 링크를 함께 둠. 제외된 품목도 목록에서 볼 수 있음. */
(function () {
  const { $, $$, esc, n, fmtTs, today, qs } = UI;
  const ST = { cand: "차별화 후보", check: "확인 필요", same: "국내와 같은 제품(제외)", rights: "판권 계약(제외)" };
  const S = { per: qs().get("p") || "30", show: qs().get("show") || "cand", k: qs().get("k") || "", q: "" };
  let R = null, role = "viewer", user = null;

  const gradeChip = (c) => c.status === "cand" ? `<span class="gr g${esc(c.g)}">${esc(c.g)}</span>` : `<span class="gr gx">${c.status === "same" ? "–" : "?"}</span>`;
  const stOf = (c) => (c.rightsTaken ? "rights" : c.status);

  function list() {
    const from = S.per === "today" ? R.to : SELECT.addD(R.to, S.per === "7" ? -6 : -29);
    let xs = R.cands.filter((c) => c.firstSeen >= from);
    if (S.show !== "all") xs = xs.filter((c) => (S.show === "cand" ? stOf(c) === "cand" || stOf(c) === "check" : stOf(c) === S.show));
    if (S.q) { const q = S.q.toLowerCase(); xs = xs.filter((c) => [c.name, c.title, c.indication, c.company, c.type].join(" ").toLowerCase().includes(q)); }
    const rank = { cand: 0, check: 1, rights: 2, same: 3 };
    return xs.sort((a, b) => rank[stOf(a)] - rank[stOf(b)] || (b.total || 0) - (a.total || 0) || String(b.day).localeCompare(String(a.day)));
  }

  function drawList() {
    const xs = list();
    if (!xs.find((c) => c.key === S.k)) S.k = xs[0] ? xs[0].key : "";
    $("#d1").innerHTML = `<div class="listhead nb"><h2>${esc(ST[S.show] || "전체")} ${n(xs.length)}건</h2><span class="small">품목명을 누르면 오른쪽에 상세 내용이 나옵니다</span></div>
      <table class="tbl xl"><thead><tr><th>등급</th><th>품목</th><th>차별화 유형</th><th>국가</th><th class="r">점수</th></tr></thead><tbody>
      ${xs.map((c) => `<tr data-k="${esc(c.key)}" class="${c.key === S.k ? "sel" : ""}"><td>${gradeChip(c)}</td>
        <td><b class="lk">${esc(c.name)}</b><div class="small">${esc(String(c.indication || c.title || "").slice(0, 60))}</div></td>
        <td>${esc(c.type || (c.status === "same" ? "국내와 같음" : c.tentative ? c.tentative + "(잠정)" : "확인 필요"))}</td>
        <td class="nw">${esc(c.countryKo)}</td><td class="r num">${c.status === "cand" ? `${esc(c.total)}점` : "-"}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">해당하는 품목이 없습니다.</td></tr>`}
      </tbody></table>
      <p class="small">${esc(R.cfg.grades.map((g) => `${g.g} ${g.min}점 이상 ${g.l}`).join(", "))} · 항목별 ${esc(Object.entries(R.cfg.levels).reverse().map(([k, v]) => `${v} ${k}점`).join(", "))}</p>`;
    $$("#d1 tr[data-k]").forEach((tr) => tr.addEventListener("click", () => { S.k = tr.dataset.k; sync(); drawList(); drawDetail(); }));
  }

  /* D3 국내 비교: 다른 항목만 강조 */
  const saltTxt = (xs) => [...new Set((xs || []).filter((x) => !/hydrate|anhydrous/.test(x)))].join(", ");   // 수화물 표기 차이는 같은 염으로 봄
  function compare(c) {
    const k = c.closest;
    const rows = [
      ["제형·함량", k ? [k.formCat || "미상", k.strengths.slice(0, 4).join(", ")].filter(Boolean).join(" · ") : null,
        [c.n.form || "미상", c.n.strengths.slice(0, 4).join(", ")].filter(Boolean).join(" · ")],
      ["용법", k && k.freq ? `1일 ${k.freq}회` : null, c.n.freq ? `1일 ${c.n.freq}회` : null],
      ["염", k ? (saltTxt(k.salts) || "없음") : null, saltTxt(c.n.salts) || (c.n.ings.length ? "없음" : null)],
      ["성분", k ? k.bases.join(" + ") : null, c.n.bases.join(" + ") || null],
    ];
    const v = (x) => (x == null ? `<span class="muted">확인 전</span>` : esc(x));
    return `<h3>국내 제품과 비교 <span class="small">D3</span></h3>
      ${k ? `<div class="small">비교 대상: <b>${esc(k.title)}</b>${esc([k.company, k.permit_date && "허가 " + k.permit_date].filter(Boolean).map((x) => " · " + x).join(""))}</div>`
          : `<div class="small">${esc(c.type === "국내 미도입 성분" ? "같은 성분의 국내 허가 품목이 없습니다." : c.check || "비교할 국내 품목이 없습니다.")}</div>`}
      <table class="tbl cmpt"><thead><tr><th>항목</th><th>국내 제품</th><th>이 제품</th></tr></thead><tbody>
      ${rows.map(([l, a, b]) => `<tr class="${a != null && b != null && a !== b ? "diff" : ""}"><td>${esc(l)}</td><td>${v(a)}</td><td>${v(b)}</td></tr>`).join("")}</tbody></table>
      ${c.kr.length ? `<details><summary class="small">같은 성분이 든 국내 허가 품목 ${n(c.kr.length)}개</summary><ul class="small plain">${c.kr.slice(0, 30).map((x) =>
        `<li>${esc(x.title)} · ${esc(x.formCat || "-")} · ${esc(x.strengths.join(", ") || "-")} · ${esc(x.company || "")} <span class="muted">${esc(x.status || "")}</span></li>`).join("")}</ul>
        <a class="small" href="records.html?c=KR&source=kr_mfds_permit&q=${encodeURIComponent(c.n.bases[0] || "")}">식약처 허가정보 원자료에서 보기 ↗</a></details>` : ""}
      ${c.krCt && c.krCt.length ? `<details open><summary class="small"><b>국내 임상시험 계획 승인(식약처) ${n(c.krCt.length)}건</b> — 국내 허가는 없지만 국내에서 개발 중</summary><ul class="small plain">${c.krCt.slice(0, 10).map((x) =>
        `<li>${esc(x.permit_date || "-")} · ${esc(x.phase || "단계 미상")} · ${esc(String(x.title || "").slice(0, 60))} · ${esc(x.company || "")}</li>`).join("")}</ul></details>` : ""}
      ${c.notes.length ? `<div class="small mt8">판정 근거: ${esc(c.notes.join(" · "))}</div>` : ""}
      ${c.check ? `<div class="needfix block">확인 필요: ${esc(c.check)}</div>` : ""}`;
  }

  function evalBlock(c) {
    if (c.status !== "cand") return `<h3>세부 평가 <span class="small">D5</span></h3><div class="small">${c.status === "same" ? "국내와 같은 제품이라 평가하지 않습니다." : "비교 정보가 부족해 아직 점수를 매기지 않습니다(확인 후 평가)."}</div>`;
    const cfg = R.cfg;
    return `<div class="listhead nb"><h3>세부 평가 <span class="small">D5 · ${c.auto ? "자동 초안" : "담당자 평가"}</span></h3><span class="grow"></span>
        <span>합계 <b class="big">${esc(c.total)}점</b> ${gradeChip(c)}</span></div>
      ${cfg.items.map((it) => { const v = +c.s[it.k] || 0; return `<div class="sc"><b>${esc(it.l)}</b><div class="bar"><i data-w="${(v / 3) * 100}"></i></div>
        <span class="lv">${esc(cfg.levels[v] || "-")} ${v}점</span><span class="small">${esc(c.reasons[it.k] || "")}</span></div>`; }).join("")}
      ${c.marketFlag ? `<div class="small"><span class="tag t-wait">${esc(c.marketFlag)}</span> 시장성만으로 탈락시키지 않습니다(보통으로 계산해 A면 우선 검토에 포함).</div>` : ""}`;
  }

  function checkBlock(c) {
    const rv = c.review || {};
    const v = (x) => (x ? esc(x) : `<span class="muted">확인 전</span>`);
    return `<h3>도입 전 확인 <span class="small">D6</span></h3>
      <div class="ck"><div><span class="small">한국 판권</span><b>${v(rv.rights)}</b></div><div><span class="small">국내 특허</span><b>${v(rv.patent)}</b></div>
        <div><span class="small">팀 기존 검토 이력</span><b>${v(rv.history)}</b></div></div>
      ${rv.updated_at ? `<div class="small mt8">마지막 수정 ${esc(fmtTs(rv.updated_at).slice(0, 16))} · ${esc(rv.updated_by || "")}</div>` : ""}`;
  }

  function editForm(c) {
    const rv = c.review || {}, s = (rv.scores || {}), rs = (rv.reasons || {});
    const sel = (k) => `<select id="e_${k}"><option value="">자동(${esc(c.s ? c.s[k] : "-")})</option>${[3, 2, 1].map((x) => `<option value="${x}" ${+s[k] === x ? "selected" : ""}>${esc(R.cfg.levels[x])} ${x}점</option>`).join("")}</select>`;
    return `<details class="card" id="edit"><summary><b>평가·확인 내용 입력·수정</b> <span class="small">자동 점수는 초안입니다. 저장하면 수정자와 이유가 남습니다.</span></summary>
      <div class="eform">
        ${R.cfg.items.map((it) => `<label>${esc(it.l)}</label>${sel(it.k)}<input id="r_${it.k}" placeholder="근거 한 줄" value="${esc(rs[it.k] || "")}">`).join("")}
        <label>한국 판권</label><select id="e_rights">${["", "미계약", "계약됨", "확인 전"].map((x) => `<option ${rv.rights === x ? "selected" : ""} value="${x}">${x || "선택 안 함"}</option>`).join("")}</select><span class="small">‘계약됨’이면 우선 검토에서 제외</span>
        <label>국내 특허</label><input id="e_patent" class="w2" value="${esc(rv.patent || "")}" placeholder="예: 물질특허 2031-05 만료">
        <label>팀 기존 검토 이력</label><input id="e_history" class="w2" value="${esc(rv.history || "")}" placeholder="예: 2024 검토 후 보류(시장성)">
        <label>잠재 시장성</label><input id="e_market" class="w2" value="${esc(rv.market_text || "")}" placeholder="예: 1,200억원(국내 COPD 치료제, ○○ 자료)">
        <label>한 줄 소개</label><input id="e_summary" class="w2" value="${esc(rv.summary || "")}" placeholder="비우면 자동 문구">
        <label>다음 확인</label><input id="e_next" class="w2" value="${esc(rv.next_step || "")}" placeholder="예: 판권·특허 확인">
        <label>수정 이유 *</label><input id="e_why" class="w2" placeholder="필수">
      </div>
      <button class="btn pri" id="esave">저장</button> <span id="emsg" class="small"></span>
      <div id="elog" class="mt8"></div></details>`;
  }

  async function save(c) {
    const why = $("#e_why").value.trim(), msg = $("#emsg");
    if (!why) { msg.textContent = "수정 이유를 적어 주세요."; return; }
    const scores = {}, reasons = {};
    R.cfg.items.forEach((it) => { const v = $("#e_" + it.k).value; if (v) scores[it.k] = +v; const t = $("#r_" + it.k).value.trim(); if (t) reasons[it.k] = t; });
    const row = { cand_key: c.key, title: c.name, scores: Object.keys(scores).length ? scores : null, reasons: Object.keys(reasons).length ? reasons : null,
      rights: $("#e_rights").value || null, patent: $("#e_patent").value.trim() || null, history: $("#e_history").value.trim() || null,
      market_text: $("#e_market").value.trim() || null, summary: $("#e_summary").value.trim() || null, next_step: $("#e_next").value.trim() || null };
    try {
      await API.saveReview(row, c.review, why, user ? user.email : "");
      msg.textContent = "저장했습니다. 다시 계산합니다…";
      await load();
    } catch (e) { msg.textContent = "저장 실패: " + e.message + (/relation|does not exist|schema cache/i.test(e.message) ? " (105번 SQL 필요)" : ""); }
  }

  function drawDetail() {
    const c = R.cands.find((x) => x.key === S.k), el = $("#dd");
    if (!c) { el.innerHTML = `<div class="card empty">왼쪽에서 품목을 고르세요.</div>`; if ($("#d6")) $("#d6").innerHTML = ""; return; }
    const r = c.r;
    const org = UI.srcOrg(r.source_id), src = UI.srcName(r.source_id);
    const d0 = r.data || {};
    const permNo = r.approval_no || d0["허가번호"] || d0["번호"] || d0["승인일(번호)"] || d0["등록번호"] || d0["Registration number"] || d0["품목기준코드"] || r.accept_no;
    el.innerHTML = `<div class="card dhead">${gradeChip(c)}<div><h2>${esc(c.name)} ${esc(c.n.form || "")}</h2>
        <div class="small">${esc([c.indication && String(c.indication).slice(0, 80), c.type || ST[stOf(c)]].filter(Boolean).join(", "))}</div></div>
        <span class="grow"></span><div class="r"><span class="small">다음 확인</span><b>${esc((c.review && c.review.next_step) || "판권·특허 확인")}</b></div></div>
      <div class="dgrid"><div class="card"><h3>허가정보 <span class="small">D2</span></h3><dl class="dkv">
          <dt>허가기관</dt><dd>${esc(org)} · ${esc(src)}</dd><dt>허가일</dt><dd>${esc(c.day || "-")} <span class="small">(PHAROS 최초 확인 ${esc(c.firstSeen)})</span></dd>
          <dt>개발사</dt><dd>${esc(c.company || "-")}</dd><dt>적응증</dt><dd>${esc(c.indication || "-")}</dd>
          <dt>제품명</dt><dd>${esc(r.title || "-")}</dd><dt>허가번호</dt><dd>${esc(permNo || "확인 전")}</dd>
          <dt>공식 원문</dt><dd>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">원문 열기 ↗</a>` : "-"}</dd></dl>
          <button class="btn" id="raw">PHAROS 원본 기록(수집 항목 전체) 보기</button>
          ${c.records.length > 1 ? `<div class="small mt8">같은 품목 기록 ${c.records.length}건: ${c.records.map((x, i) => `<a href="#" data-i="${i}" class="rawi">${esc(UI.srcName(x.source_id))}</a>`).join(" · ")}</div>` : ""}</div>
        <div class="card">${compare(c)}</div></div>
      <div class="card" id="d4"><h3>임상시험 <span class="small">D4</span></h3><div class="loading">같은 성분의 임상시험을 찾는 중…</div></div>
      <div class="card">${evalBlock(c)}</div>
      ${editForm(c)}`;
    const d6 = $("#d6"); if (d6) d6.innerHTML = `${checkBlock(c).replace("<h3>도입 전 확인", `<h3>${esc(c.name)} 도입 전 확인`)}`;
    UI.applyWidths(el);
    trials(c);
    const full = async (x) => { const f = await API.recordById(x.id); UI.openDetail(f || x); };   // 계산엔 가벼운 기록, 원본 보기는 전체를 새로 읽음
    $("#raw").addEventListener("click", () => full(r));
    $$(".rawi", el).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); full(c.records[+a.dataset.i]); }));
    $("#esave").addEventListener("click", () => save(c));
    $("#edit").addEventListener("toggle", async (e) => {
      if (!e.target.open) return;
      try { const log = await API.reviewLog(c.key);
        $("#elog").innerHTML = log.length ? `<div class="small"><b>수정 이력</b><ul class="plain">${log.map((x) => `<li>${esc(fmtTs(x.edited_at).slice(0, 16))} · ${esc(x.editor || "")} · ${esc(x.reason || "")}</li>`).join("")}</ul></div>` : "";
      } catch (er) { /* 표 없음 */ }
    });
  }

  /* D4 임상시험: 같은 성분(다른 이름 포함)의 임상시험 — 단계 · 대상과 기간 · 비교 대상 · 주요 결과(결과 미공개 표시) */
  const PHR = { P4: 4, P3: 3, "P2/3": 3, P2: 2, "P1/2": 1, P1: 1 };
  async function trials(c) {
    const box = $("#d4"); if (!box) return;
    const base = c.n.bases[0];
    if (!base) { box.innerHTML = `<h3>임상시험 <span class="small">D4</span></h3><div class="small">영문 성분명이 없어 임상시험을 찾지 못했습니다.</div>`; return; }
    try {
      const seen = new Set(), hits = [];
      for (const part of await Promise.all(SELECT.variants(base).map((v) => API.drugLookup(v))))
        for (const x of part) if (!seen.has(x.id) && (x.event_type === "TRIAL" || x.event_type === "IND") && x.phase) { seen.add(x.id); hits.push(x); }
      hits.sort((a, b) => (PHR[b.phase] || 0) - (PHR[a.phase] || 0) || String(b.official_date || "").localeCompare(String(a.official_date || "")));
      const rows = hits.length ? await API.recordsByIds(hits.slice(0, 8).map((x) => x.id)) : [];
      rows.sort((a, b) => (PHR[b.phase] || 0) - (PHR[a.phase] || 0) || String(b.official_date || "").localeCompare(String(a.official_date || "")));
      if ($("#d4") !== box || S.k !== c.key) return;               // 그사이 다른 품목을 골랐으면 그리지 않음
      const d = (r, ...ks) => { for (const k of ks) { const v = (r.data || {})[k]; if (v != null && v !== "" && !(Array.isArray(v) && !v.length)) return v; } return null; };
      const who = (r) => {
        const dz = d(r, "대상 질환", "적응증") || r.indication; const nn = d(r, "목표 대상자 수", "대상자 수", "인도 대상자 수");
        const st = d(r, "시작일"), en = d(r, "주요 종료일", "종료일");
        return [Array.isArray(dz) ? dz.slice(0, 2).join(", ") : dz, nn ? `${nn}명` : null, st || en ? `${st || "?"} ~ ${en || "?"}` : null].filter(Boolean).join(", ") || "확인 전";
      };
      const comp = (r) => {
        const kr = d(r, "대조약"); if (kr) return kr;
        const ints = d(r, "중재") || [];
        if (!Array.isArray(ints) || !ints.length) return d(r, "위약 사용") === "Y" ? "위약" : "확인 전";
        const mine = SELECT.variants(base).concat(base);
        const others = ints.filter((i) => !mine.some((m) => String(i["이름"] || "").toLowerCase().includes(m)));
        if (!others.length) return "없음(단일군)";
        return others.map((i) => (/PLACEBO/i.test(i["구분"] || "") || /placebo/i.test(i["이름"] || "") ? "위약" : i["이름"])).filter((x, k, a) => a.indexOf(x) === k).slice(0, 3).join(", ");
      };
      const result = (r) => {
        if (d(r, "결과 공개")) return `결과 공개(${esc(d(r, "결과 최초 게시일") || "")}) ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">원문 결과 보기 ↗</a>` : ""}`;
        const ev = d(r, "1차 평가변수");
        return `<span class="muted">결과 미공개</span>${ev ? `<div class="small">1차 평가변수: ${esc(String(ev).slice(0, 80))}</div>` : ""}`;
      };
      box.innerHTML = `<h3>임상시험 <span class="small">D4 · 같은 성분(${esc(SELECT.variants(base).join(", "))}) ${n(hits.length)}건 중 단계 높은 순 ${n(rows.length)}건</span></h3>
        ${rows.length ? `<table class="trt"><thead><tr><th>단계</th><th>대상과 기간</th><th>비교 대상</th><th>주요 결과</th></tr></thead><tbody>
        ${rows.map((r) => `<tr data-id="${r.id}"><td class="nw"><b>${esc(UI.PH[r.phase] || r.phase)}</b><div class="small">${esc(UI.cName((UI.SOURCES.find((x) => x.id === r.source_id) || {}).country || ""))} · ${esc(UI.srcName(r.source_id))}</div></td>
          <td>${esc(who(r))}<div class="small">${esc(String(r.title_en || r.title || "").slice(0, 70))}</div></td><td>${esc(comp(r))}</td><td>${result(r)}</td></tr>`).join("")}</tbody></table>
          <p class="small">주요 결과는 ClinicalTrials.gov 결과 공개 여부와 원문 링크까지 보여 줍니다(결과 수치 요약은 아직 수집하지 않음). 행을 누르면 원본 기록 전체.</p>`
          : `<div class="small">PHAROS가 모은 자료에서 같은 성분의 임상시험을 찾지 못했습니다.</div>`}`;
      $$("#d4 tr[data-id]").forEach((tr) => tr.addEventListener("click", (e) => { if (e.target.tagName === "A") return; const x = rows.find((y) => y.id === +tr.dataset.id); if (x) UI.openDetail(x); }));
    } catch (e) {
      box.innerHTML = `<h3>임상시험 <span class="small">D4</span></h3><div class="needfix block">${esc(/function|does not exist|schema cache/i.test(e.message) ? "111번 SQL 이 필요합니다. " : "")}${esc(e.message)}</div>`;
    }
  }

  function cfgPanel() {
    if (role !== "admin") return "";
    return `<details class="card"><summary><b>평가 설정(관리자)</b> <span class="small">항목·배점·등급 구간을 코드가 아닌 설정값으로 관리합니다</span></summary>
      <textarea id="cfg" class="cfgta" spellcheck="false">${esc(JSON.stringify(Object.fromEntries(Object.entries(R.cfg).filter(([k]) => !k.startsWith("_"))), null, 2))}</textarea>
      <button class="btn pri" id="cfgsave">설정 저장</button> <button class="btn" id="cfgreset">기본값(설계서 임시안)으로</button> <span id="cfgmsg" class="small"></span></details>`;
  }

  const sync = () => { const p = new URLSearchParams(); if (S.per !== "30") p.set("p", S.per); if (S.show !== "cand") p.set("show", S.show); if (S.k) p.set("k", S.k);
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "")); };

  async function load() {
    R = await SELECT.run({ to: today() });
    const main = $("#main");
    main.innerHTML = SELECT.head("e", today()) + `
      ${R.krErr ? `<div class="needfix block">국내 허가 품목 비교 실패: ${esc(R.krErr.message || R.krErr)}</div>` : R.coverage < R.cfg.krCoverageMin ? `<div class="needfix block">식약처 허가정보 적재 중(${Math.round(R.coverage * 100)}%) — 국내에 없는 것으로 보이는 성분은 '확인 필요(잠정)'로 둡니다.</div>` : ""}
      <div class="bar"><div class="seg" id="per">${[["today", "오늘"], ["7", "최근 7일"], ["30", "최근 30일"]].map(([k, l]) => `<button data-k="${k}" class="${S.per === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <select id="show">${[["cand", "차별화 후보·확인 필요"], ["check", "확인 필요만"], ["same", "국내와 같은 제품(제외)"], ["rights", "판권 계약(제외)"], ["all", "전체(신규 허가 모두)"]].map(([k, l]) => `<option value="${k}" ${S.show === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <input type="search" id="q" placeholder="성분·제품명·적응증·회사" value="${esc(S.q)}"></div>
      <div class="xgrid"><div><div class="card" id="d1"></div><div class="card" id="d6"></div></div><div id="dd"></div></div>${cfgPanel()}`;
    $$("#per button").forEach((b) => b.addEventListener("click", () => { S.per = b.dataset.k; $$("#per button").forEach((x) => x.classList.toggle("on", x === b)); sync(); drawList(); drawDetail(); }));
    $("#show").addEventListener("change", (e) => { S.show = e.target.value; sync(); drawList(); drawDetail(); });
    $("#q").addEventListener("input", (e) => { S.q = e.target.value; drawList(); drawDetail(); });
    if ($("#cfgsave")) {
      $("#cfgsave").addEventListener("click", async () => {
        try { const v = JSON.parse($("#cfg").value); await API.saveEvalConfig(v, user ? user.email : ""); $("#cfgmsg").textContent = "저장했습니다. 다시 계산합니다…"; await load(); }
        catch (e) { $("#cfgmsg").textContent = "저장 실패: " + e.message; }
      });
      $("#cfgreset").addEventListener("click", () => { $("#cfg").value = JSON.stringify(SELECT.DEFAULT_CONFIG, null, 2); });
    }
    drawList(); drawDetail(); sync();
  }

  UI.boot("eval", async (main, ctx) => {
    role = ctx.role; user = ctx.user;
    main.innerHTML = SELECT.head("e", today()) + `<div class="loading">해외 신규 허가와 국내 허가 품목을 비교하는 중…</div>`;
    if (API.mode === "demo") { main.innerHTML += `<div class="notice">샘플 모드에서는 계산하지 않습니다.</div>`; return; }
    await load();
  });
})();
