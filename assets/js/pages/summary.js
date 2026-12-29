/* 국가·기간별 집계 — 신규 허가 · 임상 승인(IND) · 임상 2상 · 임상 3상 · 허가 신청 · 발매 · 임상 결과 공개
   칸을 누르면 아래에 해당 품목 목록(행을 누르면 원본 기록 전체). 112번 SQL(pharos_summary) 필요 */
(function () {
  const { $, $$, esc, n, addDays, today, fail, cName, srcName, openDetail, PH, EV } = UI;
  const CATS = ["신규 허가", "임상 승인(IND)", "임상 2상", "임상 3상", "허가 신청", "발매(Cortellis)", "임상 결과 공개"];
  const TIP = {
    "신규 허가": "허가·등록(공식 출처). 국내는 식약처 허가 품목",
    "임상 승인(IND)": "규제기관의 임상시험 승인: 인도 CDSCO 임상 허가, 식약처 임상시험 계획 승인, 이스라엘 MyTrial, 중국 공시의 임상 승인",
    "임상 2상": "임상 단계가 2상인 기록(등록·승인 포함)", "임상 3상": "임상 단계가 3상(2/3상 포함)인 기록",
    "허가 신청": "허가 신청·심사 중(인도 심사 대기, 중국 공시의 신청 접수 등)",
    "발매(Cortellis)": "출시(Launched) — 공식 출처에 발매 정보가 없어 Cortellis 올린 자료만",
    "임상 결과 공개": "ClinicalTrials.gov 에 결과가 처음 게시된 날 기준",
  };
  const COUNTRIES = ["CN", "IN", "IL", "KR"];
  const S = { from: addDays(today(), -29), to: today(), basis: "official", cell: null };

  async function render(main) {
    main.innerHTML = `<h1>국가·기간별 집계</h1>
      <p class="sub">나라별로 기간 안의 신규 허가·임상 승인·임상 2·3상·허가 신청·발매·임상 결과 공개 건수를 세고, 칸을 누르면 품목을 봅니다. 한 기록이 여러 분류에 들 수 있습니다(예: 인도 3상 임상 허가 → 임상 승인 + 임상 3상).</p>
      <div class="card"><div class="bar">
        <div class="seg" id="pre">${[["7", "최근 7일"], ["30", "최근 30일"], ["90", "최근 90일"], ["365", "최근 1년"]].map(([k, l]) => `<button data-d="${k}">${l}</button>`).join("")}</div>
        <input type="date" id="from" value="${esc(S.from)}"><span class="small">~</span><input type="date" id="to" value="${esc(S.to)}">
        <select id="basis"><option value="official" ${S.basis === "official" ? "selected" : ""}>공식 일자 기준</option><option value="seen" ${S.basis === "seen" ? "selected" : ""}>PHAROS 최초 확인일 기준</option></select></div>
        <div id="grid"><div class="loading">세는 중…</div></div></div>
      <div class="card" id="items"><div class="empty">위 표에서 숫자를 누르면 해당 품목이 여기에 나옵니다.</div></div>`;
    $$("#pre button").forEach((b) => b.addEventListener("click", () => { S.to = today(); S.from = addDays(S.to, -(+b.dataset.d - 1)); S.cell = null; render(main); }));
    $("#from").addEventListener("change", (e) => { S.from = e.target.value; S.cell = null; render(main); });
    $("#to").addEventListener("change", (e) => { S.to = e.target.value; S.cell = null; render(main); });
    $("#basis").addEventListener("change", (e) => { S.basis = e.target.value; S.cell = null; render(main); });
    try {
      const rows = await API.summary(S.from, S.to, S.basis);
      const get = (c, k) => (rows.find((r) => r.country === c && r.category === k) || {}).cnt || 0;
      const tot = (k) => COUNTRIES.reduce((a, c) => a + Number(get(c, k)), 0);
      $("#grid").innerHTML = `<table class="sumt"><thead><tr><th>나라</th>${CATS.map((k) => `<th class="r" title="${esc(TIP[k])}">${esc(k)}</th>`).join("")}</tr></thead><tbody>
        ${COUNTRIES.map((c) => `<tr><td><b>${esc(cName(c))}</b></td>${CATS.map((k) => { const v = Number(get(c, k));
          return `<td class="r num">${v ? `<a href="#" data-c="${c}" data-k="${esc(k)}" class="${S.cell && S.cell.c === c && S.cell.k === k ? "on" : ""}">${n(v)}</a>` : `<span class="muted">0</span>`}</td>`; }).join("")}</tr>`).join("")}
        <tr class="tot"><td>합계</td>${CATS.map((k) => `<td class="r num">${n(tot(k))}</td>`).join("")}</tr></tbody></table>
        <p class="small">${esc(CATS.map((k) => `${k}: ${TIP[k]}`).join(" · "))}</p>`;
      $$("#grid a[data-c]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); S.cell = { c: a.dataset.c, k: a.dataset.k }; $$("#grid a.on").forEach((x) => x.classList.remove("on")); a.classList.add("on"); items(); }));
      if (S.cell) items();
    } catch (e) {
      $("#grid").innerHTML = `<div class="needfix block">${esc(/function|does not exist|schema cache/i.test(e.message) ? "112번 SQL 을 실행해 주세요. " : "")}${esc(e.message)}</div>`;
    }
  }

  async function items() {
    const box = $("#items"), { c, k } = S.cell;
    box.innerHTML = `<div class="loading">불러오는 중…</div>`;
    try {
      const rs = await API.summaryItems(S.from, S.to, S.basis, c, k);
      box.innerHTML = `<div class="listhead nb"><h2>${esc(cName(c))} · ${esc(k)} ${n(rs.length)}건</h2><span class="small">${esc(S.from)} ~ ${esc(S.to)} · 행을 누르면 원본 기록 전체</span></div>
        <table><thead><tr><th>일자</th><th>품목</th><th>성분·개발코드</th><th>회사</th><th>단계·종류</th><th>적응증</th><th>출처</th></tr></thead><tbody>
        ${rs.map((r, i) => `<tr data-i="${i}"><td class="num">${esc(r.official_date || "-")}<div class="small">확인 ${esc(r.first_seen_date || "")}</div></td>
          <td><b>${esc(String(r.title || "").slice(0, 80))}</b></td><td class="small">${esc([r.ingredient, r.dev_code].filter(Boolean).join(" · ").slice(0, 80))}</td>
          <td class="small">${esc(String(r.company || "").slice(0, 40))}</td><td class="nw">${esc(PH[r.phase] || r.phase || EV[r.event_type] || r.event_type || "-")}</td>
          <td class="small">${esc(String(r.indication || "").slice(0, 60))}</td><td class="small">${esc(srcName(r.source_id))}</td></tr>`).join("")}</tbody></table>`;
      $$("#items tr[data-i]").forEach((tr) => tr.addEventListener("click", () => openDetail(rs[+tr.dataset.i])));
    } catch (e) { box.innerHTML = `<div class="needfix block">${esc(e.message)}</div>`; }
  }
  UI.boot("summary", render);
})();
