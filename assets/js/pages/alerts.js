/* 5. 알림 이력 */
(function () {
  const { $, esc, n, fmtTs, addDays, today, EV, fail, getCountry, cName, countrySrc, countryBar, bindCountryBar, changeSummary } = UI;
  const S = { type: "", lateOnly: true, from: "", to: "", page: 0, c: getCountry() };
  async function render(main) {
    S.from = S.from || addDays(today(), -6); S.to = S.to || today();
    main.innerHTML = `<h1>알림 이력${S.c !== "all" ? ` — ${esc(cName(S.c))}` : ""}</h1><p class="sub">수집 때마다 판정한 신규·변경 건입니다. 사내 메일·메신저 발송은 다음 단계에서 연결합니다(현재는 이 화면에서 확인).</p>
      ${countryBar(S.c)}
      <div class="card"><div class="bar"><input type="date" id="from" value="${esc(S.from)}"><span class="small">~</span><input type="date" id="to" value="${esc(S.to)}">
      <select id="ty"><option value="">신규+변경</option><option value="new" ${S.type === "new" ? "selected" : ""}>신규만</option><option value="changed" ${S.type === "changed" ? "selected" : ""}>변경만</option></select>
      <label class="small"><input type="checkbox" id="late" ${S.lateOnly ? "checked" : ""}> 후기 개발만(알림 대상)</label></div><div id="body"><div class="loading">불러오는 중…</div></div></div>`;
    const re = () => { S.page = 0; render(main); };
    bindCountryBar(main, (c) => { S.c = c; re(); });
    $("#from").addEventListener("change", (e) => { S.from = e.target.value; re(); });
    $("#to").addEventListener("change", (e) => { S.to = e.target.value; re(); });
    $("#ty").addEventListener("change", (e) => { S.type = e.target.value; re(); });
    $("#late").addEventListener("change", (e) => { S.lateOnly = e.target.checked; re(); });
    try {
      const res = await API.changes({ type: S.type || undefined, sources: countrySrc(S.c), from: S.from, to: S.to, lateOnly: S.lateOnly, page: S.page, pageSize: 100 });
      $("#body").innerHTML = `<div class="counts">${n(res.count)}건</div>` + (res.rows.length ? `<table><thead><tr><th>감지 시각</th><th>구분</th><th>품목</th><th>이벤트·출처</th><th>바뀐 내용(이전 → 이후)</th><th>공식 일자</th></tr></thead><tbody>
        ${res.rows.map((c) => `<tr><td class="num">${esc(fmtTs(c.detected_at))}</td><td>${c.change_type === "new" ? '<span class="badge b-new">신규</span>' : '<span class="badge b-chg">변경</span>'} ${c.stage === "late" ? '<span class="badge b-late">후기</span>' : ""}</td>
        <td><div class="t">${esc(c.title || "")}</div><div class="en">${esc(c.accept_no || "")}</div></td><td>${esc(EV[c.event_type] || c.event_type)}<div class="small">${esc(c.source_name)}</div></td>
        <td class="small">${c.change_type === "new" ? "-" : changeSummary(c).map((x) => `<div><b>${esc(x.label)}</b>: ${esc(x.text)}</div>`).join("")}</td><td class="num">${esc(c.official_date || "-")}${c.url ? ` <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">원문 ↗</a>` : ""}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">해당 기간의 알림 대상이 없습니다.</div>`);
    } catch (e) { fail(main, e); }
  }
  UI.boot("alerts", render);
})();
