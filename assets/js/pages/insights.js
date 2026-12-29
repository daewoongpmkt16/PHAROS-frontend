/* 인사이트 — 지금 모인 데이터로 BD가 바로 볼 만한 것을 한 화면에
   ① 회사별 상위(신규 허가·임상 승인·3상·허가 신청) ② 적응증 상위 ③ 곧 끝나는 임상·최근 결과 공개
   ④ 국내 임상 승인의 원개발 국가·회사 ⑤ 인도 전문가위원회(SEC) 권고 유형 ⑥ 이스라엘 허가심사 중 성분
   115번 SQL 필요(①②③④). 모든 숫자는 PHAROS 수집 기록 기준이며, 행을 누르면 원본 기록 */
(function () {
  const { $, $$, esc, n, addDays, today, cName, srcName, openDetail, PH } = UI;
  const COUNTRIES = ["CN", "IN", "IL", "KR"];
  const S = { days: 90, cat: "임상 3상" };
  const need = (e) => `<div class="needfix block">${esc(/function|does not exist|schema cache/i.test(e.message) ? "115번 SQL 을 실행해 주세요. " : "")}${esc(e.message)}</div>`;

  /* 인도 SEC 권고 문구 → 유형(영문 원문 기준 단어 찾기) */
  const SEC_TYPES = [
    ["현지(인도) 임상 면제", /waiv|exempt/i], ["3상 임상 요구", /phase\s*(iii|3)\b[^.]{0,80}(conduct|required|submit)|conduct[^.]{0,60}phase\s*(iii|3)/i],
    ["생동성(BA/BE) 시험 요구", /\bBA\b|\bBE\b|bioequival|bioavailab/i], ["시판 후 4상·PSUR", /phase\s*(iv|4)|PMS|post[-\s]?marketing|PSUR/i],
    ["프로토콜 수정 요구", /revis|modif|amend[^.]{0,40}protocol|protocol[^.]{0,40}(revis|modif)/i],
    ["추가 자료 요청", /additional (data|information|document)|submit[^.]{0,40}(data|justification|clarification)/i],
    ["승인 권고", /recommend(ed)? (for )?(the )?(grant|approval|permission)|recommended to grant/i],
    ["승인 불가·보류", /not recommend|reject|deferr|not (be )?considered/i],
  ];

  async function render(main) {
    const to = today(), from = addDays(to, -(S.days - 1));
    main.innerHTML = `<h1>인사이트</h1>
      <p class="sub">지금까지 모은 기록으로 경쟁 동향·개발 타이밍·규제 경향을 봅니다. 기준: 공식 일자 · ${esc(from)} ~ ${esc(to)}</p>
      <div class="bar"><div class="seg" id="days">${[30, 90, 365].map((d) => `<button data-d="${d}" class="${S.days === d ? "on" : ""}">최근 ${d === 365 ? "1년" : d + "일"}</button>`).join("")}</div></div>
      <div class="igrid">
        <div class="card"><div class="listhead nb"><h2>회사별 상위</h2><select id="cat">${["임상 3상", "신규 허가", "허가 신청", "임상 승인(IND)"].map((k) => `<option ${S.cat === k ? "selected" : ""}>${k}</option>`).join("")}</select></div><div id="co"><div class="loading">세는 중…</div></div></div>
        <div class="card"><div class="listhead nb"><h2>적응증 상위</h2><span class="small">임상 2·3상·허가 신청·신규 허가 기준 · 괄호는 3상 이상</span></div><div id="ind"><div class="loading">세는 중…</div></div></div>
      </div>
      <div class="card"><div class="listhead nb"><h2>곧 끝나는 임상 (결과 발표 후보)</h2><span class="small">주요 종료일이 앞으로 90일 안 · 2상 이상 · 진행 중(ClinicalTrials.gov)</span></div><div id="up"><div class="loading">찾는 중…</div></div></div>
      <div class="card"><div class="listhead nb"><h2>최근 임상 결과 공개</h2><span class="small">기간 안에 ClinicalTrials.gov 에 결과가 처음 올라온 임상</span></div><div id="res"><div class="loading">찾는 중…</div></div></div>
      <div class="igrid">
        <div class="card"><div class="listhead nb"><h2>국내 임상 승인 — 원개발 국가·회사</h2><span class="small">식약처 임상시험 계획 승인(기간 내 승인일)</span></div><div id="kr"><div class="loading">세는 중…</div></div></div>
        <div class="card"><div class="listhead nb"><h2>인도 전문가위원회(SEC) 권고 유형</h2><span class="small">회의록 문구에서 찾은 유형별 건수 · 예시를 누르면 원문</span></div><div id="sec"><div class="loading">세는 중…</div></div></div>
      </div>
      <div class="card"><div class="listhead nb"><h2>이스라엘 허가심사 중 성분</h2><span class="small">곧 허가될 수 있는 후보(이스라엘 보건부 목록, 최근 수집분)</span></div><div id="il"><div class="loading">불러오는 중…</div></div></div>`;
    $$("#days button").forEach((b) => b.addEventListener("click", () => { S.days = +b.dataset.d; render(main); }));
    $("#cat").addEventListener("change", (e) => { S.cat = e.target.value; companies(from, to); });
    const openRow = (box, rows) => $$(`${box} tr[data-i]`).forEach((tr) => tr.addEventListener("click", async (e) => {
      if (e.target.tagName === "A") return; const r = rows[+tr.dataset.i]; const full = r.data ? r : await API.recordById(r.id); if (full) openDetail(full); }));

    companies(from, to);
    API.topIndications(from, to, "official").then((rows) => {
      $("#ind").innerHTML = COUNTRIES.map((c) => { const xs = rows.filter((x) => x.country === c).slice(0, 8);
        return `<div class="ic"><b>${esc(cName(c))}</b>${xs.length ? `<ol class="small">${xs.map((x) => `<li>${esc(x.indication)} <span class="muted">${n(x.cnt)}건${x.late ? ` (${n(x.late)})` : ""}</span></li>`).join("")}</ol>` : `<div class="small muted">기록 없음</div>`}</div>`; }).join("");
    }).catch((e) => { $("#ind").innerHTML = need(e); });

    API.upcoming(90).then((rows) => {
      $("#up").innerHTML = rows.length ? `<div class="counts">${n(rows.length)}건</div><table><thead><tr><th>주요 종료일</th><th>나라</th><th>단계</th><th>약·임상</th><th>회사</th><th>적응증</th></tr></thead><tbody>
        ${rows.slice(0, 60).map((r, i) => `<tr data-i="${i}"><td class="num">${esc(r.primary_end)}</td><td class="nw">${esc(cName(r.country))}</td><td class="nw">${esc(PH[r.phase] || r.phase || "-")}</td>
          <td><b>${esc(String(r.title || "").slice(0, 60))}</b>${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ""}</td><td class="small">${esc(String(r.company || "").slice(0, 40))}</td><td class="small">${esc(String(r.indication || "").slice(0, 50))}</td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">앞으로 90일 안에 끝나는 2상 이상 진행 중 임상이 없습니다.</div>`;
      openRow("#up", rows);
    }).catch((e) => { $("#up").innerHTML = need(e); });

    Promise.all(COUNTRIES.map((c) => API.summaryItems(from, to, "official", c, "임상 결과 공개").catch(() => []))).then((parts) => {
      const rows = parts.flat().sort((a, b) => String((b.data || {})["결과 최초 게시일"] || "").localeCompare(String((a.data || {})["결과 최초 게시일"] || "")));
      $("#res").innerHTML = rows.length ? `<div class="counts">${n(rows.length)}건</div><table><thead><tr><th>결과 게시일</th><th>단계</th><th>약·임상</th><th>회사</th><th>적응증</th><th>출처</th></tr></thead><tbody>
        ${rows.slice(0, 60).map((r, i) => `<tr data-i="${i}"><td class="num">${esc((r.data || {})["결과 최초 게시일"] || "-")}</td><td class="nw">${esc(PH[r.phase] || r.phase || "-")}</td>
          <td><b>${esc(String(r.title || "").slice(0, 60))}</b>${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">결과 ↗</a>` : ""}</td><td class="small">${esc(String(r.company || "").slice(0, 40))}</td>
          <td class="small">${esc(String(r.indication || "").slice(0, 50))}</td><td class="small">${esc(srcName(r.source_id))}</td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">기간 안에 결과가 공개된 임상이 없습니다.</div>`;
      openRow("#res", rows);
    });

    API.krCtOrigin(from, to).then((rows) => {
      const by = {}; rows.forEach((x) => { by[x.origin_country] = (by[x.origin_country] || 0) + Number(x.cnt); });
      const tot = Object.values(by).reduce((a, b) => a + b, 0);
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8);
      $("#kr").innerHTML = tot ? `<div class="counts">승인 ${n(tot)}건</div><div class="bars">${top.map(([k, v]) => `<div class="brow"><span>${esc(k)}</span><div class="bar"><i data-w="${(v / top[0][1]) * 100}"></i></div><b>${n(v)}</b><span class="small muted">${Math.round((v / tot) * 100)}%</span></div>`).join("")}</div>
        <div class="small mt8"><b>상위 원개발사</b>: ${rows.slice(0, 10).map((x) => `${esc(x.developer)} ${n(x.cnt)}`).join(" · ")}</div>` : `<div class="empty">기간 안 국내 임상 승인이 없습니다.</div>`;
      UI.applyWidths($("#kr"));
    }).catch((e) => { $("#kr").innerHTML = need(e); });

    API.records({ source: "in_cdsco_sec", from, to, pageSize: 1000 }).then((res) => {
      const rows = (res.rows || res).filter((r) => !UI.isDocRow(r));
      const hits = SEC_TYPES.map(([l, re]) => ({ l, xs: rows.filter((r) => re.test(JSON.stringify(r.data || {}) + " " + (r.status || ""))) }));
      $("#sec").innerHTML = rows.length ? `<div class="counts">권고 ${n(rows.length)}건 중</div><table><tbody>${hits.map((h, k) => `<tr><td>${esc(h.l)}</td><td class="r num">${n(h.xs.length)}</td>
        <td class="small">${h.xs.slice(0, 2).map((r, j) => `<a href="#" data-k="${k}" data-j="${j}">${esc(String(r.title || r.ingredient || "").slice(0, 30))}</a>`).join(" · ")}</td></tr>`).join("")}</tbody></table>
        <p class="small">문구에서 단어를 찾아 센 것이라 한 권고가 여러 유형에 들 수 있습니다.</p>` : `<div class="empty">기간 안 SEC 회의록 권고가 없습니다.</div>`;
      $$("#sec a[data-k]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openDetail(hits[+a.dataset.k].xs[+a.dataset.j]); }));
    }).catch((e) => { $("#sec").innerHTML = need(e); });

    API.records({ source: "il_moh_molecules", pageSize: 100, order: { col: "first_seen_at", asc: false } }).then((res) => {
      const rows = res.rows || res;
      $("#il").innerHTML = rows.length ? `<table><thead><tr><th>성분</th><th>제품·회사</th><th>최초 확인</th></tr></thead><tbody>${rows.map((r, i) => `<tr data-i="${i}"><td><b>${esc(r.ingredient || r.title || "-")}</b></td>
        <td class="small">${esc([r.title !== r.ingredient ? r.title : null, r.company].filter(Boolean).join(" · ").slice(0, 80))}</td><td class="num">${esc(r.first_seen_date || "-")}</td></tr>`).join("")}</tbody></table>
        <p class="small">이스라엘 수집은 GitHub 실행 시간 초기화(1월 1일) 뒤 다시 갱신됩니다.</p>` : `<div class="empty">기록이 없습니다.</div>`;
      openRow("#il", rows);
    }).catch((e) => { $("#il").innerHTML = need(e); });
  }

  async function companies(from, to) {
    const box = $("#co");
    box.innerHTML = `<div class="loading">세는 중…</div>`;
    try {
      const rows = (await API.topCompanies(from, to, "official")).filter((x) => x.category === S.cat);
      box.innerHTML = COUNTRIES.map((c) => { const xs = rows.filter((x) => x.country === c).slice(0, 8);
        return `<div class="ic"><b>${esc(cName(c))}</b>${xs.length ? `<ol class="small">${xs.map((x) => `<li>${esc(x.company)} <span class="muted">${n(x.cnt)}건</span></li>`).join("")}</ol>` : `<div class="small muted">기록 없음</div>`}</div>`; }).join("");
    } catch (e) { box.innerHTML = need(e); }
  }
  UI.boot("insights", render);
})();
