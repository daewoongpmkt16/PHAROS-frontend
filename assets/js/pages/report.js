/* 월간 요약 보고 — 한 달을 골라 보고서 한 장으로(인쇄·PDF 저장 가능)
   ① 나라별 집계 ② 우선 검토 후보(그달 마지막 날 기준 30일) ③ 단계 진전 ④ 회사·적응증 상위 ⑤ 곧 끝나는 임상
   숫자는 모두 PHAROS 수집 기록 기준(실데이터). 109·111·112·113·115번 SQL 필요 */
(function () {
  const { $, esc, n, today, cName, PH } = UI;
  const CATS = ["신규 허가", "임상 승인(IND)", "임상 2상", "임상 3상", "허가 신청", "발매(Cortellis)", "임상 결과 공개"];
  const COUNTRIES = ["CN", "IN", "IL", "KR"];
  const ym = (d) => d.slice(0, 7);
  const S = { m: ym(today()) };
  const monthRange = (m) => { const [y, mo] = m.split("-").map(Number); const last = new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
    const t = today(); return { from: `${m}-01`, to: last > t ? t : last }; };

  async function render(main) {
    const { from, to } = monthRange(S.m);
    main.innerHTML = `<div class="noprint"><h1>월간 요약 보고</h1><p class="sub">한 달을 고르면 보고서 한 장으로 정리합니다. ‘인쇄·PDF’로 저장해 공유할 수 있습니다.</p>
      <div class="bar"><input type="month" id="m" value="${esc(S.m)}"><button class="btn pri" id="pr">인쇄·PDF 저장</button></div></div>
      <article class="report" id="rep"><div class="loading">보고서를 만드는 중…</div></article>`;
    $("#m").addEventListener("change", (e) => { S.m = e.target.value || ym(today()); render(main); });
    $("#pr").addEventListener("click", () => window.print());
    const safe = (p) => p.catch((e) => ({ __err: e }));
    const [sum, sel, prog, cos, inds, up] = await Promise.all([
      safe(API.summary(from, to, "official")), safe(SELECT.run({ to })), safe(API.progress(from, to)),
      safe(API.topCompanies(from, to, "official")), safe(API.topIndications(from, to, "official")), safe(API.upcoming(60)),
    ]);
    const err = (x) => x && x.__err ? `<div class="needfix block">${esc(x.__err.message)}</div>` : "";
    const get = (c, k) => Number(((sum.__err ? [] : sum).find((r) => r.country === c && r.category === k) || {}).cnt || 0);
    const top = sel.__err ? [] : sel.d30.a.slice(0, 10);
    const progs = prog.__err ? [] : prog.slice(0, 15);
    const tot = (k) => COUNTRIES.reduce((a, c) => a + get(c, k), 0);
    $("#rep").innerHTML = `
      <header class="rh"><div><h1>PHAROS 월간 요약 — ${esc(S.m.replace("-", "년 "))}월</h1><div class="small">기간 ${esc(from)} ~ ${esc(to)} · 공식 일자 기준 · 작성 ${esc(today())}</div></div></header>
      <section><h2>1. 한눈에 보기</h2>
        <ul class="kpi"><li><b>${n(tot("신규 허가"))}</b><span>신규 허가</span></li><li><b>${n(tot("임상 승인(IND)"))}</b><span>임상 승인</span></li>
          <li><b>${n(tot("임상 3상"))}</b><span>임상 3상</span></li><li><b>${n(tot("허가 신청"))}</b><span>허가 신청</span></li>
          <li><b>${n(top.length)}</b><span>우선 검토 후보(A)</span></li><li><b>${n(progs.length)}</b><span>단계 진전</span></li></ul></section>
      <section><h2>2. 나라별 집계</h2>${err(sum)}
        <table class="sumt"><thead><tr><th>나라</th>${CATS.map((k) => `<th class="r">${esc(k)}</th>`).join("")}</tr></thead><tbody>
        ${COUNTRIES.map((c) => `<tr><td><b>${esc(cName(c))}</b></td>${CATS.map((k) => `<td class="r num">${n(get(c, k))}</td>`).join("")}</tr>`).join("")}
        <tr class="tot"><td>합계</td>${CATS.map((k) => `<td class="r num">${n(tot(k))}</td>`).join("")}</tr></tbody></table></section>
      <section><h2>3. 우선 검토 후보(개량신약·차별화)</h2>${err(sel)}
        ${top.length ? `<table><thead><tr><th>등급</th><th>성분·제형</th><th>차별점</th><th>허가 나라</th><th>허가일</th><th>근거</th></tr></thead><tbody>
          ${top.map((c) => `<tr><td><b>${esc(c.g)}</b> ${esc(c.total)}점</td><td><b>${esc(c.name)}</b> ${esc(c.n.form || "")}</td><td>${esc(c.types.join(", "))}</td>
            <td>${esc(c.countryKo)}</td><td class="num">${esc(c.day || "-")}</td><td class="small">${esc(c.notes.join(" · ").slice(0, 90))}</td></tr>`).join("")}</tbody></table>
          <p class="small">점수는 자동 초안(시장성·개발 요건은 담당자 입력 전 '보통'). ${sel.coverage < sel.cfg.krCoverageMin ? "국내 허가정보 적재 중이라 일부는 판정 보류." : ""}</p>`
          : `<p class="small">이 기간 우선 검토 후보가 없습니다.</p>`}</section>
      <section><h2>4. 개발 단계 진전</h2>${err(prog)}
        ${progs.length ? `<table><thead><tr><th>나라</th><th>약</th><th>이전 → 새 단계</th><th>새 기록 일자</th></tr></thead><tbody>
          ${progs.map((x) => `<tr><td>${esc(cName(x.country))}</td><td><b>${esc(x.drug)}</b></td><td>${esc(x.from_label)} → <b>${esc(x.to_label)}</b></td><td class="num">${esc(x.new_date || "-")}</td></tr>`).join("")}</tbody></table>`
          : `<p class="small">이 기간 단계 진전이 확인된 약이 없습니다.</p>`}</section>
      <section class="two"><div><h2>5. 회사별 상위(임상 3상·허가 신청·신규 허가)</h2>${err(cos)}
          ${COUNTRIES.map((c) => { const xs = (cos.__err ? [] : cos).filter((x) => x.country === c && x.category !== "임상 승인(IND)").sort((a, b) => b.cnt - a.cnt).slice(0, 5);
            return xs.length ? `<p class="small"><b>${esc(cName(c))}</b>: ${xs.map((x) => `${esc(x.company)}(${esc(x.category)} ${n(x.cnt)})`).join(", ")}</p>` : ""; }).join("") || '<p class="small">기록 없음</p>'}</div>
        <div><h2>6. 적응증 상위</h2>${err(inds)}
          ${COUNTRIES.map((c) => { const xs = (inds.__err ? [] : inds).filter((x) => x.country === c).slice(0, 5);
            return xs.length ? `<p class="small"><b>${esc(cName(c))}</b>: ${xs.map((x) => `${esc(x.indication)}(${n(x.cnt)})`).join(", ")}</p>` : ""; }).join("") || '<p class="small">기록 없음</p>'}</div></section>
      <section><h2>7. 다음 달 지켜볼 것 — 곧 끝나는 임상(60일 안, 2상 이상)</h2>${err(up)}
        ${!up.__err && up.length ? `<table><thead><tr><th>주요 종료일</th><th>나라</th><th>단계</th><th>약·임상</th><th>회사</th></tr></thead><tbody>
          ${up.slice(0, 15).map((r) => `<tr><td class="num">${esc(r.primary_end)}</td><td>${esc(cName(r.country))}</td><td>${esc(PH[r.phase] || r.phase || "-")}</td><td>${esc(String(r.title || "").slice(0, 60))}</td><td class="small">${esc(String(r.company || "").slice(0, 40))}</td></tr>`).join("")}</tbody></table>`
          : `<p class="small">해당 임상이 없습니다.</p>`}</section>
      <footer class="small">출처: 중국(ClinicalTrials.gov·상장사 공시) · 인도(CDSCO·ClinicalTrials.gov) · 이스라엘(보건부·의약품 DB·MyTrial·ClinicalTrials.gov) · 국내(식약처 공공데이터) · Cortellis(올린 자료). 중국 공식 허가정보는 자동 수집 불가.</footer>`;
  }
  UI.boot("report", render);
})();
