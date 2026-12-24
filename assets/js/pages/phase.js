/* 3. 개발 단계별 현황 — 집계는 DB 함수 dash_phase 사용 */
(function () {
  const { $, esc, n, addDays, today, PH, recordTable, bindRows, applyWidths, fail, getCountry, cName, countrySrc, countryBar, bindCountryBar } = UI;
  let C = getCountry();
  async function render(main) {
    main.innerHTML = `<h1>개발 단계별 현황${C !== "all" ? ` — ${esc(cName(C))}` : ""}</h1><p class="sub">임상 단계가 있는 자료(임상시험 등록, 임상 승인 공문·공시) 기준. 건수와 고유 성분(없으면 품목명) 수를 함께 봅니다.</p>
      ${countryBar(C)}
      <div class="card"><div class="bar"><select id="per"><option value="30">최근 30일</option><option value="90">최근 90일</option><option value="365">최근 1년</option><option value="">전체</option></select></div>
      <div id="bars"><div class="loading">불러오는 중…</div></div></div>
      <div class="card"><div class="sec mt0"><h2>최근 임상 2·2/3·3상</h2></div><div id="list"></div></div>`;
    bindCountryBar(main, (c) => { C = c; render(main); });
    const cs = countrySrc(C);
    const draw = async (days) => {
      try {
        const from = days ? addDays(today(), -Number(days) + 1) : null;
        const rows = await API.phaseCounts(from, cs);
        const get = (p) => rows.find((r) => r.phase === p) || { cnt: 0, ingredients: 0 };
        const order = ["P3", "P2/3", "P2", "P1/2", "P1", "BE", "P4", "기타"];
        const max = Math.max(1, ...order.map((p) => Number(get(p).cnt)));
        $("#bars").innerHTML = `<div class="bars">${order.map((p) => { const r = get(p);
          return `<div class="barrow"><div>${esc(PH[p])}</div><div class="track"><div class="fill ${API.LATE.includes(p) ? "late" : ""}" data-w="${(100 * r.cnt) / max}"></div></div><div class="num">${n(r.cnt)}건 · 성분 ${n(r.ingredients)}</div></div>`; }).join("")}</div>
          <p class="small">단계 미확인 ${n(get("미확인").cnt)}건은 제외했습니다.</p>`;
        applyWidths($("#bars"));
        const res = await API.records({ sources: cs, phases: API.LATE, from: from || undefined, pageSize: 50 });
        $("#list").innerHTML = recordTable(res.rows); bindRows($("#list"), res.rows);
      } catch (e) { fail(main, e); }
    };
    $("#per").addEventListener("change", (e) => draw(e.target.value)); draw("30");
  }
  UI.boot("phase", render);
})();
