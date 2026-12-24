/* 7. 수집·검증 현황 — 날짜별 출처 실행(회차) 현황, 기간 합계, 화면에서 수집 실행, 진행 상황 (한국 시간)
   조건(보기·날짜·나라)은 주소에 남아 새로고침·공유해도 그대로 보입니다. */
(function () {
  const { $, $$, esc, n, fmtTs, addDays, today, qs, ST, fail, applyWidths } = UI;
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  const COUNTRY = { CN: "중국", IN: "인도", IL: "이스라엘", KR: "국내" };
  const RUN_TARGETS = [
    ["이스라엘", [["il", "이스라엘 전체 (MOH·의약품 DB·임상)"], ["il_idr", "의약품 DB (목록·상세·성분·설명서)"],
                 ["il_trial", "임상 (MyTrial·ClinicalTrials.gov)"], ["il_moh", "MOH 공시 (신규 허가·심사 중 성분)"]]],
    ["인도", [["in", "인도 전체 (CDSCO 공시 13개 메뉴·임상)"], ["in_cdsco", "CDSCO 공시 (CT 승인·SEC·신규 허가·바이오·심사 대기)"],
             ["in_trial", "임상 (ClinicalTrials.gov 인도)"]]],
    ["중국", [["cn", "중국 전체 (NMPA·CDE·목록집·임상)"], ["nmpa", "NMPA 송달정보·의약품 DB"], ["cde", "CDE 정보공개"],
             ["catalog", "CDE 목록집"], ["ctr", "임상시험 등록 플랫폼"], ["cn_ctgov", "임상 (ClinicalTrials.gov 중국)"], ["cn_disc", "상장사 공시 (임상 승인·허가)"]]],
    ["국내", [["kr_mfds", "식약처 허가정보·임상 승인 (공공데이터포털 API)"]]],
  ];
  const WF = { "collect-il.yml": "이스라엘 수집", "collect-in.yml": "인도 수집", "collect-daily.yml": "중국 수집", "collect-manual.yml": "출처별 수집", "collect-kr.yml": "국내 수집", "import-files.yml": "올린 파일 처리" };
  const EVT = { schedule: "자동", workflow_dispatch: "화면·버튼", push: "코드 반영" };

  const S = { view: qs().get("view") || "day", day: qs().get("day") || today(), c: qs().get("c") || UI.getCountry(), open: new Set() };
  let role = "viewer", progTimer = null, lastActive = 0;

  const kstWd = (d) => WD[new Date(Date.parse(d + "T12:00:00+09:00")).getUTCDay()];
  const label = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}(${kstWd(d)})`;
  const hm = (ts) => (ts ? fmtTs(ts).slice(11, 16) : "");
  const dur = (a, b) => { if (!a || !b) return ""; const s = Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000)); return s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`; };
  const sync = () => { const p = new URLSearchParams(); if (S.view !== "day") p.set("view", S.view); if (S.day !== today()) p.set("day", S.day); if (S.c !== "all") p.set("c", S.c);
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "")); };
  // 자동 수집 불가 출처(enabled = false)는 나라 안에서 맨 아래로
  const srcs = () => UI.SOURCES.filter((s) => S.c === "all" || s.country === S.c).slice()
    .sort((a, b) => (a.enabled === false) - (b.enabled === false) || (a.sort_order || 0) - (b.sort_order || 0));
  const isOk = (st) => st === "success" || st === "partial";

  /* ---------------- 틀 ---------------- */
  async function render(main, ctx) {
    role = ctx.role;
    main.innerHTML = `
      <div class="pagehead"><div><h1>수집·검증 현황</h1>
        <p class="sub">날짜마다 출처별로 언제 몇 번(회차) 돌았고 성공했는지, 실패했다면 왜인지 봅니다 (한국 시간). 로그인·CAPTCHA·봇 확인 화면은 우회하지 않고 ‘접속 차단’으로 기록합니다.</p></div>
        <div class="seg" id="seg">${[["day", "일자별"], ["7", "최근 7일 합계"], ["30", "최근 30일 합계"]].map(([k, l]) => `<button data-k="${k}" class="${S.view === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="card sched">
        <div class="ic">⏱</div>
        <div><b>수집 자동 실행</b><div class="small">GitHub 서버 · 예약 실행은 몇 분 늦어질 수 있음</div></div>
        <div class="it"><div class="small">중국 · 인도 · 이스라엘</div><span class="big">4시간마다</span> <span class="small">매일 08 · 12 · 16 · 20 · 00 · 04시</span> <span class="onp">켜짐</span></div>
        <div class="it small grow">수집 범위: 출처마다 <b>마지막 수집일(포함)~지금</b>. 이미 있는 자료는 다시 저장하지 않고, 내용이 바뀐 자료만 업데이트합니다.</div>
      </div>
      ${role === "admin" ? `<div class="card" id="runPanel"></div>` : ""}
      ${role === "admin" && API.uploadImport ? `<div class="card" id="impPanel"></div>` : ""}
      <div class="card" id="prog"><div class="loading">진행 상황 확인 중…</div></div>
      <div id="view"></div>
      <details class="card more"><summary>출처 상세 정보 · 항목 채움률</summary><div id="srcInfo"><div class="loading">불러오는 중…</div></div></details>`;
    $$("#seg button", main).forEach((b) => b.addEventListener("click", () => { S.view = b.dataset.k; $$("#seg button").forEach((x) => x.classList.toggle("on", x === b)); sync(); drawView(); }));
    if (role === "admin") drawRunPanel();
    if (role === "admin" && API.uploadImport) drawImportPanel();
    drawProgress();
    drawView();
    $(".more", main).addEventListener("toggle", (e) => { if (e.target.open && !e.target.dataset.done) { e.target.dataset.done = 1; drawSrcInfo(); } }, { once: false });
  }

  function countryChips() {
    return `<div class="tabs mb0" id="cc">${[["all", "전체"], ["CN", "중국"], ["IN", "인도"], ["IL", "이스라엘"], ["KR", "국내"]].map(([k, l]) => `<button data-k="${k}" class="${S.c === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  }
  function bindChips(el, again) { $$("#cc button", el).forEach((b) => b.addEventListener("click", () => { S.c = b.dataset.k; UI.setCountry(S.c); sync(); again(); })); }

  /* ---------------- 일자별 ---------------- */
  async function drawView() { const v = $("#view"); v.innerHTML = `<div class="loading">불러오는 중…</div>`; try { S.view === "day" ? await drawDay(v) : await drawRange(v, +S.view); } catch (e) { v.innerHTML = ""; fail(v, e); } }

  async function drawDay(v) {
    const end = S.day > addDays(today(), -3) ? today() : addDays(S.day, 3);
    const from = addDays(end, -6);
    const [days, runs] = await Promise.all([API.runDays(from, end), API.runsOn(S.day)]);
    const dm = Object.fromEntries((days || []).map((d) => [d.day, d]));
    const dot = (d) => !d || !d.runs ? "none" : d.failed_last > 0 ? "bad" : d.failed_runs > 0 ? "warn" : "ok";
    const strip = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => `<button class="day ${d === S.day ? "on" : ""}" data-d="${d}">
        <b>${esc(label(d))}</b><span class="dot dot-${dot(dm[d])}"></span><small>${dm[d] ? `신규 ${n(dm[d].new_sum)}` : "기록 없음"}</small></button>`).join("");

    const mine = new Set(srcs().map((s) => s.id));
    const rs = runs.filter((r) => mine.has(r.source_id));
    const by = {}; rs.forEach((r) => (by[r.source_id] = by[r.source_id] || []).push(r));
    const last = (id) => (by[id] || [])[by[id].length - 1];
    const failedNow = Object.keys(by).filter((id) => last(id).status === "failed");
    const blockedNow = Object.keys(by).filter((id) => last(id).status === "blocked");
    const newSum = rs.reduce((a, r) => a + (r.new_count || 0), 0), chgSum = rs.reduce((a, r) => a + (r.changed_count || 0), 0);

    v.innerHTML = `
      <div class="card">
        <div class="days"><button class="navb" id="prev" aria-label="이전 7일">‹</button>${strip}
          <button class="navb" id="next" aria-label="다음 7일" ${end >= today() ? "disabled" : ""}>›</button>
          <input type="date" id="pick" value="${esc(S.day)}" max="${esc(today())}"></div>
        <div class="legend"><span><i class="dot-ok"></i>모두 정상</span><span><i class="dot-warn"></i>실패가 있었지만 다시 정상</span>
          <span><i class="dot-bad"></i>확인이 필요한 실패</span><span><i class="dot-none"></i>기록 없음</span>
          <span class="small">※ ‘접속 차단’(우회하지 않음)은 실패로 세지 않습니다</span></div>
      </div>
      <div class="k4">
        <div class="box"><div class="l">출처</div><div class="v">${n(Object.keys(by).length)}곳</div><div class="s">${esc(label(S.day))} 수집한 곳 / 전체 ${n(mine.size)}곳</div></div>
        <div class="box"><div class="l">실행</div><div class="v">${n(rs.length)}회차</div><div class="s">출처별 회차를 더한 수</div></div>
        <div class="box"><div class="l">새로 모은 정보</div><div class="v">${n(newSum)}건</div><div class="s">변경 ${n(chgSum)}건</div></div>
        <div class="box"><div class="l">실패</div><div class="v ${failedNow.length ? "bad" : ""}">${failedNow.length ? n(failedNow.length) + "곳" : "없음"}</div>
          <div class="s">${failedNow.length ? "마지막 실행이 실패한 출처" : "모든 실행 정상"}${blockedNow.length ? ` · 접속 차단 ${blockedNow.length}곳` : ""}</div></div>
      </div>
      <div class="card p0">
        <div class="listhead"><h2>${esc(label(S.day))} 출처별 실행</h2><span class="small">줄을 누르면 회차별 결과와 실패 내용을 봅니다</span>${countryChips()}</div>
        <div id="rows">${(() => { const all = srcs(); const on = all.filter((s) => s.enabled !== false), off = all.filter((s) => s.enabled === false);
          return (on.map((s) => srcRow(s, by[s.id] || [])).join("")
            + (off.length ? `<div class="offhead">자동 수집 불가 ${off.length}곳 <span class="small">— 사유와 대체 출처</span></div>` + off.map((s) => srcRow(s, [])).join("") : ""))
            || '<div class="empty">출처가 없습니다.</div>'; })()}</div>
      </div>`;
    $$(".day", v).forEach((b) => b.addEventListener("click", () => { S.day = b.dataset.d; S.open.clear(); sync(); drawView(); }));
    $("#prev", v).addEventListener("click", () => { S.day = addDays(S.day, -7); sync(); drawView(); });
    $("#next", v).addEventListener("click", () => { const d = addDays(S.day, 7); S.day = d > today() ? today() : d; sync(); drawView(); });
    $("#pick", v).addEventListener("change", (e) => { if (e.target.value) { S.day = e.target.value > today() ? today() : e.target.value; sync(); drawView(); } });
    bindChips(v, drawView);
    $$(".srcrow", v).forEach((row) => row.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const id = row.dataset.id; S.open.has(id) ? S.open.delete(id) : S.open.add(id);
      row.classList.toggle("open"); const d = row.nextElementSibling; if (d && d.classList.contains("detail")) d.hidden = !S.open.has(id);
    }));
  }

  /* 자동 수집하지 않는 출처(sources.enabled = false): 불가 사유와 대체 출처를 함께 보여 줌 */
  function offRow(s) {
    const open = S.open.has(s.id);
    return `<div class="srcrow off ${open ? "open" : ""}" data-id="${esc(s.id)}">
        <span class="ico off">✕</span>
        <div><div class="nm">${esc(s.name_ko)}</div><div class="small"><span class="chip org-${esc(s.org)}">${esc(s.org)}</span> ${esc(COUNTRY[s.country] || "")} · <b class="offlab">자동 수집 불가</b></div>
          <div class="small why">사유: ${esc(s.unavailable_reason || "확인 필요")}</div>
          <div class="small alt">대체: ${esc(s.alternative || "없음")}</div></div>
        <div class="pills"></div><div class="tm"><span class="small">-</span></div><div class="nw"></div>
        <span class="chev">▾</span>
      </div>
      <div class="detail" ${open ? "" : "hidden"}><dl class="kv">
        <dt>원래 출처</dt><dd>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name_cn || s.url)} ↗</a>` : "-"}</dd>
        <dt>수집 불가 사유</dt><dd>${esc(s.unavailable_reason || "확인 필요")}</dd>
        <dt>대체 출처</dt><dd>${esc(s.alternative || "없음")}</dd>
        ${s.last_run_at ? `<dt>마지막 실행 기록</dt><dd>${esc(fmtTs(s.last_run_at))} (${esc(ST[s.last_status] || s.last_status || "")})</dd>` : ""}
      </dl></div>`;
  }

  function srcRow(s, rs) {
    if (s.enabled === false) return offRow(s);
    const lastR = rs[rs.length - 1];
    const failed = rs.filter((r) => r.status === "failed").length;
    let ico = "none", mark = "–", sum = "기록 없음";
    if (lastR) {
      if (lastR.status === "failed") { ico = "bad"; mark = "!"; sum = "마지막 실행 실패 — 확인 필요"; }
      else if (lastR.status === "running") need = `<div class="needfix block"><b>실행 중</b><div>${esc(fmtTs(lastR.started_at))}에 시작한 실행이 아직 끝나지 않았습니다. 3시간 넘게 이대로면 작업이 중간에 끊긴 것이므로 다음 실행 때 실패로 정리됩니다.${failed.length ? ` 앞선 실패 ${failed.length}회가 있습니다.` : ""}</div></div>`;
    else if (lastR.status === "blocked") { ico = "block"; mark = "⦸"; sum = "접속 차단(우회하지 않음)"; }
      else if (lastR.status === "running") { ico = "none"; mark = "…"; sum = "실행 중"; }
      else if (failed) { ico = "warn"; mark = "✓"; sum = `실패 ${failed}회 후 다시 정상`; }
      else if (lastR.status === "partial") { ico = "warn"; mark = "✓"; sum = "일부 수집"; }
      else { ico = "ok"; mark = "✓"; sum = "모두 정상"; }
    }
    const nw = rs.reduce((a, r) => a + (r.new_count || 0), 0), ch = rs.reduce((a, r) => a + (r.changed_count || 0), 0);
    const fetched = lastR ? lastR.fetched : null;
    const open = S.open.has(s.id);
    return `<div class="srcrow ${open ? "open" : ""}" data-id="${esc(s.id)}">
        <span class="ico ${ico}">${mark}</span>
        <div><div class="nm">${esc(s.name_ko)}</div><div class="small"><span class="chip org-${esc(s.org)}">${esc(s.org)}</span> ${esc(COUNTRY[s.country] || "")} · ${rs.length ? `${rs.length}회차 · ` : ""}${esc(sum)}</div></div>
        <div class="pills" title="회차별 결과(왼쪽이 이른 시각)">${rs.slice(-96).map((r) => `<span class="pill p-${esc(r.status)}" title="${esc(hm(r.started_at))} ${esc(ST[r.status] || r.status)}"></span>`).join("")}</div>
        <div class="tm">${rs.length ? `<div class="num">${esc(hm(rs[0].started_at))}${rs.length > 1 ? ` ~ ${esc(hm(lastR.started_at))}` : ""}</div><div class="small">마지막 확인 ${n(fetched)}건</div>` : '<span class="small">-</span>'}</div>
        <div class="nw">${rs.length ? `신규 ${n(nw)}<div class="small">변경 ${n(ch)}</div>` : ""}</div>
        <span class="chev">▾</span>
      </div>
      <div class="detail" ${open ? "" : "hidden"}>${detail(s, rs)}</div>`;
  }

  function detail(s, rs) {
    if (!rs.length) return `<div class="small">이날 실행 기록이 없습니다.${s.last_run_at ? ` 마지막 실행: ${esc(fmtTs(s.last_run_at))} (${esc(ST[s.last_status] || s.last_status || "")})` : ""}</div>`;
    const lastR = rs[rs.length - 1];
    const failed = rs.filter((r) => r.status === "failed");
    const tbl = `<h4 class="h4 mt0">회차별 결과 (${rs.length}회차)</h4><table class="runs"><thead><tr><th>회차</th><th>시각</th><th>상태</th><th title="사이트에서 확인한 건수">확인</th><th>신규 저장</th><th>변경 업데이트</th><th title="이미 있는 자료와 같아 저장하지 않은 건수">동일(저장 안 함)</th><th>걸린 시간</th><th>내용</th><th></th></tr></thead><tbody>
      ${rs.map((r, i) => `<tr><td class="num">${i + 1}회차</td><td class="num">${esc(hm(r.started_at))}${r.finished_at ? ` ~ ${esc(hm(r.finished_at))}` : ""}</td>
        <td><span class="st st-${esc(r.status)}">${esc(ST[r.status] || r.status)}</span></td><td class="num">${n(r.fetched)}</td>
        <td class="num">${n(r.new_count)}</td><td class="num">${n(r.changed_count)}</td><td class="num">${r.same_count == null ? "-" : n(r.same_count)}</td><td class="num">${esc(dur(r.started_at, r.finished_at))}</td>
        <td class="small maxw2">${esc(r.message || "")}</td><td>${r.run_url ? `<a href="${esc(r.run_url)}" target="_blank" rel="noopener noreferrer">실행 기록 ↗</a>` : ""}</td></tr>`).join("")}</tbody></table>`;
    let need;
    if (lastR.status === "failed") need = `<div class="needfix bad"><b>지금 확인이 필요한 실패</b><div>${esc(fmtTs(lastR.started_at))} · ${esc(lastR.message || "사유 없음")}</div></div>`;
    else if (lastR.status === "running") need = `<div class="needfix block"><b>실행 중</b><div>${esc(fmtTs(lastR.started_at))}에 시작한 실행이 아직 끝나지 않았습니다. 3시간 넘게 이대로면 작업이 중간에 끊긴 것이므로 다음 실행 때 실패로 정리됩니다.${failed.length ? ` 앞선 실패 ${failed.length}회가 있습니다.` : ""}</div></div>`;
    else if (lastR.status === "blocked") need = `<div class="needfix block"><b>접속 차단</b><div>${esc(lastR.message || "")} — 사이트의 보안 확인 화면은 우회하지 않습니다.</div></div>`;
    else need = `<div class="needfix ok"><b>지금 확인이 필요한 실패</b><div>없습니다. ${failed.length ? `앞선 실패 ${failed.length}회는 이후 실행에서 다시 정상이 됐습니다.` : "이날 모든 실행이 정상입니다."}</div></div>`;
    return tbl + need;
  }

  /* ---------------- 기간 합계(7일·30일) ---------------- */
  async function drawRange(v, days) {
    const to = today(), from = addDays(to, -(days - 1));
    const [rows, dd] = await Promise.all([API.runSources(from, to), API.runDays(from, to)]);
    const m = Object.fromEntries(rows.map((r) => [r.source_id, r]));
    const tot = rows.filter((r) => srcs().some((s) => s.id === r.source_id));
    const sum = (k) => tot.reduce((a, r) => a + Number(r[k] || 0), 0);
    const dm = Object.fromEntries((dd || []).map((d) => [d.day, d]));
    const cells = Array.from({ length: days }, (_, i) => addDays(from, i)).map((d) => { const x = dm[d];
      const c = !x || !x.runs ? "none" : x.failed_last > 0 ? "bad" : x.failed_runs > 0 ? "warn" : "ok";
      return `<button class="cal dot-${c}" data-d="${d}" title="${esc(label(d))} · ${x ? `${x.runs}회차 · 신규 ${x.new_sum}` : "기록 없음"}"></button>`; }).join("");
    v.innerHTML = `
      <div class="k4">
        <div class="box"><div class="l">기간</div><div class="v sm">${esc(label(from))} ~ ${esc(label(to))}</div><div class="s">최근 ${days}일</div></div>
        <div class="box"><div class="l">실행</div><div class="v">${n(sum("runs"))}회차</div><div class="s">성공·일부 ${n(sum("ok_runs"))}회차</div></div>
        <div class="box"><div class="l">새로 모은 정보</div><div class="v">${n(sum("new_sum"))}건</div><div class="s">변경 ${n(sum("changed_sum"))}건</div></div>
        <div class="box"><div class="l">실패</div><div class="v ${sum("failed_runs") ? "bad" : ""}">${sum("failed_runs") ? n(sum("failed_runs")) + "회" : "없음"}</div><div class="s">접속 차단 ${n(sum("blocked_runs"))}회(우회 안 함)</div></div>
      </div>
      <div class="card"><div class="listhead nb"><h2>날짜별 상태</h2><span class="small">칸을 누르면 그날 상세(일자별)로 이동</span></div><div class="calrow">${cells}</div></div>
      <div class="card p0"><div class="listhead"><h2>출처별 합계</h2>${countryChips()}</div>
        <table class="plain"><thead><tr><th>출처</th><th>실행</th><th>성공률</th><th>실패</th><th>차단</th><th>신규</th><th>변경</th><th>마지막 실행</th><th>마지막 내용</th></tr></thead><tbody>
        ${srcs().map((s) => { const r = m[s.id]; const base = r ? r.runs - r.blocked_runs : 0; const rate = base > 0 ? Math.round(100 * r.ok_runs / base) : null;
          return `<tr><td><b>${esc(s.name_ko)}</b><div class="small"><span class="chip org-${esc(s.org)}">${esc(s.org)}</span> ${esc(COUNTRY[s.country] || "")}</div></td>
            <td class="num">${r ? n(r.runs) : "-"}</td>
            <td>${rate == null ? `<span class="small">${r && r.blocked_runs ? "접속 차단(우회 안 함)" : "기록 없음"}</span>` : `<div class="rate"><div class="track"><div class="fill ${rate < 80 ? "warn" : ""}" data-w="${rate}"></div></div><span class="num">${rate}%</span></div>`}</td>
            <td class="num ${r && r.failed_runs ? "c-bad" : ""}">${r ? n(r.failed_runs) : "-"}</td><td class="num">${r ? n(r.blocked_runs) : "-"}</td>
            <td class="num"><b>${r ? n(r.new_sum) : "-"}</b></td><td class="num">${r ? n(r.changed_sum) : "-"}</td>
            <td>${r ? `<span class="st st-${esc(r.last_status)}">${esc(ST[r.last_status] || r.last_status)}</span><div class="small num">${esc(fmtTs(r.last_at))}</div>` : "-"}</td>
            <td class="small maxw2">${esc(r ? r.last_message || "" : "")}</td></tr>`; }).join("")}</tbody></table></div>`;
    applyWidths(v);
    bindChips(v, drawView);
    $$(".cal", v).forEach((b) => b.addEventListener("click", () => { S.day = b.dataset.d; S.view = "day"; $$("#seg button").forEach((x) => x.classList.toggle("on", x.dataset.k === "day")); sync(); drawView(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
  }

  /* ---------------- 지금 수집 실행(관리자) ---------------- */
  function drawRunPanel() {
    const p = $("#runPanel");
    p.innerHTML = `<div class="listhead nb"><h2>지금 수집 실행</h2><span class="small">예약 시각을 기다리지 않고 바로 모읍니다 (관리자)</span></div>
      <div class="runform">
        <div><label for="rt">출처</label><select id="rt" class="full">${RUN_TARGETS.map(([g, opts]) => `<optgroup label="${esc(g)}">${opts.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</optgroup>`).join("")}</select></div>
        <div><label for="rs">수집 기간 시작일 <span class="small">(이스라엘·인도)</span></label><input type="date" id="rs" class="full" max="${esc(today())}"></div>
        <label class="chk"><input type="checkbox" id="rd"> DB 저장 없이 확인만</label>
        <button class="btn go" id="rgo">지금 수집 실행</button>
      </div>
      <p class="small mb0">시작일을 비우면 처음은 최근 2년, 이후는 마지막 수집일부터입니다(이스라엘·인도만 적용). GitHub 서버에서 실행되어 보통 수 분~수십 분 걸리고, 같은 대상은 3분에 한 번만 요청됩니다. 진행 상황은 바로 아래에서 확인합니다.</p>
      <div id="rmsg"></div>`;
    const sync2 = () => { const il = /^(il|in)/.test($("#rt").value); $("#rs").disabled = !il; if (!il) $("#rs").value = ""; };
    $("#rt").addEventListener("change", sync2); sync2();
    $("#rgo").addEventListener("click", async () => {
      const btn = $("#rgo"), msg = $("#rmsg"), sel = $("#rt");
      btn.disabled = true; btn.textContent = "요청 중…";
      try {
        const r = await API.collect("run", { target: sel.value, since: $("#rs").value || "", dry_run: $("#rd").checked });
        msg.innerHTML = `<div class="needfix ok">${esc(r.message || "실행 요청 완료")} — 잠시 뒤 ‘지금 진행 상황’에 나타납니다.</div>`;
        setTimeout(drawProgress, 4000);
      } catch (e) {
        msg.innerHTML = `<div class="needfix bad">${esc(e.missing ? "화면에서 수집 실행 기능이 아직 설정되지 않았습니다(관리자: 백엔드 README 9장)." : e.message)}</div>`;
      } finally { setTimeout(() => { btn.disabled = false; btn.textContent = "지금 수집 실행"; }, 3000); }
    });
  }

  /* ---------------- 외부 자료 올리기(관리자) — Cortellis 약 목록 엑셀 ---------------- */
  function drawImportPanel() {
    const p = $("#impPanel");
    p.innerHTML = `<div class="listhead nb"><h2>외부 자료 올리기</h2><span class="small">Cortellis에서 내려받은 약 목록 엑셀 (관리자)</span></div>
      <ol class="small steps">
        <li>Cortellis <b>Advanced Search → Drugs → Current Development Status</b>에서 <b>Country 1개 · Status 1개</b>와 Date(시작일)를 걸고 검색 → <b>Export</b></li>
        <li>받은 파일(drugResults.xls)을 아래에서 골라 올림 — 여러 개를 한 번에 올려도 됨</li>
        <li>올리면 자동으로 읽어 저장(1~2분). 국가·단계는 파일 첫 시트의 검색조건에서 읽음 → <b>임상·허가정보 → 나라 → Cortellis</b>에서 확인</li>
      </ol>
      <div class="runform">
        <div class="grow"><label for="impf">파일 (.xls · .xlsx)</label><input type="file" id="impf" class="full" multiple accept=".xls,.xlsx"></div>
        <button class="btn go" id="impgo">올리고 저장</button>
        <button class="btn" id="imprun" title="올려 둔 파일 중 아직 처리되지 않은 것(처리 대기)을 다시 처리">대기 파일 처리</button>
      </div>
      <p class="small mb0">국가나 단계를 여러 개 건 파일은 약마다 그 나라 단계를 알 수 없어 저장하지 않습니다(결과에 이유 표시). 엑셀의 'Highest Status'는 전 세계 최고 단계라 별도 칸으로 둡니다. 내려받은 자료의 사내 저장은 구독 계약 범위 안에서만 사용하세요.</p>
      <div id="impmsg"></div><div id="implist" class="mt8"></div>`;
    $("#impgo").addEventListener("click", async () => {
      const files = [...$("#impf").files], btn = $("#impgo"), msg = $("#impmsg");
      if (!files.length) { msg.innerHTML = `<div class="needfix bad">올릴 파일을 고르세요.</div>`; return; }
      const bad = files.filter((f) => !/\.xlsx?$/i.test(f.name) || f.size > 50 * 1024 * 1024);
      if (bad.length) { msg.innerHTML = `<div class="needfix bad">엑셀(.xls·.xlsx, 50MB 이하)만 올릴 수 있습니다: ${esc(bad.map((f) => f.name).join(", "))}</div>`; return; }
      btn.disabled = true; btn.textContent = "올리는 중…";
      try {
        for (const [i, f] of files.entries()) { msg.innerHTML = `<div class="small">${i + 1}/${files.length} 올리는 중: ${esc(f.name)}</div>`; await API.uploadImport(f); }
        $("#impf").value = "";
        msg.innerHTML = `<div class="needfix ok">${files.length}개 올림 · ${esc(await askProcess())} — 1~2분 뒤 아래 '처리 결과'에서 확인하세요.</div>`;
        setTimeout(drawProgress, 4000); setTimeout(drawImportList, 90000);
      } catch (e) {
        msg.innerHTML = `<div class="needfix bad">${esc(/bucket|not found|policy|row-level/i.test(e.message) ? "파일 보관함이 아직 준비되지 않았거나 권한이 없습니다(관리자: 104번 SQL 실행). " + e.message : e.message)}</div>`;
      } finally { btn.disabled = false; btn.textContent = "올리고 저장"; }
    });
    $("#imprun").addEventListener("click", async () => {
      $("#impmsg").innerHTML = `<div class="needfix ok">${esc(await askProcess())}</div>`;
      setTimeout(drawProgress, 4000); setTimeout(drawImportList, 90000);
    });
    drawImportList();
  }
  /* 처리 요청: 방금 요청이 있었으면(30초 안) 그 작업이 새로 올린 파일까지 함께 처리하므로 오류로 보지 않음 */
  async function askProcess() {
    try { const r = await API.collect("run", { target: "ext_import" }); return r.message || "처리 요청 완료"; }
    catch (e) {
      if (e.code === 429) return "앞서 요청한 처리 작업이 함께 처리합니다(따로 누를 필요 없음)";
      if (e.missing) return "자동 처리 기능이 아직 설정되지 않았습니다 — GitHub Actions에서 import-files 를 직접 실행하세요";
      return "처리 요청 실패: " + e.message + " — 잠시 뒤 '대기 파일 처리'를 누르세요";
    }
  }
  async function drawImportList() {
    const el = $("#implist"); if (!el) return;
    try {
      const [wait, done, failed] = await Promise.all(["inbox", "done", "failed"].map((f) => API.listImports(f).catch(() => [])));
      const nm = (x) => x.name.replace(/^\d{8}-?\d{4,6}_(?:[a-z0-9]{4}_)?/, "").replace(/^\d{14}_[a-z0-9]{4}_/, "");
      const li = (arr, cls, l) => arr.slice(0, 8).map((x) => `<li><span class="tag t-${cls}">${l}</span> ${esc(nm(x))} <span class="muted">${esc(fmtTs(x.created_at).slice(5, 16))}</span></li>`).join("");
      el.innerHTML = wait.length + done.length + failed.length ? `<details ${wait.length || failed.length ? "open" : ""}><summary class="small">처리 결과 (최근)</summary><ul class="small plain">
        ${li(wait, "wait", "처리 대기")}${li(failed, "bad", "저장 안 함")}${li(done, "ok", "저장됨")}</ul>
        ${failed.length ? `<p class="small">‘저장 안 함’의 이유(국가·단계가 여러 개, Cortellis 파일 아님 등)는 진행 상황의 ‘실행 기록 ↗’ 요약에 있습니다.</p>` : ""}</details>` : "";
    } catch (e) { el.innerHTML = ""; }
  }

  /* ---------------- 지금 진행 상황 ---------------- */
  async function drawProgress() {
    const p = $("#prog"); if (!p) return;
    clearTimeout(progTimer);
    let data;
    try { data = await API.collect("status"); }
    catch (e) {
      p.innerHTML = `<div class="listhead nb"><h2>지금 진행 상황</h2></div><div class="small">${esc(e.missing ? "진행 상황 보기 기능이 아직 설정되지 않았습니다(관리자: 백엔드 README 9장). 실행 결과는 아래 일자별 현황에서 볼 수 있습니다." : "진행 상황을 불러오지 못했습니다: " + e.message)}</div>`;
      return;
    }
    const runs = data.runs || [];
    const active = runs.filter((r) => r.status !== "completed"), done = runs.filter((r) => r.status === "completed").slice(0, 5);
    const item = (r) => {
      const st = r.status !== "completed" ? (r.status === "queued" || r.status === "waiting" || r.status === "pending" ? ["wait", "대기"] : ["run", "진행 중"])
        : r.conclusion === "success" ? ["ok", "끝 · 정상"] : r.conclusion === "cancelled" ? ["mute", "취소됨"] : ["bad", "끝 · 실패"];
      const start = r.run_started_at || r.created_at, end = r.status === "completed" ? r.updated_at : new Date().toISOString();
      return `<div class="pitem"><div class="prow"><span class="pdot pd-${st[0]}"></span><b>${esc(WF[r.workflow] || r.name)}</b>
          ${r.workflow === "collect-manual.yml" && r.title && r.title !== r.name ? `<span class="small">${esc(r.title)}</span>` : ""}
          <span class="tag t-${st[0]}">${esc(st[1])}</span><span class="small">${esc(EVT[r.event] || r.event || "")}</span>
          <span class="grow"></span><span class="small num">시작 ${esc(hm(start))}${r.status === "completed" ? ` · 끝 ${esc(hm(end))}` : ""} (${esc(dur(start, end))})</span>
          ${r.url ? `<a class="small" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">실행 기록 ↗</a>` : ""}</div>
        <div class="pbar ${st[0] === "run" || st[0] === "wait" ? "run" : ""}"><i class="pb-${st[0]}"></i></div></div>`;
    };
    const reqs = (data.requests || []).slice(0, 3);
    p.innerHTML = `<div class="listhead nb"><h2>지금 진행 상황</h2><span class="small">${active.length ? `지금 도는 수집 ${active.length}개` : "지금 도는 수집이 없습니다"} · ${esc(fmtTs(new Date().toISOString()).slice(11))} 기준${active.length ? " · 20초마다 자동 새로 고침" : ""}</span>
        <span class="grow"></span><button class="btn" id="pref">새로 보기</button></div>
      ${active.map(item).join("")}
      ${done.length ? `<details ${active.length ? "" : "open"}><summary class="small">최근 끝난 수집 ${done.length}개</summary>${done.map(item).join("")}</details>` : ""}
      ${reqs.length ? `<div class="small mt8">최근 화면 요청: ${reqs.map((q) => `${esc(fmtTs(q.requested_at).slice(5))} ${esc(q.requester || "")} → ${esc(q.target)}${q.since ? ` (${esc(q.since)}~)` : ""}${q.dry_run ? " · 확인만" : ""}${q.status === "failed" ? " · 요청 실패" : ""}`).join(" / ")}</div>` : ""}`;
    $("#pref").addEventListener("click", drawProgress);
    if (lastActive && !active.length && S.view === "day") drawView();    // 방금 끝났으면 일자별 현황도 새로 고침
    lastActive = active.length;
    if (active.length) progTimer = setTimeout(drawProgress, 20000);
  }

  /* ---------------- 출처 상세·채움률(접어 둠) ---------------- */
  async function drawSrcInfo() {
    const box = $("#srcInfo");
    try {
      const [src, fill] = await Promise.all([API.sources(), API.fillRates()]);
      const F = [["title_pct", "제품명"], ["company_pct", "신청사"], ["indication_pct", "적응증"], ["official_date_pct", "공식 일자"], ["phase_pct", "임상 단계"], ["accept_no_pct", "접수번호"], ["approval_no_pct", "허가번호"]];
      const cls = (v) => (v == null ? "" : v >= 90 ? "c-ok" : v >= 50 ? "c-warn" : "c-mute");
      box.innerHTML = `<h4 class="h4">출처별 최근 상태</h4><table class="plain"><thead><tr><th>출처</th><th>최근 실행</th><th>상태</th><th>사이트 전체</th><th>DB 보유</th><th>최신 공식 일자</th><th>메모</th></tr></thead><tbody>
        ${src.map((s) => `<tr><td><span class="chip org-${esc(s.org)}">${esc(s.org)}</span> <b>${esc(s.name_ko)}</b><div class="small">${esc(s.name_cn || "")}${s.url ? ` · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">원문 ↗</a>` : ""}</div></td>
          <td class="num">${esc(fmtTs(s.last_run_at))}</td><td><span class="st st-${esc(s.last_status || "none")}">${esc(ST[s.last_status || "none"])}</span></td>
          <td class="num">${n(s.total_on_site)}</td><td class="num">${n(s.record_count)}</td><td class="num">${esc(s.latest_official_date || "-")}</td>
          <td class="small maxw2">${esc(s.note || "")}</td></tr>`).join("")}</tbody></table>
        <h4 class="h4">항목 채움률(%)</h4><table class="plain"><thead><tr><th>출처</th><th>건수</th>${F.map((f) => `<th>${f[1]}</th>`).join("")}</tr></thead><tbody>
        ${fill.slice().sort((a, b) => src.findIndex((s) => s.id === a.source_id) - src.findIndex((s) => s.id === b.source_id)).map((r) => `<tr><td>${esc(UI.srcName(r.source_id))}</td><td class="num">${n(r.total)}</td>
          ${F.map((f) => `<td class="num ${cls(r[f[0]])}">${r[f[0]] == null ? "-" : esc(r[f[0]])}</td>`).join("")}</tr>`).join("")}</tbody></table>
        <p class="small">출처마다 공개하지 않는 항목이 있습니다(예: IND 묵시허가는 승인일 미공개, 이스라엘 허가심사 중 성분은 성분·ATC만 공개, 인도 CDSCO 공지는 PDF 표가 없는 문서도 있음). 낮은 값이 곧 오류는 아닙니다.</p>`;
    } catch (e) { box.innerHTML = ""; fail(box, e); }
  }

  UI.boot("status", render);
})();
