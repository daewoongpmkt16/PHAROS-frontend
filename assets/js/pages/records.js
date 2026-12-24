/* 2. 중국 임상·허가정보 — 탭·검색·기간·정렬·CSV (조건은 주소에 남아 공유·새로고침 가능) */
(function () {
  const { $, esc, n, addDays, today, qs, TABS, recordTable, keyTable, keyCols, srcName, bindRows, sourceOptions, downloadCsv, fail } = UI;
  const p = qs();
  const S = { tab: p.get("tab") || "all", source: p.get("source") || "", q: p.get("q") || "", from: p.get("from") || "", to: p.get("to") || "",
    dateField: p.get("df") === "first_seen" ? "first_seen" : "official", lateOnly: p.get("late") === "1", page: Number(p.get("page") || 0), order: null };
  if (p.get("sort")) { const [col, dir] = p.get("sort").split(":"); S.order = { col, asc: dir === "asc" }; }

  function syncUrl() {
    const u = new URLSearchParams();
    if (S.tab !== "all") u.set("tab", S.tab); if (S.source) u.set("source", S.source); if (S.q) u.set("q", S.q);
    if (S.from) u.set("from", S.from); if (S.to) u.set("to", S.to); if (S.dateField !== "official") u.set("df", S.dateField);
    if (S.lateOnly) u.set("late", "1"); if (S.page) u.set("page", S.page); if (S.order) u.set("sort", `${S.order.col}:${S.order.asc ? "asc" : "desc"}`);
    history.replaceState(null, "", u.toString() ? "?" + u : location.pathname);
  }
  async function render(main) {
    syncUrl();
    const tab = TABS.find((t) => t.k === S.tab) || TABS[0];
    main.innerHTML = `<h1>임상·허가정보(중국·인도·이스라엘)</h1>
      <p class="sub">NMPA·CDE·임상시험 등록 플랫폼 공식 자료. 행을 누르면 상세정보와 공식 원문 링크를 볼 수 있습니다.</p>
      <div class="card">
      <div class="tabs">${TABS.map((t) => `<button data-k="${t.k}" class="${t.k === tab.k ? "on" : ""}">${esc(t.l)}</button>`).join("")}</div>
      ${(tab.src || []).some((x) => keyCols(x).length) ? `<div class="srcchips"><span class="small">출처를 고르면 그 출처의 수집 항목이 열로 펼쳐집니다:</span>${(tab.src || []).filter((x) => keyCols(x).length).map((x) =>
        `<button class="chipbtn ${S.source === x ? "on" : ""}" data-s="${esc(x)}">${esc(srcName(x))}</button>`).join("")}</div>` : ""}
      <div class="bar">
        <input type="search" id="q" placeholder="제품명·성분·개발코드·회사·적응증·접수번호" value="${esc(S.q)}">
        <select id="src">${sourceOptions(S.source, tab.src)}</select>
        <select id="df"><option value="official">공식 일자 기준</option><option value="first_seen" ${S.dateField === "first_seen" ? "selected" : ""}>최초 확인일 기준</option></select>
        <select id="per"><option value="">기간 선택</option><option value="7">최근 7일</option><option value="30">최근 30일</option><option value="90">최근 90일</option><option value="365">최근 1년</option><option value="all">기간 전체</option></select>
        <input type="date" id="from" value="${esc(S.from)}"><span class="small">~</span><input type="date" id="to" value="${esc(S.to)}">
        <label class="small"><input type="checkbox" id="late" ${S.lateOnly ? "checked" : ""}> 후기 개발만</label>
        <button class="btn" id="csv">Excel(CSV) 내려받기</button>
      </div><div id="body"><div class="loading">불러오는 중…</div></div></div>`;
    const re = () => { S.page = 0; render(main); };
    main.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { Object.assign(S, { tab: b.dataset.k, source: "" }); re(); }));
    let tmo; $("#q").addEventListener("input", (e) => { clearTimeout(tmo); tmo = setTimeout(() => { S.q = e.target.value.trim(); re(); }, 400); });
    $("#src").addEventListener("change", (e) => { S.source = e.target.value; re(); });
    main.querySelectorAll(".srcchips .chipbtn").forEach((b) => b.addEventListener("click", () => { S.source = S.source === b.dataset.s ? "" : b.dataset.s; re(); }));
    $("#df").addEventListener("change", (e) => { S.dateField = e.target.value; re(); });
    $("#per").addEventListener("change", (e) => { const v = e.target.value; if (v === "all") { S.from = S.to = ""; } else if (v) { S.from = addDays(today(), -Number(v) + 1); S.to = today(); } re(); });
    $("#from").addEventListener("change", (e) => { S.from = e.target.value; re(); });
    $("#to").addEventListener("change", (e) => { S.to = e.target.value; re(); });
    $("#late").addEventListener("change", (e) => { S.lateOnly = e.target.checked; re(); });
    const filter = { source: S.source || undefined, sources: S.source ? null : tab.src, q: S.q || undefined, from: S.from || undefined, to: S.to || undefined,
      dateField: S.dateField, stage: S.lateOnly ? "late" : undefined, order: S.order };
    $("#csv").addEventListener("click", () => downloadCsv(filter, "PHAROS_" + tab.l).catch((e) => fail(main, e)));
    try {
      const res = await API.records({ ...filter, page: S.page, pageSize: 50 });
      const pages = Math.max(1, Math.ceil(res.count / 50));
      $("#body").innerHTML = `<div class="counts mb6">${n(res.count)}건 · 표 머리글을 누르면 정렬됩니다.</div>` +
        (S.source && keyCols(S.source).length ? keyTable(res.rows, S.source)
          : recordTable(res.rows, { sortable: true, order: S.order || { col: "official_date", asc: false } })) +
        `<div class="pager"><button class="btn" id="pp" ${S.page === 0 ? "disabled" : ""}>이전</button><span class="num">${S.page + 1} / ${pages}</span><button class="btn" id="np" ${S.page + 1 >= pages ? "disabled" : ""}>다음</button></div>`;
      bindRows($("#body"), res.rows);
      $("#pp").addEventListener("click", () => { S.page--; render(main); });
      $("#np").addEventListener("click", () => { S.page++; render(main); });
      main.querySelectorAll("th.s").forEach((th) => th.addEventListener("click", () => {
        const col = th.dataset.col; S.order = { col, asc: S.order && S.order.col === col ? !S.order.asc : false }; re();
      }));
    } catch (e) { fail(main, e); }
  }
  UI.boot("records", render);
})();
