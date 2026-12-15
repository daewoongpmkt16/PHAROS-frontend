/* 7. 수집·검증 현황 */
(function () {
  const { $, esc, n, fmtTs, ST, srcName, fail } = UI;
  async function render(main) {
    main.innerHTML = `<h1>수집·검증 현황</h1><p class="sub">출처별 최근 실행 결과, 실행 이력, 항목 채움률입니다. 로그인·CAPTCHA·봇 확인 화면은 우회하지 않고 ‘접속 차단’으로 기록합니다.</p>
      <div class="card"><div class="sec mt0"><h2>출처별 상태</h2></div><div id="src"><div class="loading">불러오는 중…</div></div></div>
      <div class="card"><div class="sec mt0"><h2>항목 채움률(%)</h2></div><div id="fill"></div></div>
      <div class="card"><div class="sec mt0"><h2>최근 실행 이력</h2></div><div id="runs"></div></div>`;
    try {
      const [src, fill, runs] = await Promise.all([API.sources(), API.fillRates(), API.runs(80)]);
      UI.SOURCES = src;
      $("#src").innerHTML = `<table><thead><tr><th>출처</th><th>최근 실행</th><th>상태</th><th>이번 수집</th><th>신규</th><th>변경</th><th>사이트 전체</th><th>DB 보유</th><th>최신 공식 일자</th><th>메시지</th></tr></thead><tbody>
        ${src.map((s) => `<tr><td><span class="chip org-${esc(s.org)}">${esc(s.org)}</span> <b>${esc(s.name_ko)}</b><div class="small">${esc(s.name_cn || "")} · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">원문 ↗</a></div></td>
        <td class="num">${esc(fmtTs(s.last_run_at))}${s.last_run_url ? `<div><a href="${esc(s.last_run_url)}" target="_blank" rel="noopener noreferrer">실행 기록 ↗</a></div>` : ""}</td>
        <td><span class="st st-${esc(s.last_status || "none")}">${esc(ST[s.last_status || "none"])}</span></td><td class="num">${n(s.last_fetched)}</td><td class="num">${n(s.last_new)}</td><td class="num">${n(s.last_changed)}</td>
        <td class="num">${n(s.total_on_site)}</td><td class="num">${n(s.record_count)}</td><td class="num">${esc(s.latest_official_date || "-")}</td><td class="small maxw">${esc(s.last_message || "")}${s.note ? `<div>※ ${esc(s.note)}</div>` : ""}</td></tr>`).join("")}</tbody></table>`;
      const F = [["title_pct", "제품명"], ["company_pct", "신청사"], ["indication_pct", "적응증"], ["official_date_pct", "공식 일자"], ["phase_pct", "임상 단계"], ["accept_no_pct", "접수번호"], ["approval_no_pct", "허가번호"]];
      const cls = (v) => (v == null ? "" : v >= 90 ? "c-ok" : v >= 50 ? "c-warn" : "c-mute");
      $("#fill").innerHTML = `<table><thead><tr><th>출처</th><th>건수</th>${F.map((f) => `<th>${f[1]}</th>`).join("")}</tr></thead><tbody>
        ${fill.slice().sort((a, b) => src.findIndex((s) => s.id === a.source_id) - src.findIndex((s) => s.id === b.source_id)).map((r) => `<tr><td>${esc(srcName(r.source_id))}</td><td class="num">${n(r.total)}</td>
        ${F.map((f) => `<td class="num ${cls(r[f[0]])}">${r[f[0]] == null ? "-" : esc(r[f[0]])}</td>`).join("")}</tr>`).join("")}</tbody></table>
        <p class="small">출처마다 공개하지 않는 항목이 있습니다(예: IND 묵시허가는 승인일 미공개, 송달정보는 적응증 없음). 낮은 값이 곧 오류는 아닙니다.</p>`;
      $("#runs").innerHTML = `<table><thead><tr><th>시작</th><th>출처</th><th>상태</th><th>수집</th><th>신규</th><th>변경</th><th>실행 환경</th><th>메시지</th></tr></thead><tbody>
        ${runs.map((r) => `<tr><td class="num">${esc(fmtTs(r.started_at))}</td><td>${esc(srcName(r.source_id))}</td><td><span class="st st-${esc(r.status)}">${esc(ST[r.status] || r.status)}</span></td>
        <td class="num">${n(r.fetched)}</td><td class="num">${n(r.new_count)}</td><td class="num">${n(r.changed_count)}</td><td class="small">${esc(r.runner || "")}</td><td class="small">${esc(r.message || "")}</td></tr>`).join("")}</tbody></table>`;
    } catch (e) { fail(main, e); }
  }
  UI.boot("status", render);
})();
