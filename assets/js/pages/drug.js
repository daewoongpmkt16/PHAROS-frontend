/* 약 국가별 현황 — 성분명·개발코드·제품명으로 찾아 중국·인도·이스라엘·국내의 가장 높은 단계를 한 표로
   예: A 가 중국에서는 허가, 국내는 임상 3상(미허가). 111번 SQL(pharos_drug_lookup) 필요.
   아래에는 '해외 허가·국내 미허가'(최근 30일 신규 허가 중 국내 허가 품목에 없는 성분) 목록 */
(function () {
  const { $, $$, esc, n, today, fail, qs, cName, srcName, openDetail } = UI;
  const ORDER = ["CN", "IN", "IL", "KR"];
  const S = { q: qs().get("q") || "" };

  function matrix(rows) {
    const official = rows.filter((r) => !/^cortellis_/.test(r.source_id)), cx = rows.filter((r) => /^cortellis_/.test(r.source_id));
    const best = (xs) => xs.reduce((a, r) => (!a || r.rank > a.rank || (r.rank === a.rank && String(r.official_date) > String(a.official_date)) ? r : a), null);
    const label = (r) => r && r.rank ? ({ 50: "허가", 45: "임상 4상", 40: "허가 신청", 30: "임상 3상", 20: "임상 2상", 10: "임상 1상", 5: "임상 승인" })[r.rank] : null;
    const cls = (r) => !r ? "gx" : r.rank >= 50 ? "gA" : r.rank >= 30 ? "gB" : "gC";
    const kr = best(official.filter((r) => r.country === "KR"));
    const abroadOk = ORDER.filter((c) => c !== "KR").filter((c) => (best(official.filter((r) => r.country === c)) || {}).rank >= 50);
    return `${abroadOk.length && !(kr && kr.rank >= 50) ? `<div class="needfix block"><b>해외 허가 · 국내 미허가</b>: ${esc(abroadOk.map(cName).join(", "))}에서 허가됐고, 국내는 ${esc(kr ? label(kr) + "까지" : "기록 없음")}입니다.</div>` : ""}
      <table class="mx"><thead><tr><th>나라</th><th>가장 높은 단계(공식 출처)</th><th>근거 기록</th><th>Cortellis(올린 자료)</th><th class="r">기록 수</th></tr></thead><tbody>
      ${ORDER.map((c) => {
        const xs = official.filter((r) => r.country === c), b = best(xs), cb = best(cx.filter((r) => r.country === c));
        return `<tr><td class="nw"><b>${esc(cName(c))}</b></td>
          <td>${b ? `<span class="gr ${cls(b)} wide">${esc(label(b) || "단계 미상")}</span>` : `<span class="muted">기록 없음</span>`}</td>
          <td class="small">${b ? `<a href="#" data-id="${b.id}">${esc(String(b.title || "").slice(0, 60))}</a> · ${esc(srcName(b.source_id))} · ${esc(b.official_date || "-")}${b.status ? ` · ${esc(b.status)}` : ""}` : "-"}</td>
          <td class="small">${cb ? esc(label(cb) || "-") : "-"}</td><td class="r num">${n(xs.length)}</td></tr>`;
      }).join("")}</tbody></table>
      <details class="mt8"><summary class="small">찾은 기록 ${n(rows.length)}건 모두 보기</summary><table><thead><tr><th>나라</th><th>단계</th><th>기록</th><th>출처</th><th>일자</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td class="nw">${esc(cName(r.country))}</td><td class="nw">${esc(label(r) || r.phase || "-")}</td><td><a href="#" data-id="${r.id}">${esc(String(r.title || "").slice(0, 70))}</a><div class="small">${esc([r.ingredient, r.dev_code, r.company].filter(Boolean).join(" · ").slice(0, 120))}</div></td>
        <td class="small">${esc(srcName(r.source_id))}</td><td class="num">${esc(r.official_date || "-")}</td></tr>`).join("")}</tbody></table></details>`;
  }

  async function search(main) {
    const box = $("#res");
    if (S.q.trim().length < 3) { box.innerHTML = `<div class="empty">성분명·개발코드·제품명을 3글자 이상 입력하세요. 예: semaglutide, HRS-9531, 키트루다</div>`; return; }
    box.innerHTML = `<div class="loading">찾는 중…</div>`;
    try {
      const vs = SELECT.variants(S.q.trim().toLowerCase());          // 같은 성분 다른 이름(예: paracetamol ↔ acetaminophen)도 함께
      const seen = new Set(), rows = [];
      for (const part of await Promise.all(vs.map((v) => API.drugLookup(v)))) for (const r of part) if (!seen.has(r.id)) { seen.add(r.id); rows.push(r); }
      rows.sort((a, b) => b.rank - a.rank || String(b.official_date || "").localeCompare(String(a.official_date || "")));
      box.innerHTML = (vs.length > 1 ? `<div class="small">같은 성분 다른 이름도 함께 찾음: ${esc(vs.join(", "))}</div>` : "") + (rows.length ? matrix(rows) : `<div class="empty">'${esc(S.q)}'로 찾은 기록이 없습니다. 영문 성분명이나 개발코드로도 찾아보세요(중국 공시는 중국어 이름일 수 있음).</div>`);
      $$("#res a[data-id]").forEach((a) => a.addEventListener("click", async (e) => { e.preventDefault(); const r = await API.recordById(+a.dataset.id); if (r) openDetail(r); }));
    } catch (e) { box.innerHTML = `<div class="needfix block">${esc(/function|does not exist|schema cache/i.test(e.message) ? "111번 SQL 을 실행해 주세요. " : "")}${esc(e.message)}</div>`; }
  }

  async function abroadOnly() {
    const box = $("#gap");
    try {
      const res = await SELECT.run({ to: today() });
      const xs = res.cands.filter((c) => c.types.includes("국내 미도입 성분")).sort((a, b) => String(b.day).localeCompare(String(a.day)));
      box.innerHTML = xs.length ? `<table><thead><tr><th>성분</th><th>허가 나라</th><th>제형</th><th>허가일</th><th></th></tr></thead><tbody>
        ${xs.map((c) => `<tr><td><b>${esc(c.name)}</b><div class="small">${esc(String(c.indication || c.title || "").slice(0, 70))}</div></td><td class="nw">${esc(c.countryKo)}</td>
          <td>${esc(c.n.form || "-")}</td><td class="num">${esc(c.day || "-")}</td>
          <td class="nw"><a href="#" data-q="${esc(c.n.bases[0] || "")}">국가별 현황</a> · <a href="eval.html?k=${encodeURIComponent(c.key)}">평가</a></td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">최근 30일 해외 신규 허가 중 국내에 없는 성분이 없습니다${res.coverage < res.cfg.krCoverageMin ? "(국내 허가정보 적재 중이라 판정 보류)" : ""}.</div>`;
      $$("#gap a[data-q]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); S.q = a.dataset.q; $("#q").value = S.q; history.replaceState(null, "", "?q=" + encodeURIComponent(S.q)); search(); window.scrollTo(0, 0); }));
    } catch (e) { box.innerHTML = `<div class="needfix block">${esc(e.message)}</div>`; }
  }

  UI.boot("drug", async (main) => {
    main.innerHTML = `<h1>약 국가별 현황</h1>
      <p class="sub">한 약이 나라마다 어디까지 왔는지(임상 1·2·3상, 허가 신청, 허가) 한 표로 봅니다. 같은 약은 이름·개발코드 '포함' 검색이라 다른 약이 섞이면 아래 기록 목록에서 확인하세요.</p>
      <div class="card"><div class="bar"><input type="search" id="q" class="grow" placeholder="성분명·개발코드·제품명 (예: semaglutide, HRS-9531)" value="${esc(S.q)}"><button class="btn pri" id="go">찾기</button></div>
        <div id="res"></div></div>
      <div class="card"><div class="listhead nb"><h2>해외 허가 · 국내 미허가</h2><span class="small">최근 30일 해외 신규 허가 중 국내 허가 품목에 없는 성분(오늘의 결론과 같은 계산)</span></div><div id="gap"><div class="loading">계산 중…</div></div></div>`;
    const go = () => { S.q = $("#q").value; history.replaceState(null, "", S.q ? "?q=" + encodeURIComponent(S.q) : location.pathname); search(main); };
    $("#go").addEventListener("click", go);
    $("#q").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    search(main);
    abroadOnly();
  });
})();
