/* 4. 관심 품목 추적 */
(function () {
  const { $, esc, n, recordTable, bindRows, fail, getCountry, cName, countrySrc, countryBar, bindCountryBar } = UI;
  let C = getCountry();
  async function render(main) {
    const cs = countrySrc(C);
    main.innerHTML = `<h1>관심 품목 추적${C !== "all" ? ` — ${esc(cName(C))}` : ""}</h1><p class="sub">성분명·제품명·개발코드·회사명(중문·영문)을 등록하면 고른 나라의 출처에서 일치하는 자료를 모아 보여줍니다. 등록한 키워드는 나라와 관계없이 공통입니다.</p>
      ${countryBar(C)}
      <div class="card"><form class="bar" id="f"><input id="kw" class="kw" placeholder="예: 司美格鲁肽, Semaglutide, BL-M07D1, 恒瑞" required maxlength="100">
      <input id="note" placeholder="메모(선택)" maxlength="200"><button class="btn pri">추가</button></form><div id="list"><div class="loading">불러오는 중…</div></div></div><div id="hits"></div>`;
    bindCountryBar(main, (c) => { C = c; render(main); });
    $("#f").addEventListener("submit", async (e) => { e.preventDefault(); try { await API.addWatch($("#kw").value.trim(), $("#note").value.trim() || null); render(main); } catch (er) { fail(main, er); } });
    try {
      const ws = await API.watchlist();
      const counts = await Promise.all(ws.map((w) => API.records({ q: w.keyword, sources: cs, pageSize: 1 }).then((r) => r.count).catch(() => null)));
      $("#list").innerHTML = ws.length ? `<table><thead><tr><th>키워드</th><th>메모</th><th>일치 건수</th><th>등록일</th><th></th></tr></thead><tbody>${ws.map((w, i) => `<tr data-i="${i}">
        <td><b>${esc(w.keyword)}</b></td><td>${esc(w.note || "")}</td><td class="num">${n(counts[i])}</td><td class="num">${esc((w.created_at || "").slice(0, 10))}</td>
        <td><button class="btn" data-del="${esc(w.id)}">삭제</button></td></tr>`).join("")}</tbody></table>` : `<div class="empty">등록된 관심 품목이 없습니다.</div>`;
      main.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async (e) => {
        e.stopPropagation(); try { await API.delWatch(Number(b.dataset.del)); render(main); } catch (er) { fail(main, er); } }));
      main.querySelectorAll("tr[data-i]").forEach((tr) => tr.addEventListener("click", () => showHits(ws[Number(tr.dataset.i)].keyword)));
      if (ws[0]) showHits(ws[0].keyword);
    } catch (e) { fail(main, e); }
    async function showHits(k) {
      const res = await API.records({ q: k, sources: cs, pageSize: 100 });
      $("#hits").innerHTML = `<div class="card"><div class="sec mt0"><h2>‘${esc(k)}’ 일치 자료</h2><span class="n">${n(res.count)}건</span></div><div id="ht"></div></div>`;
      $("#ht").innerHTML = recordTable(res.rows); bindRows($("#ht"), res.rows);
    }
  }
  UI.boot("watch", render);
})();
