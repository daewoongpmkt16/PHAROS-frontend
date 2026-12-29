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
    CATALOG: "목록집 수록", REVIEW: "심사 진행", TRIAL: "임상시험 등록", NOTICE: "공시·기타",
    REGISTRY: "허가 의약품 목록", DETAIL: "의약품 상세", INGREDIENT: "유효성분", LEAFLET: "제품설명서·추가정보" };
  const PH = { P1: "임상 1상", "P1/2": "임상 1/2상", P2: "임상 2상", "P2/3": "임상 2/3상", P3: "임상 3상", P4: "임상 4상", BE: "생동성(BE)", 기타: "기타", 미확인: "단계 미확인" };
  const ST = { success: "수집 성공", partial: "일부 수집", failed: "수집 실패", blocked: "접속 차단", running: "실행 중", none: "기록 없음" };
  const TABS = [
    { k: "all", l: "전체" }, { k: "approval", l: "품목허가·허가 DB", src: ["cn_nmpa_notice", "cn_nmpa_db_dom", "cn_nmpa_db_imp"] },
    { k: "ind", l: "IND·신청·지정", src: ["cn_cde_ind", "cn_cde_accept", "cn_cde_btd", "cn_cde_priority"] },
    { k: "listed", l: "허가 의약품·목록집", src: ["cn_cde_listed", "cn_cde_catalog"] },
    { k: "review", l: "심사 진행", src: ["cn_cde_review"] }, { k: "trial", l: "임상시험", src: ["cn_ctr", "cn_ctgov"] },
    { k: "cndisc", l: "중국 상장사 공시", src: ["cn_disc_a", "cn_disc_hk"] },
    { k: "il", l: "이스라엘", src: ["il_moh_new", "il_moh_molecules", "il_idr_list", "il_idr_detail", "il_idr_ingredient",
                                   "il_idr_leaflet", "il_mytrial", "il_ctgov"] },
    { k: "in", l: "인도", src: ["in_cdsco_ct", "in_cdsco_gct", "in_cdsco_sec", "in_cdsco_newdrug", "in_cdsco_addl",
                               "in_cdsco_rdna_ct", "in_cdsco_rdna_mm", "in_cdsco_vac_ct", "in_cdsco_vac_mfg", "in_cdsco_vac_par",
                               "in_cdsco_scc_ct", "in_cdsco_scc_mfg", "in_cdsco_pendency", "in_ctgov"] } ];

  /* ---------------- 나라·출처 구분(메뉴 공통) ---------------- */
  const COUNTRIES = [{ k: "all", l: "전체" }, { k: "CN", l: "중국" }, { k: "IN", l: "인도" }, { k: "IL", l: "이스라엘" }, { k: "KR", l: "국내" }];
  // 나라 안에서 출처를 묶는 방식(화면 표시 순서). 여기 없는 새 출처는 '기타'로 붙음
  const SRC_GROUPS = {
    CN: [["임상시험", ["cn_ctgov"]], ["상장사 공시(대체 후보)", ["cn_disc_a", "cn_disc_hk"]], ["Cortellis(구독 DB · 직접 올림)", ["cortellis_cn"]],
         ["공식 출처 — 자동 수집 불가(과거 자료만)", ["cn_nmpa_notice", "cn_nmpa_db_dom", "cn_nmpa_db_imp", "cn_cde_ind", "cn_cde_accept",
           "cn_cde_btd", "cn_cde_priority", "cn_cde_listed", "cn_cde_review", "cn_cde_catalog", "cn_ctr"]]],
    IN: [["CDSCO 임상 승인", ["in_cdsco_ct", "in_cdsco_gct", "in_cdsco_rdna_ct", "in_cdsco_vac_ct", "in_cdsco_scc_ct"]],
         ["CDSCO 허가", ["in_cdsco_newdrug", "in_cdsco_addl", "in_cdsco_rdna_mm", "in_cdsco_vac_mfg", "in_cdsco_vac_par", "in_cdsco_scc_mfg"]],
         ["CDSCO 심사", ["in_cdsco_sec", "in_cdsco_pendency"]], ["임상시험 등록", ["in_ctgov"]], ["Cortellis(구독 DB · 직접 올림)", ["cortellis_in"]]],
    IL: [["보건부(MOH)", ["il_moh_new", "il_moh_molecules"]], ["의약품 DB(IDR)", ["il_idr_list", "il_idr_detail", "il_idr_ingredient", "il_idr_leaflet"]],
         ["임상시험", ["il_mytrial", "il_ctgov"]], ["Cortellis(구독 DB · 직접 올림)", ["cortellis_il"]]],
    KR: [["식약처(공공데이터포털)", ["kr_mfds_permit", "kr_mfds_ct"]], ["Cortellis(구독 DB · 직접 올림)", ["cortellis_kr"]]],
  };
  const cName = (c) => (COUNTRIES.find((x) => x.k === c) || COUNTRIES[0]).l;
  /* 고른 나라는 메뉴를 옮겨도 유지(주소 ?c= 가 있으면 그것이 먼저) */
  function getCountry() {
    const q = new URLSearchParams(location.search).get("c");
    if (q && COUNTRIES.some((x) => x.k === q)) return q;
    try { const v = localStorage.getItem("pharos.country"); if (v && COUNTRIES.some((x) => x.k === v)) return v; } catch (e) { /* 저장소 없음 */ }
    return "all";
  }
  function setCountry(c) { try { localStorage.setItem("pharos.country", c); } catch (e) { /* 저장소 없음 */ } }
  /* 나라의 출처 묶음: [[묶음 이름, [출처 id…]]…] (DB 에 없는 id 는 빼고, 묶음에 없는 출처는 '기타') */
  function srcGroups(c) {
    const have = SOURCES.filter((x) => x.country === c).map((x) => x.id);
    const known = new Set(); const out = [];
    (SRC_GROUPS[c] || []).forEach(([g, ids]) => { const v = ids.filter((i) => have.length ? have.includes(i) : true); v.forEach((i) => known.add(i)); if (v.length) out.push([g, v]); });
    const rest = have.filter((i) => !known.has(i)); if (rest.length) out.push(["기타", rest]);
    return out;
  }
  const countrySrc = (c) => (c === "all" ? null : srcGroups(c).flatMap(([, ids]) => ids));
  /* 나라 고르기(큰 버튼 줄). onPick(c) 는 바뀐 나라로 다시 그리기 */
  function countryBar(cur, onPick, host) {
    const html = `<div class="cseg" role="tablist">${COUNTRIES.map((x) => `<button role="tab" data-c="${x.k}" class="${x.k === cur ? "on" : ""}">${esc(x.l)}${x.k === "all" ? "" : `<span class="cn">${countrySrc(x.k).length}개 출처</span>`}</button>`).join("")}</div>`;
    if (host) { host.innerHTML = html; $$(".cseg button", host).forEach((b) => b.addEventListener("click", () => { setCountry(b.dataset.c); onPick(b.dataset.c); })); }
    return html;
  }
  function bindCountryBar(root, onPick) { $$(".cseg button", root).forEach((b) => b.addEventListener("click", () => { setCountry(b.dataset.c); onPick(b.dataset.c); })); }
  /* 나라 안 출처 고르기(묶음별 칩). 수집 불가 출처는 회색 */
  function sourcePicker(c, cur) {
    if (c === "all") return `<div class="srcpick hint small">나라를 고르면 출처별로 나눠 볼 수 있습니다.</div>`;
    return `<div class="srcpick"><div class="grp"><button class="chipbtn ${!cur ? "on" : ""}" data-s="">${esc(cName(c))} 전체</button></div>${srcGroups(c).map(([g, ids]) => `<div class="grp"><span class="gl">${esc(g)}</span>${ids.map((i) => {
      const s = SOURCES.find((x) => x.id === i) || {};
      return `<button class="chipbtn ${cur === i ? "on" : ""} ${s.enabled === false ? "off" : ""}" data-s="${esc(i)}" title="${esc(s.enabled === false ? "자동 수집 불가 — " + (s.unavailable_reason || "") : s.name_ko || i)}">${esc(s.name_ko || i)}</button>`; }).join("")}</div>`).join("")}</div>`;
  }
  function bindSourcePicker(root, onPick) { $$(".srcpick .chipbtn", root).forEach((b) => b.addEventListener("click", () => onPick(b.dataset.s))); }

  /* 메뉴: 비슷한 화면은 한 메뉴로 묶고, 화면 위쪽 탭으로 오감(각 화면 주소는 그대로) */
  const MENU = [
    { l: "오늘의 결론", tabs: [{ k: "conclusion", href: "index.html", l: "오늘의 결론" }, { k: "eval", href: "eval.html", l: "품목별 상세·평가" }], ownTabs: true },
    { l: "신규·변경 정보", tabs: [{ k: "today", href: "today.html", l: "오늘" }, { k: "alerts", href: "alerts.html", l: "기간별(알림 이력)" }] },
    { l: "임상·허가정보(원자료)", tabs: [{ k: "records", href: "records.html", l: "나라·출처별 원자료" }] },
    { l: "집계·단계 변화", tabs: [{ k: "summary", href: "summary.html", l: "국가·기간별 집계" }, { k: "phase", href: "phase.html", l: "개발 단계별 현황" },
      { k: "progress", href: "progress.html", l: "단계 변화·마일스톤" }] },
    { l: "약별 현황·관심 품목", tabs: [{ k: "drug", href: "drug.html", l: "약 국가별 현황" }, { k: "watch", href: "watch.html", l: "관심 품목 추적" },
      { k: "kr", href: "kr.html", l: "국내 미보유 후보(이전 화면)" }] },
    { l: "인사이트·보고", tabs: [{ k: "insights", href: "insights.html", l: "인사이트" }, { k: "report", href: "report.html", l: "월간 요약 보고" }] },
    { l: "수집·검증 현황", tabs: [{ k: "status", href: "status.html", l: "수집·검증 현황" }] },
  ];
  const ADMIN_MENU = [{ k: "admin-users", href: "admin/users.html", l: "사용자 권한" }];

  let SOURCES = [];
  const srcName = (id) => (SOURCES.find((s) => s.id === id) || {}).name_ko || id;
  const srcOrg = (id) => (SOURCES.find((s) => s.id === id) || {}).org || "";
  const shortBasis = (b) => (b || "").replace(/\(.*?\)/g, "").replace(/—.*/, "").trim() || "공식 일자";
  /* 원문 항목 값 보기 좋게: 목록 → 쉼표, 묶음 → '이름: 값' 줄, 표(묶음 목록) → 줄마다 한 행. 글자는 모두 esc */
  const unent = (x) => String(x).replace(/&(?:amp;)?#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&(?:amp;)?#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/^[\s〇○◯·-]+/, "");
  /* 식약처 허가정보엔 투여경로 칸이 없어 제형·제품명으로 추정 */
  const KR_ROUTE = [[/주사|^주$|수액/, "주사"], [/흡입|의료용가스|산소|질소|이산화탄소/, "흡입"], [/점안/, "점안"], [/점이/, "점이"], [/점비|비강/, "비강"],
    [/좌제|좌약|관장/, "직장·질"], [/패치|첩부|크림|연고|겔|로션|외용|스프레이|에어로솔|파스/, "외용"], [/정|캡슐|시럽|현탁|과립|산$|내용액|액$|츄어블|트로키|젤리/, "경구"]];
  const krRoute = (form, name) => { for (const t of [form || "", name || ""]) for (const [re, r] of KR_ROUTE) if (t && re.test(t)) return r + "(추정)"; return null; };
  const prettyVal = (v, depth = 0) => {
    if (v == null || v === "") return "-";
    if (typeof v === "string") v = unent(v);
    if (Array.isArray(v)) {
      if (!v.length) return "-";
      if (v.every((x) => x == null || typeof x !== "object")) return esc(v.join(", "));
      return v.slice(0, 20).map((x, i) => `<div class="kv-row">${i + 1}. ${prettyVal(x, depth + 1)}</div>`).join("")
        + (v.length > 20 ? `<div class="muted">… 외 ${v.length - 20}행</div>` : "");
    }
    if (typeof v === "object") {
      const parts = Object.entries(v).filter(([, x]) => x != null && x !== "" && !(Array.isArray(x) && !x.length));
      if (depth) return parts.map(([k, x]) => `<b>${esc(k)}</b> ${prettyVal(x, depth + 1)}`).join(" · ");
      return parts.map(([k, x]) => `<div class="kv-row"><b>${esc(k)}</b>: ${prettyVal(x, depth + 1)}</div>`).join("") || "-";
    }
    return esc(v);
  };
  const fmtVal = (v) => (v == null ? "없음" : typeof v === "object" ? JSON.stringify(v).slice(0, 40) : String(v).slice(0, 40));

  /* 후기 = 출시에 가까운 개발 단계(수집기가 출처·단계로 자동 분류) */
  const LATE_TIP = "후기 개발 단계: 임상 2상·2/3상·3상, 허가 신청·심사, 품목 허가·등록처럼 시장 출시에 가까운 단계의 자료";

  /* 원문 항목 이름 → 한국어(변경 요약용). 없는 이름은 원문 그대로 */
  const FIELD_KO = {
    phase: "임상 단계", status: "상태", stage: "개발 구분", event_type: "사건 종류", approval_no: "허가번호", accept_no: "접수·등록번호",
    official_date: "공식 일자", indication: "적응증", company: "회사", title: "제목", ingredient: "성분",
    受理号: "접수번호", 药品名称: "제품명", "药品名称（英文）": "영문 제품명", 申请人: "신청사", 批准文号: "허가번호", "批准文号/注册证号": "허가·등록번호",
    批准日期: "승인일", 公示日期: "공시일", 上市许可持有人: "허가권자", 生产厂商: "제조사", 活性成分: "유효성분", 收录类别: "수록 구분",
    登记号: "임상 등록번호", 试验状态: "임상 상태", 药物名称: "시험약", 适应症: "적응증", 英文名称: "영문명", 产品名称: "제품명", 产品类别: "제품 유형",
    试验药: "시험약", 对照药: "대조약", 剂型: "제형", 规格: "규격", 注册分类: "등록 분류", 申请类型: "신청 유형", 承办日期: "접수일", 审评状态: "심사 상태",
    acceptid: "접수번호", drgnamecn: "제품명(중문)", spzt: "심사 상태", createdate: "접수일", createddate: "등록일", noticeDate: "공시일",
    companys: "신청사", company: "신청사", applicant: "신청사", drugtype: "약물 유형", dtype: "약물 유형", applytype: "신청 유형",
    syz: "적응증", lcmsxkIndication: "적응증", applyIndication: "신청 적응증", indication: "적응증", ind: "적응증", taskstrtdate: "심사 개시일",
    cls: "분류", status: "상태", ptitle: "공시 제목", title: "제목", reg: "등록번호", firstPub: "최초 공개일", firstEnroll: "첫 대상자 등록일",
    enrolled: "등록 대상자 수", complete: "완료일", recruit: "모집 상태", random: "무작위배정", blind: "눈가림", design: "시험 설계",
    primary: "주요 평가변수", target: "목표 대상자 수", scope: "시험 범위", controls: "대조약", drugs: "시험약", drug: "약물", phase_raw: "임상 단계",
    combo: "병용", related: "관련 정보", results: "결과", en: "영문명",
    "תחום": "분야", "תחום מחקר": "분야", "מצב רפואי": "질환", "אזור גיאוגרפי": "지역", "שם המוצר": "제품명", "סוג המוצר": "제품 유형",
    "סטטוס": "상태", "תאריך אישור": "승인일", "תאריך אישור הניסוי": "시험 승인일", "יזם המחקר": "개발사(의뢰자)", "שלב המחקר (פאזה)": "임상 단계",
    "מרכז/ים רפואי/ים מגייס/ים": "시험기관", "התוויה נחקרת": "연구 적응증", "זרועות מחקר": "시험군", "מספר משתתפים": "대상자 수",
    "מספר המשתתפים בארץ": "국내 대상자 수", "מספר המשתתפים בעולם": "전 세계 대상자 수", "צורת מתן": "투여경로",
    "סטטוס רישום מוצר המחקר": "시험약 등록 상태", "תקציר המחקר": "연구 요약", "שם המחקר": "연구 제목", "התוויה": "적응증",
    "שם מוצר מסחרי": "상품명", "שם מוצר גנרי": "일반명", "קישור לאתר NIH": "NCT 번호",
  };
  const VALUE_KO = {
    P1: "임상 1상", "P1/2": "임상 1/2상", P2: "임상 2상", "P2/3": "임상 2/3상", P3: "임상 3상", P4: "임상 4상", late: "후기 개발", other: "기타",
    APPROVAL: "허가", REGISTRY: "허가 등록", APPLICATION: "허가 신청", TRIAL: "임상", IND: "임상 승인",
    排队待审评: "심사 대기", 审评中: "심사 중", 审评完毕: "심사 완료", 在审批: "승인 심사 중", 待审批: "승인 대기", 审批完毕: "승인 완료",
    已发件: "결과 송달", 已批准: "승인", 进行中: "진행 중", 招募中: "모집 중", 尚未招募: "모집 전", 已完成: "완료", 招募完成: "모집 완료",
    主动暂停: "자진 중단", 主动终止: "자진 종료", "מגייס": "모집 중", "טרם החל גיוס": "모집 전", "סיום מחקר": "연구 종료",
    "הסתיים גיוס": "모집 종료", "רשום": "등록", "מבוטל": "취소", RECRUITING: "모집 중", NOT_YET_RECRUITING: "모집 전",
    ACTIVE_NOT_RECRUITING: "진행 중(모집 종료)", COMPLETED: "완료", TERMINATED: "조기 종료", WITHDRAWN: "철회", SUSPENDED: "일시 중단",
    ENROLLING_BY_INVITATION: "초청 모집", UNKNOWN: "알 수 없음",
  };
  const fieldKo = (k) => FIELD_KO[k] || FIELD_KO[String(k).trim()] || k;
  const valKo = (v) => {
    if (v == null || v === "") return "없음";
    if (Array.isArray(v)) return `${v.length}건`;
    if (typeof v === "object") return "내용 있음";
    const s = String(v).trim(); const k = VALUE_KO[s];
    const t = s.length > 40 ? s.slice(0, 40) + "…" : s;
    return k ? `${k}(${t})` : t;
  };
  /* 변경 요약: [{label, text}] — 목록·표 항목은 건수·내용 갱신으로, 값은 '이전 → 이후'로 */
  function changeSummary(c) {
    const b = c.before || {}, a = c.after || {};
    return (c.changed_fields || []).map((f) => {
      const x = b[f], y = a[f], lab = fieldKo(f);
      if (x === undefined || x === null || x === "") return { label: lab, text: `새로 추가: ${valKo(y)}` };
      if (y === undefined || y === null || y === "") return { label: lab, text: `삭제됨(이전: ${valKo(x)})` };
      if (Array.isArray(x) || Array.isArray(y)) {
        const nx = Array.isArray(x) ? x.length : 0, ny = Array.isArray(y) ? y.length : 0;
        return { label: lab, text: nx === ny ? `내용 갱신(${ny}건)` : `${nx}건 → ${ny}건` };
      }
      if (typeof x === "object" || typeof y === "object") return { label: lab, text: "세부 내용 갱신" };
      return { label: lab, text: `${valKo(x)} → ${valKo(y)}` };
    });
  }

  /* ---------------- 인도 CDSCO: 출처별로 보고 싶은 항목(BD 정리표 기준) ---------------- */
  const D = (k) => (r) => (r.data || {})[k];
  const isImport = (r) => /import/i.test(`${D("구분")(r) || ""} ${D("문서명")(r) || ""}`);
  const D2 = (...ks) => (r) => { for (const k of ks) { const v = (r.data || {})[k]; if (v != null && v !== "") return v; } return null; };
  const F = {
    // 공통: 공시일·문서명·PDF (출처 문서)
    pub: ["공시일", (r) => D("공시일")(r) || r.official_date], doc: ["문서명", D("문서명")], pdf: ["PDF", (r) => D("PDF URL")(r) || r.url],
    name: ["의약품명", (r) => r.title], namecode: ["의약품명·개발코드", (r) => [r.title, r.dev_code && !String(r.title || "").includes(r.dev_code) ? r.dev_code : null].filter(Boolean).join(" · ")],
    ing: ["성분명", (r) => r.ingredient || D2("성분명", "성분·함량")(r)], form: ["제형", D2("제형", "제형(추정)")], route: ["투여경로", (r) => D("투여경로")(r) || krRoute(D("제형(추정)")(r), r.title)],
    str: ["함량", D2("함량", "규격")], ind: ["적응증", (r) => r.indication], co: ["신청사", (r) => r.company],
    phase: ["임상 단계", (r) => (r.phase ? PH[r.phase] || r.phase : D("임상 단계")(r) || D("임상 종류")(r))], code: ["개발코드", (r) => r.dev_code],
    ctno: ["임상시험 승인번호", (r) => r.approval_no || D("번호")(r)], licno: ["허가번호", (r) => r.approval_no || D("번호")(r)],
    appr: ["허가일", (r) => r.official_date || D("일자")(r)], ctday: ["승인일", (r) => r.official_date || D("일자")(r)],
    valid: ["유효기간", D("유효기간")], withdrawn: ["허가 철회·취소", D("허가 철회·취소")], notice: ["공지 내용", D("본문 일부")],
    type: ["신청 유형", D("신청 유형")], agenda: ["심사 안건", D("심사 안건")],
    rec: ["권고 결과", D("권고 결과")], addreq: ["추가자료 요청사항", D("추가자료 요청사항")],
    field: ["위원회 분야", D("위원회 분야")], meet: ["회의일", D("회의일")],
    trial: ["시험 제목", D2("시험 제목", "임상시험 제목")], n: ["인도 대상자 수", D("인도 대상자 수")], proto: ["프로토콜 번호", D("프로토콜 번호")],
    appno: ["신청 번호", D("신청 번호")], appday: ["신청일", D("신청일")], form6: ["서식", D("서식")],
    addind: ["추가 적응증", (r) => r.indication], change: ["기타 변경내용", D2("허가사항 변경내용", "심사 안건", "진행 상태·비고")],
    dose: ["용법·용량", D("용법·용량")],
    maker: ["제조사", (r) => (isImport(r) ? null : r.company)], importer: ["수입사", (r) => (isImport(r) ? r.company : null)],
    acc: ["접수번호", (r) => r.accept_no || D("접수번호")(r)], applday: ["신청일", D2("신청일", "일자")],
    pstat: ["진행 상태", (r) => D("진행 상태·비고")(r) || r.status],
    remark: ["비고·진행 상태", (r) => D("진행 상태·비고")(r) || r.status],
    ev: ["사건", (r) => (r.event_type === "IND" ? "임상시험 승인(IND)" : EV[r.event_type] || r.event_type)], reg: ["규제기관", D("규제기관")], spec: ["규격", D("규격")],
    cert: ["통지서·증서 번호", (r) => r.approval_no], concl: ["심사 결론", D("심사 결론")],
    disc: ["공시일", (r) => r.official_date], dtitle: ["공시 제목", D("공시 제목")],
    permitno: ["품목기준코드", (r) => r.approval_no], pstat2: ["허가 상태", (r) => r.status], ind2: ["효능·효과", D("효능·효과")],
    kring: ["성분명", (r) => r.ingredient], site: ["시험기관", D("시험기관")], area: ["치료 분야", D("치료 분야")],
    /* 식약처 임상 승인: API 에 신청사·시험기관 칸이 없어 원개발사·국내/다국가·대상자 수를 보여 줌 */
    korig: ["원개발사", (r) => [D("원개발사")(r) || r.company, D("원개발 국가")(r)].filter(Boolean).join(" · ") || null],
    kdom: ["국내·다국가", D("국내·다국가")], kcnt: ["대상자 수", D("대상자 수")],
    /* Cortellis: 국가 단계는 올린 파일의 검색조건, '전 세계 최고 단계'는 엑셀 값 */
    cxname: ["약 이름", (r) => r.title], cxcode: ["개발코드", (r) => r.dev_code], cxorig: ["원개발사", D("원개발사")],
    cxco: ["현재 개발사", D("현재 개발사")], cxind: ["적응증(진행 중)", D("적응증(진행 중)")], cxmoa: ["작용기전", D("작용기전")],
    cxph: ["국가 단계", (r) => { const d = r.data || {}; const k = Object.keys(d).find((x) => / 단계\(검색조건\)$/.test(x)); return k ? d[k] : null; }],
    cxtop: ["전 세계 최고 단계", D("전 세계 최고 단계")], cxdes: ["규제 지정", D("규제 지정")], cxdeal: ["딜", D("딜 여부")],
    cxchg: ["변경일", (r) => r.official_date || D("변경일")(r)],
  };
  // 출처별 수집 항목(BD 정리표 '인도 사이트별 수집 대상 및 세부 수집항목' 순서). 공시일·문서명·PDF 는 모든 CDSCO 출처 공통
  const C3 = ["pub", "doc", "pdf"];
  const CX = ["cxname", "cxcode", "cxorig", "cxco", "cxind", "cxmoa", "cxph", "cxtop", "cxdes", "cxdeal", "cxchg"];
  const KEY_VIEW = {
    in_cdsco_ct: [...C3, "ctno", "name", "code", "ing", "form", "str", "co", "ind", "phase", "ctday", "trial", "n", "proto", "appno", "appday", "form6"],
    in_cdsco_gct: [...C3, "notice"],
    in_cdsco_sec: [...C3, "field", "meet", "name", "co", "ind", "type", "phase", "agenda", "rec", "addreq"],
    in_cdsco_newdrug: [...C3, "name", "ing", "form", "str", "co", "ind", "appr"],
    in_cdsco_addl: [...C3, "name", "ing", "addind", "dose", "change", ["appr", "추가 승인일"]],
    in_cdsco_rdna_ct: [...C3, ["name", "바이오의약품명"], "co", "ind", "phase", "ctno", "ctday"],
    in_cdsco_rdna_mm: [...C3, ["name", "바이오의약품명"], "ing", "form", "str", "ind", "co", ["appr", "제조·수입·판매 허가일"]],
    in_cdsco_vac_ct: [...C3, ["name", "백신명"], "co", "ind", "phase", "ctno", "ctday"],
    in_cdsco_vac_mfg: [...C3, ["name", "백신명"], "ing", "form", "str", "maker", "importer", "ind", "licno", "appr", "valid", "withdrawn"],
    in_cdsco_vac_par: [...C3, ["name", "제품명"], "ing", "co", "form", "str", "ind", "dose"],
    in_cdsco_scc_ct: [...C3, ["name", "세포·유전자치료제명"], "co", "ind", "phase", "ctno", "ctday"],
    in_cdsco_scc_mfg: [...C3, ["name", "세포·유전자치료제명"], "co", "ind", "licno", "appr"],
    in_cdsco_pendency: [...C3, "acc", "name", "co", "type", "applday", "pstat"],
    kr_mfds_permit: [["permitno", "품목기준코드"], ["name", "제품명"], "ing", ["str", "함량"], ["form", "제형(추정)"], "route", ["co", "업체명"], "appr", "pstat2", "ind2"],
    cortellis_cn: CX, cortellis_in: CX, cortellis_il: CX, cortellis_kr: CX,
    kr_mfds_ct: ["ctday", ["name", "제품명·개발코드"], "kring", "korig", "trial", "ind", "area", "phase", "kdom", "kcnt"],
    cn_disc_a: ["name", "code", ["co", "회사"], "ev", "reg", "ind", "phase", "form", ["spec", "규격"], "acc", "cert", "concl", "disc", "dtitle", "pdf"],
    cn_disc_hk: ["name", "code", ["co", "회사"], "ev", "reg", "ind", "phase", "form", ["spec", "규격"], "acc", "cert", "concl", "disc", "dtitle", "pdf"],
  };
  const keyCols = (sid) => (KEY_VIEW[sid] || []).map((x) => { const [k, label] = Array.isArray(x) ? x : [x, null]; return [label || F[k][0], F[k][1], k]; });
  const keyCell = (k, v) => (v == null || v === "" ? '<span class="muted">-</span>'
    : k === "pdf" ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">PDF ↗</a>`
    : typeof v === "string" && v.length > 140 ? `<div class="clamp">${prettyVal(v)}</div>` : prettyVal(v));
  /* 출처 하나를 고르면: 그 출처의 수집 항목을 열로 펼친 표(가로 스크롤) */
  function keyTable(rows, sid) {
    const docs = rows.filter((r) => isDocRow({ ...r, source_id: r.source_id || sid }));
    rows = rows.filter((r) => !docs.includes(r));
    const note = docs.length ? `<p class="small">PDF 문서 단위 기록 ${docs.length}건은 숨겼습니다(문서에서 뽑은 행만 표시). 문서 목록은 출처 원문에서 확인할 수 있습니다.</p>` : "";
    if (!rows.length) return `<div class="empty">해당하는 자료가 없습니다.</div>` + note;
    const cols = keyCols(sid);
    return `<div class="keywrap"><table class="keytable"><thead><tr>${cols.map(([l]) => `<th>${esc(l)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) =>
      `<tr data-id="${esc(r.id)}">${cols.map(([, get, k]) => `<td class="k-${k}">${keyCell(k, get(r))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` + note;
  }
  // 표에서 행 단위로 펼치는 출처: 문서 1건짜리 기록(메뉴 주소가 있는 기록)은 항목 표에서 숨김(빈칸만 보이므로)
  const ROW_SOURCES = new Set(["in_cdsco_sec", "in_cdsco_newdrug", "in_cdsco_addl", "in_cdsco_rdna_ct", "in_cdsco_rdna_mm", "in_cdsco_vac_ct",
    "in_cdsco_vac_mfg", "in_cdsco_scc_ct", "in_cdsco_scc_mfg", "in_cdsco_pendency"]);
  const isDocRow = (r) => ROW_SOURCES.has(r.source_id) && (r.data || {})["메뉴 주소"] != null;
  const HIDE_RAW = new Set(["PDF 분석", "본문 일부", "PDF 표", "원문 줄", "PDF URL", "메뉴 주소"]);   // 주요 항목이 있는 출처에서 접어 두는 근거 칸
  function keyView(r) {
    const spec = KEY_VIEW[r.source_id];
    if (!spec) return "";
    return keyCols(r.source_id).map(([l, get, k]) => `<dt>${esc(l)}</dt><dd>${keyCell(k, get(r))}</dd>`).join("");
  }

  /* ---------------- 표·상세 ---------------- */
  function itemCell(r) {
    const sub = [...new Set([r.title_en, r.dev_code && !String(r.title || "").startsWith(r.dev_code) ? r.dev_code : null, r.accept_no || r.approval_no].filter(Boolean))];
    return `<div class="t">${esc(r.title || r.record_key)} ${r.stage === "late" ? `<span class="badge b-late" title="${LATE_TIP}">후기</span>` : ""}</div>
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
    const kv = keyView(r);
    const raw = Object.entries(r.data || {}).filter(([k]) => !kv || !HIDE_RAW.has(k));
    const data = raw.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${prettyVal(v)}</dd>`).join("");
    const proof = kv ? Object.entries(r.data || {}).filter(([k]) => HIDE_RAW.has(k))
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${prettyVal(v)}</dd>`).join("") : "";
    host.innerHTML = `<div class="dim"></div><aside class="drawer" role="dialog" aria-label="상세정보">
      <button class="btn x">닫기</button>
      <div class="small">${esc(r.org || srcOrg(r.source_id))} · ${esc(r.source_name || srcName(r.source_id))}</div>
      <h3>${esc(r.title || r.record_key)} ${r.stage === "late" ? `<span class="badge b-late" title="${LATE_TIP}">후기</span>` : ""}</h3>
      ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">공식 원문 열기 ↗</a>` : ""}
      ${kv ? `<h4 class="h4">주요 항목</h4><dl class="key-view">${kv}</dl>
      <details class="more"><summary>수집 정보 더 보기(이벤트·확인 일시·원문 항목)</summary>` : ""}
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
      ${proof ? `<h4 class="h4">PDF 분석 근거</h4><dl>${proof}</dl>` : ""}
      ${kv ? "</details>" : ""}
      <h4 class="h4">변경 이력</h4>
      ${hist.length ? `<table><tbody>${hist.map((h) => `<tr><td class="num">${esc(fmtTs(h.detected_at))}</td>
        <td>${h.change_type === "new" ? '<span class="badge b-new">신규</span>' : '<span class="badge b-chg">변경</span>'}</td>
        <td>${h.change_type === "new" ? "처음 수집" : changeSummary(h).map((x) => `<div><b>${esc(x.label)}</b>: ${esc(x.text)}</div>`).join("")}</td></tr>`).join("")}</tbody></table>` : '<div class="small">이력 없음</div>'}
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
    const kc = filter.source && KEY_VIEW[filter.source] ? keyCols(filter.source) : null;
    if (kc) {                                       // 출처 하나를 골랐으면 그 출처의 수집 항목 그대로
      const q1 = (v) => { let x = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@]/.test(x)) x = "'" + x; return `"${x.replace(/"/g, '""')}"`; };
      const lines = [kc.map(([l]) => q1(l)).join(",")].concat(all.map((r) => kc.map(([, get]) => q1(get(r))).join(",")));
      const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}_${today()}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return;
    }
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
    const grp = MENU.find((g) => g.tabs.some((t) => t.k === pageKey));
    /* 왼쪽 메뉴: 큰 메뉴 아래에 하위 메뉴(화면이 2개 이상인 묶음만) */
    const glink = (g) => g.tabs.length < 2
      ? `<a href="${b}${g.tabs[0].href}" class="${g === grp ? "on" : ""}">${esc(g.l)}</a>`
      : `<div class="mgrp ${g === grp ? "open" : ""}"><a href="${b}${g.tabs[0].href}" class="mhead ${g === grp ? "in" : ""}">${esc(g.l)}</a>
          ${g.tabs.map((t) => `<a href="${b}${t.href}" class="msub ${t.k === pageKey ? "on" : ""}">${esc(t.l)}</a>`).join("")}</div>`;
    const sub = "";
    document.getElementById("app").innerHTML = `
      <header class="hdr">
        <div class="logo"><b>PHAROS</b><small>중국·인도·이스라엘 임상·허가정보 자동 수집 시스템</small></div>
        <div class="meta" id="hdrMeta"></div>
        <button id="logout">로그아웃</button>
      </header>
      ${API.mode === "demo" ? '<div class="demo">샘플 데이터로 화면을 보여주는 중입니다(실제 수집 데이터 아님). assets/js/config.js 에 Supabase 정보를 넣으면 실데이터로 바뀝니다.</div>' : ""}
      <div class="wrap">
        <nav class="side">${MENU.map(glink).join("")}
          ${role === "admin" ? `<div class="grp">관리</div>${ADMIN_MENU.map(link).join("")}` : ""}
          <div class="foot">모든 숫자는 PHAROS DB 실데이터 기준입니다. 공식 일자와 최초 확인일을 구분해 표시합니다.</div></nav>
        <div class="mainwrap">${sub}<main id="main"><div class="loading">불러오는 중…</div></main></div>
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
    /* 화면을 옮길 때마다 같은 것을 다시 묻지 않게 잠깐(5분) 기억. 수집·검증 현황 화면은 항상 새로 읽음 */
    const fresh = pageKey === "status" || /[?&]fresh=1/.test(location.search);
    const memo = (k, ttl) => { if (fresh || API.mode !== "live") return null; try { const x = JSON.parse(sessionStorage.getItem(k) || "null");
      return x && Date.now() - x.t < ttl * 1000 ? x.v : null; } catch (e) { return null; } };
    const keep = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch (e) { /* 저장 공간 부족 등은 무시 */ } };
    const uid = user ? user.id : "";
    let role = memo("pharos.role." + uid, 300), roleErr = null;
    if (!role) { try { role = await API.myRole(); if (role) keep("pharos.role." + uid, role); } catch (e) { roleErr = e; console.error(e); } }
    if (!role) {
      const why = roleErr
        ? `권한을 확인하지 못했습니다(오류: ${esc(roleErr.message || roleErr.code || roleErr)}). DB 권한 설정(41_rls.sql)을 확인하세요.`
        : `계정에 조회 권한이 없습니다. 관리자에게 권한을 요청하세요.`;
      document.getElementById("app").innerHTML = `<div class="login"><h2>PHAROS</h2>
        <p>${esc(user ? user.email : "")} ${why}</p><p class="small">사용자 ID: ${esc(user ? user.id : "")}</p><button class="btn" id="out">로그아웃</button></div>`;
      $("#out").addEventListener("click", async () => { await API.signOut(); location.replace(b + "login.html"); });
      return;
    }
    let srcErr = null;
    const cachedSrc = memo("pharos.sources", 300);
    if (cachedSrc && cachedSrc.length) SOURCES = cachedSrc;
    else { try { SOURCES = await API.sources(); if (SOURCES.length) keep("pharos.sources", SOURCES); } catch (e) { SOURCES = []; srcErr = e; console.error(e); } }
    shell(pageKey, role, user);
    const main = $("#main");
    if (srcErr) {                                   // 출처 목록을 못 읽으면 건수·필터가 모두 어긋나므로 위에 알림
      const box = document.createElement("div");
      box.className = "needfix block bad";
      box.textContent = `출처 목록을 읽지 못했습니다(${srcErr.message || srcErr.code || srcErr}). 건수·출처 이름·필터가 틀릴 수 있습니다. 관리자: 107번 SQL(조회 속도 개선)을 실행하세요.`;
      main.parentNode.insertBefore(box, main);
    }
    if (opts.admin && role !== "admin") { main.innerHTML = `<div class="notice">관리자만 볼 수 있는 화면입니다.</div>`; return; }
    main.innerHTML = "";
    try { await render(main, { role, user }); } catch (e) { fail(main, e); }
  }

  window.UI = { $, $$, esc, n, fmtTs, addDays, today, qs, EV, PH, ST, TABS, LATE_TIP,
    COUNTRIES, cName, getCountry, setCountry, srcGroups, countrySrc, countryBar, bindCountryBar, sourcePicker, bindSourcePicker, changeSummary, fieldKo, get SOURCES() { return SOURCES; }, set SOURCES(v) { SOURCES = v; },
    srcName, srcOrg, fmtVal, isDocRow, prettyVal, recordTable, keyTable, keyCols, bindRows, openDetail, sourceOptions, downloadCsv, fail, applyWidths, boot };
})();
