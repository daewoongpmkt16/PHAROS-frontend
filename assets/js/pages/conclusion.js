/* 오늘의 결론(첫 화면) — 화면설계서 2장 M1~M5
   신규 허가 → 차별화 제품 후보 → 우선 검토 품목. 수치는 모두 실데이터로 계산(예시 수치 없음). */
(function () {
  const { $, esc, n, fmtTs, today } = UI;
  const FAIL_SRC = /^(in_cdsco_(newdrug|addl|rdna_mm|vac_mfg|scc_mfg)|il_moh_new|il_idr_list|cn_disc_a|cn_disc_hk)$/;


  /* 수집이 끊긴 나라: 허가 출처의 마지막 실행이 실패·차단이면 국가와 마지막 정상 수집 시각 */
  function failNote() {
    const bad = UI.SOURCES.filter((s) => FAIL_SRC.test(s.id) && s.enabled !== false && /failed|blocked/.test(s.last_status || ""));
    if (!bad.length) return "";
    const by = {};
    bad.forEach((s) => { const c = UI.cName(s.country); (by[c] = by[c] || []).push(s); });
    return `<div class="xfail">수집 실패: ${Object.entries(by).map(([c, ss]) => `<b>${esc(c)}</b> ${esc(ss.map((s) => s.name_ko).join(", "))} — 마지막 정상 수집 ${esc(ss.map((s) => s.last_success_at ? fmtTs(s.last_success_at).slice(0, 16) : "없음").sort()[0])}`).join(" · ")}</div>`;
  }

  function funnel(m, period) {
    const t = period.k === "today" ? "오늘의 신규 허가" : `${period.l} 신규 허가`;
    return `<div class="funnel">
        <div class="fstep f1"><div class="fl">${esc(t)}</div><div class="fn">${n(m.s1)}<small>건</small></div><div class="fs">인도·이스라엘·중국 · PHAROS 최초 확인일 기준</div></div>
        <div class="fstep f2"><div class="fl">차별화 제품 후보</div><div class="fn">${n(m.s2)}<small>건</small></div><div class="fs">국내 제품과 다른 점이 있는 품목(확인 필요 포함)</div></div>
        <div class="fstep f3"><div class="fl">우선 검토 품목</div><div class="fn">${n(m.a.length)}<small>건</small></div><div class="fs">지금 검토를 시작할 품목(A등급)</div></div>
      </div>
      <div class="fgap"><div>국내와 같은 제품·제네릭 <b>${n(m.same)}건 제외</b></div>
        <div>${m.rights ? `한국 판권 계약 <b>${n(m.rights)}건 제외</b> · ` : ""}추가 확인이 필요한 품목 <b>${n(m.bc + m.check)}건 보류</b>
          <span class="small">(B·C등급 ${n(m.bc)} · 정보 부족 ${n(m.check)})</span></div></div>`;
  }

  const krBox = (c) => {
    const k = c.closest;
    const combo = c.type === "복합 조합" ? (c.krComboMax > 1 ? [`${c.krComboMax}제 복합제`, "+ 단일제"] : ["단일제만"]) : null;
    const krLine = combo || (k ? [k.formCat || "제형 미상", k.strengths.slice(0, 2).join("·"), k.freq ? `1일 ${k.freq}회` : ""].filter(Boolean)
      : [c.type === "국내 미도입 성분" ? "국내 허가 없음" : "-"]);
    const me = c.type === "복합 조합" ? [`${c.n.bases.length}제 복합제`, c.n.form || ""].filter(Boolean) : [c.n.form || "제형 미상", c.n.strengths.slice(0, 2).join("·"), c.n.freq ? `1일 ${c.n.freq}회` : ""].filter(Boolean);
    return `<div class="cmp"><div class="cb kr"><span>국내 제품</span>${krLine.map((x) => `<div>${esc(x)}</div>`).join("")}</div><div class="ar">→</div>
      <div class="cb me"><span>이 제품</span>${me.map((x) => `<b>${esc(x)}</b>`).join("")}</div></div>`;
  };
  function headline(c) {
    if (c.review && c.review.summary) return c.review.summary;
    const k = c.closest;
    return ({
      "국내 미도입 성분": `국내에 허가되지 않은 성분`,
      "복합 조합": `국내에 없는 ${c.n.bases.length}제 조합 복합제`,
      "제형 차이": k && k.formCat ? `국내 ${k.formCat}뿐인 성분을 ${c.n.form || "다른 제형"}으로` : `국내와 다른 제형(${c.n.form || "-"})`,
      "염 차이": `같은 성분, 다른 염(${c.n.salts.join(", ") || "-"})`,
      "용량 차이": `국내에 없는 함량 ${c.n.strengths.slice(0, 2).join("·")}`,
    })[c.type] || c.type;
  }
  const nextStep = (c) => (c.review && c.review.next_step) || (!c.review || !c.review.rights || /확인 (필요|전)/.test(c.review.rights) ? "판권·특허 확인" : "국내 허가 요건 확인");
  function card(c, i) {
    const reason = (c.review && c.review.reasons && c.review.reasons.diff) || c.notes.join(" · ") || "-";
    return `<a class="pcard" href="eval.html?k=${encodeURIComponent(c.key)}">
      <div class="ph"><span class="rk">${i + 1}</span><b class="ell">${esc(c.indication ? String(c.indication).split(/[.;:(]|\bis indicated\b/i)[0].slice(0, 60) || c.name : c.name)}</b><span class="small">${esc(c.countryKo)} 허가</span></div>
      <div class="hl">${esc(headline(c))}</div>
      <div class="small">${esc(c.name)} ${esc(c.n.form || "")}</div>
      <div class="dt">차별점: ${esc(c.types.join(" · "))}${c.marketFlag ? ` <span class="tag t-wait">${esc(c.marketFlag)}</span>` : ""}</div>
      ${krBox(c)}
      <div class="mk"><div><b>잠재 시장성</b><div class="small">${esc((c.review && c.review.market_text) ? "담당자 입력" : "시장 규모 출처 미정")}</div></div>
        <div class="mv">${esc((c.review && c.review.market_text) || "자료 없음")}</div></div>
      <div class="why"><b>검토할 이유</b><div>${esc(reason)}</div></div>
      <div class="nx"><span>다음 확인</span><b>${esc(nextStep(c))}</b></div>
      <div class="small mt8">점수 ${esc(c.total)}점 (${c.auto ? "자동 초안" : "담당자 평가"}) · 공식 허가일 ${esc(c.day || "-")} · 최초 확인 ${esc(c.firstSeen)}</div></a>`;
  }

  UI.boot("conclusion", async (main) => {
    const day = today();
    main.innerHTML = SELECT.head("c", day) + `<div class="loading">해외 신규 허가와 국내 허가 품목을 비교하는 중…</div>`;
    if (API.mode === "demo") { main.innerHTML = SELECT.head("c", day) + `<div class="notice">샘플 모드에서는 계산하지 않습니다. 실데이터로 로그인하세요.</div>`; return; }
    const warns = [];
    const res = await SELECT.run({ to: day, warn: (w) => warns.push(w) });
    const m = res.main, top = m.a.slice(0, 3);
    const alt = !m.a.length ? res.d30.a.slice(0, 3) : [];
    const notes = [];
    if (res.krErr) notes.push(`국내 허가 품목 비교에 실패했습니다(그동안 모든 품목이 '확인 필요'): ${res.krErr.message || res.krErr}${res.krErr.code ? " [" + res.krErr.code + "]" : ""}`);
    else if (res.coverage < res.cfg.krCoverageMin) notes.push(`식약처 허가정보 적재 중: ${n(res.krCount)} / ${n(res.krTotal || 0)}품목(${Math.round(res.coverage * 100)}%). 다 채워질 때까지 '국내에 없음'은 '확인 필요'로 보류합니다.`);
    warns.forEach((w) => notes.push(w));
    main.innerHTML = SELECT.head("c", day) + `
      ${notes.map((x) => `<div class="needfix block">${esc(x)}</div>`).join("")}
      ${res.period.k !== "today" ? `<div class="needfix block">오늘 PHAROS가 처음 확인한 신규 허가가 0건이라 <b>${esc(res.period.l)}</b> 결과를 보여 줍니다.</div>` : ""}
      ${funnel(m, res.period)}${failNote()}
      <div class="listhead xlh"><h2>우선 검토 품목 ${n(m.a.length)}건${m.a.length > 3 ? ` <span class="small">(점수 상위 3건 · 외 ${n(m.a.length - 3)}건)</span>` : ""}</h2>
        <a class="btn pri" href="eval.html${top[0] ? `?k=${encodeURIComponent(top[0].key)}` : ""}">임상·허가정보와 세부 평가 보기</a></div>
      ${top.length ? `<div class="pcards">${top.map(card).join("")}</div>`
        : `<div class="card empty">${esc(res.period.l)}은 우선 검토 품목이 없습니다.${alt.length ? " 최근 30일의 우선 검토 품목을 보여 줍니다." : ""}
            ${res.coverage < res.cfg.krCoverageMin ? `<br><span class="small">국내 허가정보가 다 채워질 때까지 차별점 판정을 보류 중입니다 — 잠정 후보 ${n(res.cands.filter((c) => c.tentative).length)}건은 <a href="eval.html?show=check">품목별 상세·평가</a>에서 볼 수 있습니다.</span>` : ""}</div>
           ${alt.length ? `<div class="pcards">${alt.map(card).join("")}</div>` : ""}`}
      <div class="xfoot"><span>최근 30일 누적: 신규 허가 ${n(res.d30.s1)}건, 차별화 후보 ${n(res.d30.s2)}건, <b>우선 검토 ${n(res.d30.a.length)}건</b></span>
        <span class="small">구축 단계: 시장 규모 출처 미정(보통으로 계산) · 판권·특허·검토 이력은 담당자 입력 · 중국 공식 허가정보는 수집 불가(상장사 공시만)</span></div>
      <p class="small">원자료는 <a href="eval.html?show=all">품목별 상세·평가</a>(제외된 품목 포함)와 메뉴 1~7에서 그대로 볼 수 있습니다.
        제외 사유(최근 30일): ${esc(Object.entries(res.s30.excluded).map(([k, v]) => `${k} ${v}건`).join(" · ") || "없음")}</p>`;
  });
})();
