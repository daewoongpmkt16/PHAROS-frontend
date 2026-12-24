/* 1. 오늘의 신규·변경 정보 */
(function () {
  const { $, $$, esc, n, fmtTs, addDays, today, qs, EV, ST, recordTable, bindRows, sourceOptions, fail, changeSummary, openDetail, LATE_TIP,
    getCountry, cName, countrySrc, countryBar, bindCountryBar } = UI;
  const S = { date: qs().get("date") || null, source: qs().get("source") || "", c: getCountry() };

  async function render(main) {
    S.date = S.date || today();
    const d = S.date, src = S.source || undefined, cs = src ? null : countrySrc(S.c);
    const SOURCES = UI.SOURCES.filter((x) => S.c === "all" || x.country === S.c);
    main.innerHTML = `<h1>오늘의 신규 임상·허가${S.c !== "all" ? ` — ${esc(cName(S.c))}` : ""}</h1>
      <p class="sub">후기 개발 단계 자료를 먼저 보여줍니다. 공식 일자가 기준일인 이벤트와, 기준일에 새로 확보한 과거 자료를 구분합니다.</p>
      <div class="legendbox"><span class="badge b-late">후기</span> <b>후기 개발 단계</b> — 임상 2상·2/3상·3상, 허가 신청·심사, 품목 허가·등록처럼 <b>시장 출시에 가까운 단계</b>의 자료입니다.
        출처와 단계로 자동 분류합니다(예: 중국 품목허가·허가신청, 2상 이상 임상, 이스라엘 의약품 등록 정보, 인도 신규·추가 허가는 후기). 표시가 없으면 IND·1상·지정 공시 등 초기 단계입니다.</div>
      ${countryBar(S.c)}
      <div class="card"><div class="bar">
        <label for="d">기준일</label><input type="date" id="d" value="${esc(d)}">
        <select id="src">${sourceOptions(S.source, countrySrc(S.c))}</select>
        <button class="link" id="prev">◀ 전일</button><button class="link" id="next">다음일 ▶</button>
        <span class="counts" id="cnt">불러오는 중…</span></div>
      <div id="warn"></div><div id="kp"></div><div id="body"></div></div>`;
    const go = () => { history.replaceState(null, "", `?date=${S.date}${S.c !== "all" ? "&c=" + S.c : ""}${S.source ? "&source=" + encodeURIComponent(S.source) : ""}`); render(main); };
    bindCountryBar(main, (c) => { S.c = c; S.source = ""; go(); });
    $("#d").addEventListener("change", (e) => { S.date = e.target.value; go(); });
    $("#src").addEventListener("change", (e) => { S.source = e.target.value; go(); });
    $("#prev").addEventListener("click", () => { S.date = addDays(d, -1); go(); });
    $("#next").addEventListener("click", () => { S.date = addDays(d, 1); go(); });
    try {
      const [off, fresh, chg, counts] = await Promise.all([
        API.records({ source: src, sources: cs, onOfficial: d, pageSize: 500, order: { col: "stage", asc: true } }),
        API.records({ source: src, sources: cs, onFirstSeen: d, notOfficial: d, pageSize: 500, order: { col: "official_date", asc: false } }),
        API.changes({ type: "changed", on: d, source: src, sources: cs, pageSize: 200 }),
        API.dayCounts(d, src, cs),
      ]);
      const late = off.rows.filter((r) => r.stage === "late"), other = off.rows.filter((r) => r.stage !== "late");
      $("#cnt").textContent = `공식 당일 ${off.count} · 당일 신규 확보(과거·일자 미확인) ${fresh.count} · 변경 ${chg.count}`;
      const bad = SOURCES.filter((s) => s.enabled !== false && (!src || s.id === src) && (s.last_status !== "success" || !s.last_run_at || s.last_run_at.slice(0, 10) < addDays(d, -1)));
      $("#warn").innerHTML = bad.length && d === today() ? `<div class="notice"><b>수집 범위 안내:</b> 출처 ${SOURCES.length}개 중 ${bad.length}개가 최근 실행에서 수집되지 않았거나 일부만 수집됐습니다. 아래 건수는 수집된 범위 안의 결과입니다.
        <ul>${bad.map((s) => `<li><b>${esc(s.org)} ${esc(s.name_ko)}</b> — ${esc(ST[s.last_status || "none"])}${s.last_message ? " · " + esc(s.last_message) : ""}</li>`).join("")}</ul></div>` : "";
      const cnt = (t) => counts.filter((c) => c.event_type === t).reduce((a, c) => a + Number(c.official) + Number(c.fresh), 0);
      const lateCnt = counts.filter((c) => c.stage === "late").reduce((a, c) => a + Number(c.official), 0);
      $("#kp").innerHTML = `<div class="kpis">${[["late", "후기 개발 이벤트", lateCnt, true], ...["APPROVAL", "APPLICATION", "IND", "TRIAL", "BTD", "PRIORITY", "LISTED"].map((t) => [t, EV[t], cnt(t)])]
        .map(([k, l, v, lt]) => `<a class="kpi ${lt ? "late" : ""}" data-k="${k}" href="#"><div class="v num">${n(v)}</div><div class="l">${esc(l)}</div></a>`).join("")}</div>`;
      main.querySelectorAll(".kpi").forEach((k) => k.addEventListener("click", (e) => {
        e.preventDefault();
        if (k.dataset.k === "late") return document.getElementById("sec1").scrollIntoView({ behavior: "smooth" });
        location.href = `records.html?${S.c !== "all" ? "c=" + S.c + "&" : ""}${S.source ? "source=" + encodeURIComponent(S.source) + "&" : ""}from=${addDays(d, -6)}&to=${d}`;
      }));
      $("#body").innerHTML = `
        <div class="sec" id="sec1"><h2>① 공식 당일 — 후기 개발 이벤트(2·2/3·3상, 허가신청, 품목허가)</h2><span class="n">${late.length}건</span><small>공식 승인·게시·허가일 = 기준일</small></div><div id="t1"></div>
        <div class="sec"><h2>② 공식 당일 — 기타 이벤트(IND, 1상, 지정 등)</h2><span class="n">${other.length}건</span></div><div id="t2"></div>
        <div class="sec"><h2>③ 당일 새로 확보한 자료 — 공식 일자는 과거이거나 미확인</h2><span class="n">${fresh.count}건</span><small>신규 공개가 아니라 PHAROS가 처음 본 자료</small></div><div id="t3"></div>
        <div class="sec"><h2>④ 당일 변경된 자료</h2><span class="n">${chg.count}건</span><small>이미 수집한 건의 상태·항목이 바뀐 경우</small></div><div id="t4"></div>`;
      $("#t1").innerHTML = recordTable(late, { empty: "기준일에 공식 일자가 있는 후기 개발 이벤트가 없습니다." }); bindRows($("#t1"), late);
      $("#t2").innerHTML = recordTable(other); bindRows($("#t2"), other);
      const fr = fresh.rows.slice().sort((a, b) => (a.stage === "late" ? -1 : 0) - (b.stage === "late" ? -1 : 0));
      $("#t3").innerHTML = recordTable(fr); bindRows($("#t3"), fr);
      $("#t4").innerHTML = chg.rows.length ? `<table><thead><tr><th class="w30">품목</th><th>출처</th><th>무엇이 바뀌었나(요약)</th><th>감지 시각</th><th>원문</th></tr></thead><tbody>
        ${chg.rows.map((c) => { const sm = changeSummary(c); return `<tr data-rid="${esc(c.record_id)}">
          <td><div class="t">${esc(c.title || "")} ${c.stage === "late" ? `<span class="badge b-late" title="${LATE_TIP}">후기</span>` : ""}</div><div class="en">${esc(c.accept_no || "")}</div></td>
          <td><span class="chip">${esc(c.source_name)}</span></td>
          <td class="chg">${sm.slice(0, 4).map((x) => `<div><b>${esc(x.label)}</b>: ${esc(x.text)}</div>`).join("")}${sm.length > 4 ? `<div class="small">외 ${sm.length - 4}개 항목 — 눌러서 전체 보기</div>` : ""}${sm.length ? "" : '<span class="small">세부 항목 정보 없음</span>'}</td>
          <td class="num">${esc(fmtTs(c.detected_at))}</td>
          <td>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">원문 ↗</a>` : '<span class="small">-</span>'}</td></tr>`; }).join("")}</tbody></table>
        <p class="small">줄을 누르면 상세 정보와 전체 변경 이력이 열립니다.</p>` : `<div class="empty">변경된 자료가 없습니다.</div>`;
      $$("tbody tr[data-rid]", $("#t4")).forEach((tr) => tr.addEventListener("click", async (e) => {
        if (e.target.closest("a")) return;          // 원문 링크는 그대로 열기
        try { const r = await API.recordById(Number(tr.dataset.rid)); if (r) openDetail(r); } catch (err) { fail(main, err); }
      }));
    } catch (e) { fail(main, e); }
  }
  UI.boot("today", render);
})();
