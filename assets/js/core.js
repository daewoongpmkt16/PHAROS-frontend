/* 공통: 로그인 확인, 상단·메뉴, 공통 UI 조각(표·상세 창·CSV). 모든 화면이 먼저 불러옵니다.
   - 화면 숨김은 편의일 뿐, 실제 차단은 DB 의 RLS 가 합니다.
   - 수집 데이터는 항상 esc() 를 거쳐 화면에 넣습니다. */
(function () {
  const API = window.API;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const today = () => API.today();
  const addDays = (iso, k) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
  const fmtTs = (ts) => { if (!ts) return "-"; const k = new Date(new Date(ts).getTime() + 9 * 3600e3).toISOString(); return k.slice(0, 10) + " " + k.slice(11, 16); };
  const n = (v) => (v == null ? "-" : Number(v).toLocaleString("ko-KR"));
  const qs = () => new URLSearchParams(location.search);
  const base = () => document.body.dataset.base || "";

  const EV = { APPROVAL: "품목허가", DB_DOMESTIC: "허가 상세(국산)", DB_IMPORT: "허가 상세(수입)", IND: "IND 묵시허가",
    APPLICATION: "허가·임상 신청", BTD: "혁신치료 지정", PRIORITY: "우선심사 공시", LISTED: "허가 의약품 공개",
    CATALOG: "목록집 수록", REVIEW: "심사 진행", TRIAL: "임상시험 등록",
    REGISTRY: "허가 의약품 목록", DETAIL: "의약품 상세", INGREDIENT: "유효성분", LEAFLET: "제품설명서·추가정보" };
  const PH = { P1: "임상 1상", "P1/2": "임상 1/2상", P2: "임상 2상", "P2/3": "임상 2/3상", P3: "임상 3상", P4: "임상 4상", BE: "생동성(BE)", 기타: "기타", 미확인: "단계 미확인" };
  const ST = { success: "수집 성공", partial: "일부 수집", failed: "수집 실패", blocked: "접속 차단", running: "실행 중", none: "기록 없음" };
  const TABS = [
    { k: "all", l: "전체" }, { k: "approval", l: "품목허가·허가 DB", src: ["cn_nmpa_notice", "cn_nmpa_db_dom", "cn_nmpa_db_imp"] },
    { k: "ind", l: "IND·신청·지정", src: ["cn_cde_ind", "cn_cde_accept", "cn_cde_btd", "cn_cde_priority"] },
    { k: "listed", l: "허가 의약품·목록집", src: ["cn_cde_listed", "cn_cde_catalog"] },
    { k: "review", l: "심사 진행", src: ["cn_cde_review"] }, { k: "trial", l: "임상시험", src: ["cn_ctr"] },
    { k: "il", l: "이스라엘", src: ["il_moh_new", "il_moh_molecules", "il_idr_list", "il_idr_detail", "il_idr_ingredient",
                                   "il_idr_leaflet", "il_mytrial", "il_ctgov"] } ];

  const MENU = [
    { k: "today", href: "index.html", l: "1. 오늘의 신규·변경 정보" },
    { k: "records", href: "records.html", l: "2. 임상·허가정보(중국·이스라엘)" },
    { k: "phase", href: "phase.html", l: "3. 개발 단계별 현황" },
    { k: "watch", href: "watch.html", l: "4. 관심 품목 추적" },
    { k: "alerts", href: "alerts.html", l: "5. 알림 이력" },
    { k: "kr", href: "kr.html", l: "6. 국내 미보유 후보 비교" },
    { k: "status", href: "status.html", l: "7. 수집·검증 현황" },
  ];
  const ADMIN_MENU = [{ k: "admin-users", href: "admin/users.html", l: "사용자 권한" }];

  let SOURCES = [];
  const srcName = (id) => (SOURCES.find((s) => s.id === id) || {}).name_ko || id;
  const srcOrg = (id) => (SOURCES.find((s) => s.id === id) || {}).org || "";
  const shortBasis = (b) => (b || "").replace(/\(.*?\)/g, "").replace(/—.*/, "").trim() || "공식 일자";
  const fmtVal = (v) => (v == null ? "없음" : typeof v === "object" ? JSON.stringify(v).slice(0, 40) : String(v).slice(0, 40));

  /* ---------------- 표·상세 ---------------- */
  function itemCell(r) {
    const sub = [...new Set([r.title_en, r.dev_code && !String(r.title || "").startsWith(r.dev_code) ? r.dev_code : null, r.accept_no || r.approval_no].filter(Boolean))];
    return `<div class="t">${esc(r.title || r.record_key)} ${r.stage === "late" ? '<span class="badge b-late">후기</span>' : ""}</div>
      ${sub.length ? `<div class="en">${esc(sub.join(" · "))}</div>` : ""}`;
  }
  function eventCell(r) {
    const main = r.event_type === "TRIAL" && r.phase ? PH[r.phase] || r.phase : EV[r.event_type] || r.event_type;
    const org = r.org || srcOrg(r.source_id);
    return `<div>${esc(main)}</div><span class="chip org-${esc(org)}">${esc(org)} · ${esc(r.source_name || srcName(r.source_id))}</span>
      ${r.status ? `<div class="small">${esc(r.status)}</div>` : ""}`;
  }
  function dateCell(r) {
    const od = r.official_date ? `<div class="num">${esc(r.official_date)}</div><div class="small">${esc(shortBasis(r.date_basis))}</div>` : `<div class="small">공식 일자 없음</div>`;
    return `${od}<div class="small">최초 확인 ${esc(r.first_seen_date || "")}</div>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">원문 ↗</a>` : ""}`;
  }
  function recordTable(rows, opts = {}) {
    if (!rows.length) return `<div class="empty">${esc(opts.empty || "해당하는 자료가 없습니다.")}</div>`;
    const cols = [["title", "품목(제품명·영문명·코드)", "w30"], ["event_type", "단계·이벤트", "w16"], ["indication", "적응증", "w20"], ["company", "신청사·개발사", "w16"], ["official_date", "공식 일자", "w14"]];
    const o = opts.order || {};
    const th = cols.map(([c, l, w]) => opts.sortable ? `<th class="s ${w}" data-col="${c}">${l} <span class="ar">${o.col === c ? (o.asc ? "▲" : "▼") : ""}</span></th>` : `<th class="${w}">${l}</th>`).join("");
    return `<table><thead><tr>${th}</tr></thead><tbody>${rows.map((r) => `<tr data-id="${esc(r.id)}">
      <td>${itemCell(r)}</td><td>${eventCell(r)}</td><td>${esc(r.indication || "")}</td><td>${esc(r.company || "")}</td><td>${dateCell(r)}</td></tr>`).join("")}</tbody></table>`;
  }
  function bindRows(el, rows) {
    $$("tbody tr[data-id]", el).forEach((tr) => tr.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;          // 원문 링크는 그대로 열기
      const r = rows.find((x) => String(x.id) === tr.dataset.id); if (r) openDetail(r);
    }));
  }
  async function openDetail(r) {
    const host = $("#drawerHost");
    const close = () => { host.innerHTML = ""; document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    let hist = [];
    try { hist = (await API.changes({ recordId: r.id, pageSize: 20 })).rows; } catch (e) { /* 이력 없음 */ }
    const data = Object.entries(r.data || {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(typeof v === "object" ? JSON.stringify(v) : v)}</dd>`).join("");
    host.innerHTML = `<div class="dim"></div><aside class="drawer" role="dialog" aria-label="상세정보">
      <button class="btn x">닫기</button>
      <div class="small">${esc(r.org || srcOrg(r.source_id))} · ${esc(r.source_name || srcName(r.source_id))}</div>
      <h3>${esc(r.title || r.record_key)} ${r.stage === "late" ? '<span class="badge b-late">후기</span>' : ""}</h3>
      ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">공식 원문 열기 ↗</a>` : ""}
      <dl>
        <dt>이벤트</dt><dd>${esc(EV[r.event_type] || r.event_type)}${r.phase ? " · " + esc(PH[r.phase] || r.phase) : ""}</dd>
        <dt>공식 일자</dt><dd>${esc(r.official_date || "없음")} <span class="small">${esc(r.date_basis || "")}</span></dd>
        <dt>최초 확인</dt><dd>${esc(fmtTs(r.first_seen_at))}</dd>
        <dt>최근 변경</dt><dd>${esc(r.last_changed_at ? fmtTs(r.last_changed_at) : "없음")}</dd>
        <dt>영문명</dt><dd>${esc(r.title_en || "-")}</dd><dt>성분명(추정)</dt><dd>${esc(r.ingredient || "-")}</dd>
        <dt>개발코드</dt><dd>${esc(r.dev_code || "-")}</dd><dt>신청사·개발사</dt><dd>${esc(r.company || "-")}</dd>
        <dt>적응증</dt><dd>${esc(r.indication || "-")}</dd><dt>상태</dt><dd>${esc(r.status || "-")}</dd>
        <dt>접수번호(受理号)</dt><dd>${esc(r.accept_no || "-")}</dd><dt>허가번호(批准文号)</dt><dd>${esc(r.approval_no || "-")}</dd>
      </dl>
      <h4 class="h4">원문 항목</h4><dl>${data || "<dd>-</dd>"}</dl>
      <h4 class="h4">변경 이력</h4>
      ${hist.length ? `<table><tbody>${hist.map((h) => `<tr><td class="num">${esc(fmtTs(h.detected_at))}</td>
        <td>${h.change_type === "new" ? '<span class="badge b-new">신규</span>' : '<span class="badge b-chg">변경</span>'}</td>
        <td>${esc((h.changed_fields || []).join(", "))}</td></tr>`).join("")}</tbody></table>` : '<div class="small">이력 없음</div>'}
    </aside>`;
    $(".dim", host).addEventListener("click", close); $(".x", host).addEventListener("click", close);
    document.addEventListener("keydown", onKey);
  }
  function sourceOptions(sel, ids) {
    return `<option value="">출처 전체</option>` + SOURCES.filter((s) => !ids || ids.includes(s.id))
      .map((s) => `<option value="${esc(s.id)}" ${s.id === sel ? "selected" : ""}>${esc(s.org)} · ${esc(s.name_ko)}</option>`).join("");
  }
  async function downloadCsv(filter, name) {
    const all = []; let page = 0;
    while (page < 40) { const r = await API.records({ ...filter, page, pageSize: 500 }); all.push(...r.rows); if (r.rows.length < 500) break; page++; }
    const cols = ["source_name", "event_type", "stage", "title", "title_en", "ingredient", "dev_code", "company", "indication", "phase", "status",
      "accept_no", "approval_no", "official_date", "date_basis", "first_seen_date", "url"];
    const head = ["출처", "이벤트", "구분", "제품명", "영문명", "성분명", "개발코드", "신청사·개발사", "적응증", "임상 단계", "상태", "접수번호", "허가번호", "공식 일자", "일자 기준", "최초 확인일", "원문"];
    // 엑셀 수식 실행 방지: = + - @ 로 시작하는 값 앞에 ' 추가
    const q = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const lines = [head.map(q).join(",")].concat(all.map((r) => cols.map((c) => q(c === "event_type" ? EV[r[c]] || r[c] : c === "stage" ? (r[c] === "late" ? "후기" : "") : r[c])).join(",")));
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}_${today()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function fail(el, e) {
    const d = document.createElement("div"); d.className = "notice";
    d.innerHTML = `<b>불러오기 오류</b><div>${esc(e && e.message ? e.message : e)}</div>`;
    el.appendChild(d); console.error(e);
  }
  /* 막대 너비는 CSP 때문에 HTML 속성이 아닌 JS 로 지정 */
  const applyWidths = (el) => $$("[data-w]", el).forEach((x) => { x.style.width = Math.max(0, Math.min(100, Number(x.dataset.w))) + "%"; });

  /* ---------------- 상단·메뉴 ---------------- */
  function shell(pageKey, role, user) {
    const b = base();
    const link = (m) => `<a href="${b}${m.href}" class="${m.k === pageKey ? "on" : ""}">${esc(m.l)}</a>`;
    document.getElementById("app").innerHTML = `
      <header class="hdr">
        <div class="logo"><b>PHAROS-CN</b><small>중국 의약품 개발·허가정보 조기 탐지 시스템 · See Earlier. Act Faster.</small></div>
        <div class="meta" id="hdrMeta"></div>
        <button id="logout">로그아웃</button>
      </header>
      ${API.mode === "demo" ? '<div class="demo">샘플 데이터로 화면을 보여주는 중입니다(실제 수집 데이터 아님). assets/js/config.js 에 Supabase 정보를 넣으면 실데이터로 바뀝니다.</div>' : ""}
      <div class="wrap">
        <nav class="side">${MENU.map(link).join("")}
          ${role === "admin" ? `<div class="grp">관리</div>${ADMIN_MENU.map(link).join("")}` : ""}
          <div class="foot">모든 숫자는 PHAROS DB 실데이터 기준입니다. 공식 일자와 최초 확인일을 구분해 표시합니다.</div></nav>
        <main id="main"><div class="loading">불러오는 중…</div></main>
      </div>`;
    $("#logout").addEventListener("click", async () => { await API.signOut(); try { sessionStorage.removeItem("pharos-demo"); } catch (e) { /* */ } location.replace(b + "login.html"); });
    const last = SOURCES.map((s) => s.last_run_at).filter(Boolean).sort().pop();
    $("#hdrMeta").innerHTML = `최종 수집 기록 <b>${esc(fmtTs(last))}</b> · 출처 ${SOURCES.length}개<br>${esc(user ? user.email : "")}
      <span class="role">${esc(role === "admin" ? "관리자" : "조회")}</span> · ${API.mode === "demo" ? "샘플 데이터" : "실데이터(Supabase)"}`;
  }

  /* 화면 시작: 로그인 → 권한 → 상단·메뉴 → 화면 그리기 */
  async function boot(pageKey, render, opts = {}) {
    const b = base();
    let session = null;
    try { session = await API.session(); } catch (e) { /* 아래에서 처리 */ }
    if (!session) {
      const next = location.pathname.split("/").slice(b ? -2 : -1).join("/") + location.search;
      return location.replace(b + "login.html?next=" + encodeURIComponent(next));
    }
    const user = await API.me();
    let role = null, roleErr = null;
    try { role = await API.myRole(); } catch (e) { roleErr = e; console.error(e); }
    if (!role) {
      const why = roleErr
        ? `권한을 확인하지 못했습니다(오류: ${esc(roleErr.message || roleErr.code || roleErr)}). DB 권한 설정(41_rls.sql)을 확인하세요.`
        : `계정에 조회 권한이 없습니다. 관리자에게 권한을 요청하세요.`;
      document.getElementById("app").innerHTML = `<div class="login"><h2>PHAROS-CN</h2>
        <p>${esc(user ? user.email : "")} ${why}</p><p class="small">사용자 ID: ${esc(user ? user.id : "")}</p><button class="btn" id="out">로그아웃</button></div>`;
      $("#out").addEventListener("click", async () => { await API.signOut(); location.replace(b + "login.html"); });
      return;
    }
    try { SOURCES = await API.sources(); } catch (e) { SOURCES = []; }
    shell(pageKey, role, user);
    const main = $("#main");
    if (opts.admin && role !== "admin") { main.innerHTML = `<div class="notice">관리자만 볼 수 있는 화면입니다.</div>`; return; }
    main.innerHTML = "";
    try { await render(main, { role, user }); } catch (e) { fail(main, e); }
  }

  window.UI = { $, $$, esc, n, fmtTs, addDays, today, qs, EV, PH, ST, TABS, get SOURCES() { return SOURCES; }, set SOURCES(v) { SOURCES = v; },
    srcName, srcOrg, fmtVal, recordTable, bindRows, openDetail, sourceOptions, downloadCsv, fail, applyWidths, boot };
})();
