/* 샘플 데이터 — 실제 수집 전 화면 확인용. 2026-12-10~14 테스트 때 공식 사이트에서 확인한 값으로 구성했으며,
   날짜는 오늘 기준으로 옮겨 표시합니다. 실데이터 연결(config.js 설정) 시 사용하지 않습니다. */
window.PHAROS_DEMO = function () {
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const d = (n) => { const t = new Date(today + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };
  const SRC = [
    ["cn_nmpa_notice", "NMPA", "허가문서 송달정보(품목허가)", "药品批准证明文件送达信息", "APPROVAL", "https://www.nmpa.gov.cn/zwfw/zwfwpjfbzs/pjfbzsyp/yppjfbzs/index.html", 10],
    ["cn_nmpa_db_dom", "NMPA", "의약품 DB – 국산 의약품", "境内生产药品", "DB_DOMESTIC", "https://datasearch.nmpa.gov.cn/datasearch/home-index.html#category=yp", 20],
    ["cn_nmpa_db_imp", "NMPA", "의약품 DB – 수입 의약품", "境外生产药品", "DB_IMPORT", "https://datasearch.nmpa.gov.cn/datasearch/home-index.html#category=yp", 30],
    ["cn_cde_ind", "CDE", "IND 묵시허가", "临床试验默示许可", "IND", "https://www.cde.org.cn/main/xxgk/listpage/4b5255eb0a84820cef4ca3e8b6bbe20c", 40],
    ["cn_cde_accept", "CDE", "신청 접수정보", "受理品种信息", "APPLICATION", "https://www.cde.org.cn/main/xxgk/listpage/9f9c74c73e0f8f56a8bfbc646055026d", 50],
    ["cn_cde_btd", "CDE", "혁신치료제 공시", "突破性治疗公示", "BTD", "https://www.cde.org.cn/main/xxgk/listpage/da6efd086c099b7fc949121166f0130c", 60],
    ["cn_cde_priority", "CDE", "우선심사 공시", "优先审评公示", "PRIORITY", "https://www.cde.org.cn/main/xxgk/listpage/2f78f372d351c6851af7431c7710a731", 70],
    ["cn_cde_listed", "CDE", "허가 의약품 정보", "上市药品信息", "LISTED", "https://www.cde.org.cn/main/xxgk/listpage/b40868b5e21c038a6aa8b4319d21b07d", 80],
    ["cn_cde_catalog", "CDE", "의약품 목록집", "中国上市药品目录集", "CATALOG", "https://www.cde.org.cn/hymlj/listpage/9cd8db3b7530c6fa0c86485e563f93c7", 90],
    ["cn_cde_review", "CDE", "심사 업무 공시", "审评任务公示", "REVIEW", "https://www.cde.org.cn/main/xxgk/listpage/369ac7cfeb67c6000c33f85e6f374044", 100],
    ["cn_ctr", "CTR", "임상시험 공시·조회(목록+상세)", "试验公示和查询", "TRIAL", "https://www.chinadrugtrials.org.cn/clinicaltrials.searchlist.dhtml", 110],
  ];
  // [source, key, title, title_en, company, indication, phase, status, accept_no, approval_no, official(daysAgo|null), firstSeen(daysAgo), stage, dev]
  const R = [
    ["cn_ctr", "CTR20264693", "比拉斯汀口崩片", "Bilastine ODT", "广东仁想药业有限公司", "过敏性鼻-结膜炎·荨麻疹", "BE", "进行中 尚未招募", null, null, 1, 0, "other"],
    ["cn_ctr", "CTR20264688", "多替诺雷片", "Dotinurad", "—", "痛风伴高尿酸血症", "BE", "进行中 尚未招募", null, null, 1, 0, "other"],
    ["cn_ctr", "CTR20264676", "KVC-191 喷雾剂", "KVC-191", "—", "带状疱疹后神经痛(PHN)", "P1", "进行中 尚未招募", null, null, 2, 1, "other", "KVC-191"],
    ["cn_ctr", "CTR20264636", "LP-168片", "Rocbrutinib", "广州麓鹏制药有限公司", "复发/难治性 CLL/SLL", "P3", "进行中 尚未招募", "CXHL2600412", null, 0, 0, "late", "LP-168"],
    ["cn_ctr", "CTR20264603", "SSGJ-706注射液", "SSGJ-706", "沈阳三生制药有限责任公司", "晚期非小细胞肺癌", "P2/3", "进行中 招募中", "CXSL2600271", null, 0, 0, "late", "SSGJ-706"],
    ["cn_ctr", "CTR20264590", "HRS-1780片", "HRS-1780", "江苏恒瑞医药股份有限公司", "射血分数降低的心力衰竭", "P2", "进行中 尚未招募", null, null, 0, 0, "late", "HRS-1780"],
    ["cn_ctr", "CTR20264571", "注射用SHR-A1811", "Trastuzumab rezetecan", "江苏恒瑞医药股份有限公司", "HER2 阳性结直肠癌", "P3", "进行中 招募中", null, null, 3, 0, "late", "SHR-A1811"],
    ["cn_ctr", "CTR20264555", "依沃西单抗注射液", "Ivonescimab", "康方生物科技(开曼)有限公司", "不可切除非小细胞肺癌", "P3", "进行中 招募中", null, null, 5, 0, "late", "AK112"],
    ["cn_ctr", "CTR20264512", "TQB2102注射液", "TQB2102", "正大天晴药业集团股份有限公司", "晚期实体瘤", "P1", "进行中 招募中", null, null, 6, 6, "other", "TQB2102"],
    ["cn_nmpa_notice", "CYHB2501935|国药准字H20269300", "利丙双卡因乳膏", null, "德全药品(江苏)股份有限公司", null, null, "승인", "CYHB2501935", "国药准字H20269300", 0, 0, "other"],
    ["cn_nmpa_notice", "CXHS2500118|国药准字H20269311", "阿得贝利单抗注射液", null, "江苏恒瑞医药股份有限公司", null, null, "승인", "CXSS2500118", "国药准字S20269311", 0, 0, "late"],
    ["cn_nmpa_notice", "JXHS2500061|国药准字HJ20260131", "替尔泊肽注射液", "Tirzepatide", "Eli Lilly and Company", null, null, "승인", "JXSS2500061", "国药准字SJ20260131", 0, 0, "late"],
    ["cn_nmpa_notice", "CYHS2501123|国药准字H20269297", "盐酸倍他司汀片", null, "上海中西三维药业有限公司", null, null, "승인", "CYHS2501123", "国药准字H20269297", 1, 1, "late"],
    ["cn_nmpa_notice", "JYHB2600549|-", "厄贝沙坦片", null, "赛诺菲(中国)投资有限公司", null, null, "승인", "JYHB2600549", null, 1, 1, "other"],
    ["cn_nmpa_db_imp", "国药准字SJ20260020", "依柯胰岛素司美格鲁肽注射液", "Insulin Icodec and Semaglutide Injection", "丹麦诺和诺德公司", null, null, "生物制品", null, "国药准字SJ20260020", 287, 0, "other"],
    ["cn_nmpa_db_dom", "国药准字H20269297", "盐酸倍他司汀片", "Betahistine Hydrochloride Tablets", "上海中西三维药业有限公司", null, null, "化学药品", null, "国药准字H20269297", 1, 0, "other"],
    ["cn_cde_ind", "CXHL2601431", "LG-1057片", null, "临港国家实验室", "帕金森病相关日间过度嗜睡", null, "묵시허가", "CXHL2601431", null, null, 0, "other", "LG-1057"],
    ["cn_cde_ind", "CXSL2601245", "注射用CS5006", null, "基石药业(苏州)有限公司", "单药用于晚期实体瘤", null, "묵시허가", "CXSL2601245", null, null, 0, "other", "CS5006"],
    ["cn_cde_ind", "CXHL2601194", "NTS231片", null, "上海宇道生物技术有限公司", "NRF2 组成性激活的晚期实体瘤", null, "묵시허가", "CXHL2601194", null, null, 3, "other", "NTS231"],
    ["cn_cde_accept", "CXHL2601557", "FY105注射液", null, "北京福元医药股份有限公司", null, null, "新药 · 化药", "CXHL2601557", null, 0, 0, "other", "FY105"],
    ["cn_cde_accept", "JXSS2600140", "伊奈利珠单抗注射液", null, "Amgen Inc.", null, null, "进口 · 治疗用生物制品", "JXSS2600140", null, 0, 0, "late"],
    ["cn_cde_accept", "JYSZ2600058", "精蛋白锌重组赖脯胰岛素混合注射液(50R)", null, "Eli Lilly Nederland B.V.", null, null, "进口再注册 · 治疗用生物制品", "JYSZ2600058", null, 1, 1, "other"],
    ["cn_cde_btd", "CXSL2200209|注射用BL-M07D1|" + d(8), "注射用BL-M07D1", null, "四川百利药业有限责任公司", null, null, "공시", "CXSL2200209", null, 8, 8, "other", "BL-M07D1"],
    ["cn_cde_btd", "CXSL2200455|注射用YL202|" + d(22), "注射用YL202", null, "苏州宜联生物医药有限公司", null, null, "공시", "CXSL2200455", null, 22, 22, "other", "YL202"],
    ["cn_cde_priority", "无|司美格鲁肽注射液|" + d(6), "司美格鲁肽注射液", null, "诺和诺德(中国)制药有限公司", null, null, "已纳入", null, null, 6, 6, "other"],
    ["cn_cde_priority", "JXSS2600102|马塔西单抗注射液|" + d(11), "马塔西单抗注射液", null, "辉瑞投资有限公司", null, null, "已纳入", "JXSS2600102", null, 11, 11, "other"],
    ["cn_cde_listed", "CXSS2600004", "司普奇拜单抗注射液", null, "成都康诺行生物医药科技有限公司", null, null, "治疗用生物制品", "CXSS2600004", null, 11, 0, "late"],
    ["cn_cde_catalog", "国药准字H20266870", "丙戊酸钠缓释片(Ⅰ)", "Sodium Valproate Sustained-release Tablets", "浙江众延医药科技有限公司", null, null, "按化学药品新注册分类批准的仿制药", null, "国药准字H20266870", 7, 0, "other"],
    ["cn_cde_catalog", "国药准字H20266789", "地诺孕素片", "Dienogest Tablets", "上海汇伦医药股份有限公司", null, null, "按化学药品新注册分类批准的仿制药", null, "国药准字H20266789", 14, 2, "other"],
    ["cn_cde_review", "CYHS2600501|xb|化药", "妥洛特罗贴剂", null, null, null, null, "ANDA · 排队待审评", "CYHS2600501", null, 293, 0, "other"],
    ["cn_cde_review", "JYHB2600077|xb|化药", "马立巴韦片", null, null, null, null, "보충 신청 · 审评中", "JYHB2600077", null, 316, 0, "other"],
  ];
  const ev = Object.fromEntries(SRC.map((s) => [s[0], s[4]]));
  const sname = Object.fromEntries(SRC.map((s) => [s[0], s[2]]));
  const org = Object.fromEntries(SRC.map((s) => [s[0], s[1]]));
  const surl = Object.fromEntries(SRC.map((s) => [s[0], s[5]]));
  const records = R.map((x, i) => ({
    id: i + 1, source_id: x[0], record_key: x[1], event_type: ev[x[0]], stage: x[12], title: x[2], title_en: x[3],
    ingredient: x[2], dev_code: x[13] || null, company: x[4] === "—" ? null : x[4], indication: x[5], phase: x[6], status: x[7],
    accept_no: x[8], approval_no: x[9], official_date: x[10] == null ? null : d(x[10]),
    date_basis: x[10] == null ? "승인일 미공개 — 최초 확인일 사용" : "공식 일자", url: surl[x[0]],
    data: { 샘플: "화면 확인용 샘플 데이터", 원문명: x[2], ...(x[8] ? { 受理号: x[8] } : {}), ...(x[9] ? { 批准文号: x[9] } : {}) },
    first_seen_at: d(x[11]) + "T06:20:00+09:00", first_seen_date: d(x[11]), last_changed_at: null,
    source_name: sname[x[0]], org: org[x[0]],
  }));
  const changes = records.map((r) => ({ id: r.id, record_id: r.id, source_id: r.source_id, change_type: "new", changed_fields: null,
    detected_at: r.first_seen_at, detected_date: r.first_seen_date, title: r.title, event_type: r.event_type, stage: r.stage,
    company: r.company, accept_no: r.accept_no, official_date: r.official_date, url: r.url, source_name: r.source_name }));
  const chg = records.find((r) => r.record_key === "JYHB2600077|xb|化药");
  chg.last_changed_at = today + "T06:21:00+09:00"; chg.last_changed_date = today;
  changes.push({ ...changes[chg.id - 1], id: 999, change_type: "changed", changed_fields: ["spzt"],
    before: { spzt: "排队待审评" }, after: { spzt: "审评中" }, detected_at: chg.last_changed_at, detected_date: today });
  const status = { cn_nmpa_db_imp: ["partial", "허가번호 조회 3건 중 상세 2건, 미확인 1건(DB 반영 전일 수 있음)"],
                   cn_cde_review: ["partial", "심사 대기열 6,204건, 조회 실패 1개 유형(化药·ANDA)"] };
  const sources = SRC.map((s) => {
    const rs = records.filter((r) => r.source_id === s[0]);
    const st = status[s[0]] || ["success", "샘플 데이터"];
    return { id: s[0], org: s[1], name_ko: s[2], name_cn: s[3], event_type: s[4], url: s[5], sort_order: s[6], country: "CN",
      record_count: rs.length, latest_official_date: rs.map((r) => r.official_date).filter(Boolean).sort().pop() || null,
      last_run_at: today + "T06:17:00+09:00", last_status: st[0], last_message: st[1], last_fetched: rs.length,
      last_new: rs.filter((r) => r.first_seen_date === today).length, last_changed: s[0] === "cn_cde_review" ? 1 : 0,
      total_on_site: null, last_runner: "cn-collector (CN 사내망 예시)", last_run_url: null, last_success_at: today + "T06:17:00+09:00" };
  });
  const runs = sources.map((s, i) => ({ id: i + 1, source_id: s.id, started_at: s.last_run_at, finished_at: s.last_run_at,
    status: s.last_status, fetched: s.last_fetched, new_count: s.last_new, changed_count: s.last_changed, message: s.last_message,
    runner: s.last_runner }));
  const fill = SRC.map((s) => {
    const rs = records.filter((r) => r.source_id === s[0]); const p = (k) => rs.length ? Math.round(100 * rs.filter((r) => r[k]).length / rs.length) : null;
    return { source_id: s[0], total: rs.length, title_pct: p("title"), company_pct: p("company"), indication_pct: p("indication"),
      official_date_pct: p("official_date"), phase_pct: p("phase"), accept_no_pct: p("accept_no"), approval_no_pct: p("approval_no") };
  });
  return { today, records, changes, sources, runs, fill };
};
