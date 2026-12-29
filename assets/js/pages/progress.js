/* 단계 변화 — ① 약 단위 진전(같은 나라·같은 약의 이전 기록보다 높은 단계가 새로 나타남)  ② 기록의 단계·상태 칸 변경(이전 → 이후)
   111번 SQL(pharos_progress) 필요. 같은 약 판단은 성분명·개발코드 일치라 표기가 다르면 놓칠 수 있음 → 원자료 링크를 함께 둠 */
(function () {
  const { $, $$, esc, n, fmtTs, addDays, today, fail, getCountry, cName, countrySrc, countryBar, bindCountryBar, changeSummary, srcName, openDetail } = UI;
  const S = { days: 30, c: getCountry() };
  /* 단계·상태 + 주요 마일스톤(임상 결과 공개, 종료일, 허가 상태 등) */
  const STAGE_FIELDS = ["phase", "status", "stage", "event_type", "approval_no", "상태", "진행 상태", "허가 상태", "결과 공개", "결과 최초 게시일",
    "주요 종료일", "종료일", "임상 단계", "허가일", "허가번호", "심사 결론"];

  async function render(main) {
    const to = today(), from = addDays(to, -(S.days - 1));
    main.innerHTML = `<h1>단계 변화·마일스톤${S.c !== "all" ? ` — ${esc(cName(S.c))}` : ""}</h1>
      <p class="sub">약이 다음 단계로 넘어간 것(예: 1상 → 2상, 3상 → 허가)과, 이미 받은 기록의 단계·상태가 바뀐 것을 모아 봅니다. 기준: PHAROS 최초 확인일·변경 감지일.</p>
      ${countryBar(S.c)}
      <div class="bar"><div class="seg" id="days">${[7, 30, 90].map((d) => `<button data-d="${d}" class="${S.days === d ? "on" : ""}">최근 ${d}일</button>`).join("")}</div>
        <span class="small">${esc(from)} ~ ${esc(to)}</span></div>
      <div class="card"><div class="listhead nb"><h2>약 단위 진전</h2><span class="small">같은 나라에서 같은 약(성분명·개발코드)의 이전 기록보다 높은 단계가 새로 나타난 경우</span></div><div id="pg"><div class="loading">계산 중…</div></div></div>
      <div class="card"><div class="listhead nb"><h2>단계·상태·마일스톤 변경</h2><span class="small">이미 받은 기록(같은 임상·허가 번호)의 단계·상태·허가번호가 바뀌거나, 임상 결과 공개·종료일 같은 마일스톤이 생긴 경우</span></div><div id="ch"><div class="loading">불러오는 중…</div></div></div>`;
    bindCountryBar(main, (c) => { S.c = c; render(main); });
    $$("#days button").forEach((b) => b.addEventListener("click", () => { S.days = +b.dataset.d; render(main); }));
    const srcs = countrySrc(S.c);
    const open = async (id) => { try { const r = await API.recordById(id); if (r) openDetail(r); } catch (e) { fail(main, e); } };

    API.progress(from, to).then((rows) => {
      if (S.c !== "all") rows = rows.filter((x) => x.country === S.c);
      $("#pg").innerHTML = rows.length ? `<div class="counts">${n(rows.length)}건</div><table><thead><tr><th>나라</th><th>약(성분·개발코드)</th><th>이전 단계</th><th></th><th>새 단계</th><th>새 기록 일자</th></tr></thead><tbody>
        ${rows.map((x) => `<tr><td class="nw">${esc(cName(x.country))}</td><td><b>${esc(x.drug)}</b>${x.dev_code && x.dev_code !== x.drug ? `<div class="small">${esc(x.dev_code)}</div>` : ""}</td>
          <td><span class="tag">${esc(x.from_label)}</span><div class="small"><a href="#" data-id="${x.prev_id}">${esc(String(x.prev_title || "").slice(0, 50))}</a> · ${esc(srcName(x.prev_source))} · ${esc(x.prev_date || "-")}</div></td>
          <td class="ar">→</td>
          <td><span class="tag t-ok">${esc(x.to_label)}</span><div class="small"><a href="#" data-id="${x.new_id}">${esc(String(x.new_title || "").slice(0, 50))}</a> · ${esc(srcName(x.new_source))}</div></td>
          <td class="num">${esc(x.new_date || "-")}<div class="small">확인 ${esc(x.new_first_seen || "")}</div></td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">이 기간에 단계가 올라간 약이 없습니다.</div>`;
      $$("#pg a[data-id]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); open(+a.dataset.id); }));
    }).catch((e) => { $("#pg").innerHTML = `<div class="needfix block">${esc(/function|does not exist|schema cache/i.test(e.message) ? "111번 SQL 을 실행해 주세요. " : "")}${esc(e.message)}</div>`; });

    API.changes({ type: "changed", sources: srcs, from, to, fields: STAGE_FIELDS, pageSize: 300 }).then((res) => {
      $("#ch").innerHTML = res.rows.length ? `<div class="counts">${n(res.count)}건</div><table><thead><tr><th>감지 시각</th><th>품목</th><th>바뀐 내용(이전 → 이후)</th><th>출처</th></tr></thead><tbody>
        ${res.rows.map((c) => `<tr><td class="num">${esc(fmtTs(c.detected_at).slice(0, 16))}</td><td><a href="#" data-id="${c.record_id}"><b>${esc(c.title || "")}</b></a><div class="small">${esc(c.accept_no || "")}</div></td>
          <td>${changeSummary(c).filter((x) => x).map((x) => `<div><b>${esc(x.label)}</b>: ${esc(x.text)}</div>`).join("")}</td><td class="small">${esc(c.source_name || "")}</td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">이 기간에 단계·상태가 바뀐 기록이 없습니다.</div>`;
      $$("#ch a[data-id]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); open(+a.dataset.id); }));
    }).catch((e) => { $("#ch").innerHTML = `<div class="needfix block">${esc(e.message)}</div>`; });
  }
  UI.boot("progress", render);   // 기간별 '임상 결과 공개' 건수는 국가·기간별 집계 화면에
})();
