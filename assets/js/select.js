/* 개량신약·차별화 제품 선별(화면설계서 2026-12-23, 3장 규칙) — '오늘의 결론'과 '품목별 상세·평가'가 같은 계산을 씀
   1단계 신규 허가 → 2단계 차별화 제품 후보(식약처 허가 품목과 성분·염·제형·함량 비교) → 3단계 우선 검토 품목(점수·등급)
   자동 판정·점수는 초안이고, 담당자가 평가를 저장하면 그 값을 씀(수정자·이유는 candidate_review_log 에 남음). */
(function () {
  /* 설정 기본값(설계서 3장 임시안). DB eval_config 에 저장된 값이 있으면 그것으로 덮어씀 */
  const DEFAULT_CONFIG = {
    items: [
      { k: "diff", l: "차별성", tip: "국내 제품과 다른 정도" },
      { k: "market", l: "시장성", tip: "잠재 시장 규모" },
      { k: "req", l: "개발·허가 요건", tip: "현지 허가·임상 자료로 국내 허가가 쉬운 정도" },
    ],
    levels: { 3: "높음", 2: "보통", 1: "낮음" },
    grades: [{ g: "A", min: 7, l: "우선 검토" }, { g: "B", min: 5, l: "추가 확인" }, { g: "C", min: 3, l: "모니터링" }],
    diffByType: { "국내 미도입 성분": 3, "복합 조합": 3, "제형 차이": 3, "염 차이": 2, "용량 차이": 2 },
    marketDefault: 2,                      // 시장 규모 자료가 없을 때(보통)
    reqDefault: 2,                         // 현지 허가 완료 — 국내 허가 요건(가교시험 등)은 확인 전
    backfillDays: 60,                      // 공식 허가일이 최초 확인일보다 이만큼 앞서면 '과거 자료 적재분'으로 제외
    krCoverageMin: 0.9,                    // 식약처 허가정보가 이 비율 미만이면 '국내에 없음' 판정을 '확인 필요'로
  };
  const PHK = { P1: "1상", "P1/2": "1/2상", P2: "2상", "P2/3": "2/3상", P3: "3상", P4: "4상" };
  const TYPES = ["국내 미도입 성분", "복합 조합", "제형 차이", "염 차이", "용량 차이"];
  const COUNTRY_KO = { IN: "인도", IL: "이스라엘", CN: "중국" };

  /* ---------------- 이름 다듬기 ---------------- */
  const SALT = new Set(("hydrochloride dihydrochloride hcl sodium disodium potassium calcium magnesium zinc mesylate mesilate besylate besilate " +
    "maleate fumarate hemifumarate succinate tartrate bitartrate citrate phosphate sulfate sulphate acetate bromide hydrobromide " +
    "tosylate malate lactate gluconate nitrate oxalate pamoate propionate dipropionate valerate furoate xinafoate trifenatate " +
    "meglumine tromethamine trometamol monohydrate dihydrate trihydrate sesquihydrate hemihydrate hydrate anhydrous " +
    "chloride iodide ammonium lysine arginine").split(" "));
  const STOP = new Set(("ip bp usp ph eur nf jp inn ep tablet tablets tab tabs capsule capsules cap injection infusion solution suspension " +
    "for oral use film coated film-coated extended prolonged sustained modified controlled release er sr xr cr xl mr odt orally disintegrating " +
    "powder inhalation inhaler dry gel cream ointment lotion drops eye ophthalmic nasal spray syrup granules sachet vial vials prefilled " +
    "syringe pen concentrate lyophilized lyophilised micronised micronized fixed dose combination of the and with in each contains " +
    "containing equivalent to as free base r-dna origin rdna recombinant biosimilar kit chewable effervescent dispersible delayed " +
    "gastro resistant enteric topical transdermal patch suppository suppositories emulsion liquid oral pre-filled single multi dose " +
    "w/w w/v v/v ml mg mcg g iu").split(" "));
  const STRENGTH_RE = /(\d+(?:[.,]\d+)?)\s*(mg|mcg|µg|μg|ug|g|ml|iu|units?|%|밀리그램|마이크로그램|그램|밀리리터|국제단위)(?![a-z])/gi;

  function strengths(...texts) {
    const out = new Set();
    for (const t of texts) {
      for (const m of String(t || "").matchAll(STRENGTH_RE)) {
        let v = parseFloat(m[1].replace(",", ".")), u = m[2].toLowerCase();
        if (/^(mcg|µg|μg|ug|마이크로그램)$/.test(u)) u = "mcg";
        else if (/^(g|그램)$/.test(u)) { v *= 1000; u = "mg"; }
        else if (/^(mg|밀리그램)$/.test(u)) u = "mg";
        else if (/^(ml|밀리리터)$/.test(u)) u = "ml";
        else if (/^(iu|units?|국제단위)$/.test(u)) u = "IU";
        if (u === "ml") continue;                         // 용량(부피)은 함량 비교에서 뺌
        out.add(`${+v.toFixed(4)}${u}`);
      }
    }
    return [...out];
  }

  /* 같은 성분 다른 이름(나라별 일반명 INN·BAN·USAN 차이). 앞쪽 이름으로 맞춰 비교하고, 국내 검색은 모든 이름으로 */
  const SYN_GROUPS = [
    ["paracetamol", "acetaminophen"], ["salbutamol", "albuterol"], ["levosalbutamol", "levalbuterol"], ["adrenaline", "epinephrine"],
    ["noradrenaline", "norepinephrine"], ["glibenclamide", "glyburide"], ["lidocaine", "lignocaine"], ["furosemide", "frusemide"],
    ["amoxicillin", "amoxycillin"], ["cefalexin", "cephalexin"], ["cefazolin", "cephazolin"], ["cefradine", "cephradine"],
    ["cefalotin", "cephalothin"], ["ciclosporin", "cyclosporine", "cyclosporin"], ["rifampicin", "rifampin"],
    ["mesalazine", "mesalamine"], ["levothyroxine", "thyroxine", "l-thyroxine"], ["colecalciferol", "cholecalciferol", "vitamin d3"],
    ["ergocalciferol", "vitamin d2"], ["pethidine", "meperidine"], ["isoprenaline", "isoproterenol"], ["orciprenaline", "metaproterenol"],
    ["aciclovir", "acyclovir"], ["valaciclovir", "valacyclovir"], ["dexamfetamine", "dextroamphetamine"], ["amfetamine", "amphetamine"],
    ["methylthioninium", "methylene blue"], ["bendroflumethiazide", "bendrofluazide"], ["chlorphenamine", "chlorpheniramine"],
    ["dexchlorpheniramine", "dexchlorphenamine"], ["clomifene", "clomiphene"], ["dosulepin", "dothiepin"], ["flupentixol", "flupenthixol"],
    ["tetracosactide", "cosyntropin"], ["estradiol", "oestradiol"], ["ethinylestradiol", "ethinyl estradiol", "ethinyloestradiol"],
    ["phenobarbital", "phenobarbitone"], ["cromoglicate", "cromolyn", "cromoglycate"], ["beclometasone", "beclomethasone"],
    ["formoterol", "eformoterol"], ["glycopyrronium", "glycopyrrolate"], ["tetracaine", "amethocaine"], ["aspirin", "acetylsalicylic acid"],
    ["glyceryl trinitrate", "nitroglycerin", "nitroglycerine"], ["hydroxycarbamide", "hydroxyurea"], ["tioguanine", "thioguanine"],
    ["dimeticone", "dimethicone"], ["sulfasalazine", "sulphasalazine"], ["sulfadiazine", "sulphadiazine"], ["gentamicin", "gentamycin"],
    ["torasemide", "torsemide"], ["trihexyphenidyl", "benzhexol"], ["metamizole", "dipyrone"], ["phytomenadione", "phytonadione", "vitamin k1"],
    ["dicycloverine", "dicyclomine"], ["acetylcysteine", "n-acetylcysteine"], ["cyanocobalamin", "vitamin b12"], ["thiamine", "vitamin b1"],
    ["pyridoxine", "vitamin b6"], ["ascorbic acid", "vitamin c"], ["retinol", "vitamin a"], ["tocopherol", "vitamin e"],
    ["folic acid", "folate"], ["somatropin", "growth hormone"], ["alfacalcidol", "1-alpha-hydroxycholecalciferol"],
    ["indometacin", "indomethacin"], ["oxetacaine", "oxethazaine"], ["chlortalidone", "chlorthalidone"], ["ciclopirox", "ciclopiroxolamine"], ["mitoxantrone", "mitozantrone"], ["lisdexamfetamine", "lisdexamphetamine"],
    ["simeticone", "simethicone"], ["levomepromazine", "methotrimeprazine"],
    ["guaifenesin", "guaiphenesin"], ];
  const sk = (x) => String(x).toLowerCase().replace(/[\s-]/g, "");
  const SYN = {}, SYN_ALL = {};
  for (const g of SYN_GROUPS) for (const x of g) { SYN[sk(x)] = g[0]; SYN_ALL[sk(x)] = g; }
  const canon = (b) => SYN[sk(b)] || b;
  const variants = (b) => SYN_ALL[sk(b)] || [b];

  /* 성분 문자열 → [{base, salts}] (영문만. 한글·한자 성분은 비교 불가로 빈 목록) */
  function ingredients(text) {
    let s = String(text || "").toLowerCase();
    if (!s || /[가-힣一-龥]/.test(s) && !/[a-z]{4,}/.test(s)) return [];
    s = s.replace(STRENGTH_RE, " ").replace(/\b\d+(?:[.,]\d+)?\s*(?:%|w\/w|w\/v)?/g, " ").replace(/[()[\]{}]/g, " , ");
    const parts = s.split(/\s*(?:\+|&|;|,|\/|\band\b|\bwith\b|\bplus\b)\s*/);
    const out = [];
    for (const p of parts) {
      const words = p.split(/[\s\-–]+/).map((w) => w.replace(/[^a-z0-9]/g, "")).filter(Boolean);
      const salts = words.filter((w) => SALT.has(w));
      const base = canon(words.filter((w) => !SALT.has(w) && !STOP.has(w) && !/^\d+$/.test(w)).join(" "));
      if (base.replace(/[^a-z]/g, "").length >= 3 && base.split(" ").length <= 4) {   // 문장(5단어 이상)은 성분명으로 보지 않음
        const prev = out.find((x) => x.base === base);
        if (prev) prev.salts = [...new Set([...prev.salts, ...salts])]; else out.push({ base, salts });
      } else if (salts.length && out.length) out[out.length - 1].salts.push(...salts);   // '(as fumarate)' 처럼 따로 떨어진 염
    }
    return out;
  }

  /* 제형 → 비교용 분류 '정제', '정제(서방)', '흡입제' … */
  const FORMS = [
    [/intravesical|bladder instillation|방광/i, "방광내 주입제"], [/inhal|nebul|흡입/i, "흡입제"], [/ophthalm|eye drop|점안/i, "점안제"], [/nasal|비강|점비/i, "비강제"],
    [/inject|infusion|vial|syringe|\bpen\b|for injection|cartridge|ampoule|주사|펜|프리필드|시린지|바이알|카트리지|앰플|^주$|[가-힣]주(?=[\d(\s.,/]|$)/i, "주사제"],
    [/transdermal|patch|패치|첩부/i, "패치제"], [/suppositor|좌제|좌약/i, "좌제"],
    [/cream|ointment|\bgel\b|lotion|topical|외용|크림|연고|겔|로션/i, "외용제"],
    [/capsule|캡슐/i, "캡슐제"], [/tablet|\btab\b|정제|[가-힣]정(?=[\d(\s.,/]|$)|^정$/i, "정제"],
    [/syrup|suspension|oral solution|elixir|시럽|현탁|내용액/i, "경구액제"], [/granul|sachet|powder|과립|[가-힣]산(?=[\d(\s]|$)/i, "산·과립제"],
  ];
  const MODS = [[/extended|prolonged|sustained|modified|controlled[\s-]release|\b(er|sr|xr|cr|xl|mr|la)\b|서방/i, "서방"],
    [/orally disintegrating|\bodt\b|구강붕해/i, "구강붕해"], [/chewable|츄어블/i, "씹는"], [/effervescent|발포/i, "발포"]];
  function formOf(...texts) {
    const t = texts.filter(Boolean).join(" ");
    const f = FORMS.find(([re]) => re.test(t));
    if (!f) return null;
    const m = MODS.find(([re]) => re.test(t));
    return f[1] + (m && /정제|캡슐제/.test(f[1]) ? `(${m[1]})` : "");
  }
  function freqOf(text) {
    const t = String(text || "");
    let m = t.match(/1\s*일\s*(\d)\s*회/) || t.match(/(\d)\s*(?:times|x)\s*(?:a|per)\s*day/i);
    if (m) return +m[1];
    if (/once[\s-]daily|once a day/i.test(t)) return 1;
    if (/twice[\s-]daily|twice a day/i.test(t)) return 2;
    if (/three times|thrice/i.test(t)) return 3;
    return null;
  }

  /* ---------------- 1단계: 신규 허가 ---------------- */
  const EXCLUDE = [
    [/veterinar|for animal|animal use|동물용|兽药/i, "동물용 의약품"],
    [/package insert|leaflet|labell?ing change|label change|설명서|prescribing information|patient information/i, "설명서 변경"],
    [/pack(?:ing|age)?\s*(?:size|change)|change (?:in|of) pack|포장 변경|포장단위/i, "포장 변경"],
  ];
  const dget = (r, ...ks) => { const d = r.data || {}; for (const k of ks) if (d[k] != null && d[k] !== "") return d[k]; return null; };
  const dayOf = (r) => r.official_date || dget(r, "공시일", "허가일", "등록일", "일자");
  const addD = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

  function normalize(r) {
    // 공시(중국)는 제목이 '…허가 획득 공고' 같은 문장이라 제목에서 성분을 뽑지 않음 → 성분 칸이 없으면 '확인 필요'
    const titleOk = !/^cn_disc/.test(r.source_id);
    const ingText = r.ingredient || dget(r, "성분명", "주성분", "Active ingredient", "성분·함량", "의약품명") || (titleOk ? r.title_en || r.title : "");
    const ings = ingredients(ingText);
    const form = formOf(dget(r, "제형", "Dosage form", "제형(추정)"), r.title, dget(r, "의약품명", "성분·함량"));
    return {
      r, ings, bases: ings.map((x) => x.base).sort(), salts: ings.flatMap((x) => x.salts),
      form, strengths: strengths(dget(r, "함량", "성분·함량", "Strength"), r.title, ingText),
      freq: freqOf(dget(r, "용법", "용법·용량", "Dosage")), country: (UI.SOURCES.find((s) => s.id === r.source_id) || {}).country,
    };
  }

  function stage1(records, from, to, cfg) {
    const out = { items: [], excluded: {}, raw: records.length };
    const ex = (why) => { out.excluded[why] = (out.excluded[why] || 0) + 1; };
    const groups = new Map();
    const today = to;
    for (const r of records) {
      if (r.first_seen_date < from || r.first_seen_date > to) continue;
      if (UI.isDocRow(r)) continue;                                   // PDF 문서 단위 기록(문서에서 뽑은 행만 셈)
      const day = dayOf(r);
      const txt = [r.title, r.title_en, r.status, dget(r, "문서명", "신청 유형", "구분", "허가 종류")].join(" ");
      const bad = EXCLUDE.find(([re]) => re.test(txt));
      if (bad) { ex(bad[1]); continue; }
      if (!day) { ex("공식 일자 없음"); continue; }
      if (day > addD(today, 1)) { ex("미래 날짜(자료 오류)"); continue; }
      if (day < addD(r.first_seen_date, -cfg.backfillDays)) { ex("과거 자료 적재분"); continue; }
      const n = normalize(r);
      n.day = day;
      const key = n.bases.length ? `${n.bases.join("+")}|${n.form || "제형 미상"}|${[...n.strengths].sort().join(",")}` : `name:${String(r.title || "").toLowerCase().slice(0, 80)}`;
      const g = groups.get(key);
      if (g) { g.records.push(r); g.countries.add(n.country); if (!g.n.form && n.form) g.n = n; }
      else groups.set(key, { key, n, records: [r], countries: new Set([n.country]) });
    }
    const dup = [...groups.values()].reduce((a, g) => a + g.records.length - 1, 0);
    if (dup) out.excluded["여러 출처의 같은 품목(1건으로 셈)"] = dup;
    out.items = [...groups.values()];
    return out;
  }

  /* ---------------- 2단계: 국내 비교 ---------------- */
  function krIndex(rows) {                    // 식약처 품목 → 성분 묶음(허가 품목만. 임상 승인은 .ct 로 따로)
    const byKey = new Map();
    const ct = new Map();
    for (const x of rows.filter((r) => r.src === "ct")) {
      if (ct.has(x.record_key)) continue;
      const ings = ingredients(x.ingredient);
      ct.set(x.record_key, { ...x, ings, bases: ings.map((i) => i.base).sort(), text: String(x.title || "").toLowerCase(), term: x.term });
    }
    for (const x of rows.filter((r) => r.src !== "ct")) {
      if (byKey.has(x.record_key)) continue;
      const ings = ingredients(x.ingredient);
      byKey.set(x.record_key, { ...x, ings, bases: ings.map((i) => i.base).sort(), salts: ings.flatMap((i) => i.salts),
        formCat: formOf(x.form, x.title), strengths: strengths(x.strength, x.title), freq: freqOf(x.dosage) });
    }
    const all = [...byKey.values()].filter((k) => k.bases.length);
    const live = all.filter((k) => !/취하|취소|만료/.test(k.status || ""));
    live.gone = all.filter((k) => /취하|취소|만료/.test(k.status || ""));   // 국내에 있었으나 취하·취소된 품목
    live.ct = [...ct.values()];                                              // 국내 임상시험 계획 승인(식약처)
    return live;
  }
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const baseOf = (b) => b.split(" ")[0];      // 'formoterol' == 'formoterol' (뒤에 붙은 말은 무시하고 첫 단어로도 맞춰 봄)
  /* 같은 성분의 산·염 이름 맞추기: 'hyaluronic acid' ↔ 'sodium hyaluronate', 'valproic acid' ↔ 'valproate' → 'hyaluron', 'valpro' */
  const stem = (b) => { const w = b.replace(/\s+acid$/, "").split(" ")[0]; return w.length > 6 ? w.replace(/(ic|ate|ite)$/, "") : w; };
  const hasBase = (k, b) => k.bases.includes(b) || k.bases.some((x) => baseOf(x) === baseOf(b) || stem(x) === stem(b));

  function classify(item, kr, coverage, cfg) {
    const n = item.n, out = { types: [], notes: [], kr: [], closest: null };
    if (!n.bases.length) { out.check = "영문 성분명이 없어 국내 품목과 비교할 수 없음"; return out; }
    const per = n.bases.map((b) => ({ b, ks: kr.filter((k) => hasBase(k, b)) }));
    const missing = per.filter((p) => !p.ks.length).map((p) => p.b);
    out.kr = [...new Map(per.flatMap((p) => p.ks).map((k) => [k.record_key, k])).values()];
    if (missing.length) {
      if (coverage < cfg.krCoverageMin) {
        out.check = `국내 허가정보 적재 중(${Math.round(coverage * 100)}%) — '${missing.join(", ")}'가 아직 안 보임`;
        out.tentative = "국내 미도입 성분";
        return out;
      }
      out.types.push("국내 미도입 성분");
      const gone = (kr.gone || []).filter((k) => missing.some((b) => hasBase(k, b)));
      out.notes.push(`국내 허가 품목에 없는 성분: ${missing.join(", ")}` +
        (gone.length ? ` (과거 허가 후 취하·취소: ${gone.slice(0, 2).map((k) => `${k.title} ${k.status || ""}`.trim()).join(", ")})` : ""));
      out.gone = gone;
      // 국내 허가는 없지만 국내 임상(식약처 임상시험 계획 승인)이 있는지
      const kct = (kr.ct || []).filter((k) => missing.some((b) => hasBase(k, b) || k.term === b || k.term === baseOf(b) || k.term === stem(b)));
      if (kct.length) {
        const top = kct.slice().sort((a, b) => String(b.phase || "").localeCompare(String(a.phase || "")))[0];
        out.notes.push(`국내 임상 진행: ${kct.length}건(최근 ${top.permit_date || "-"} ${PHK[top.phase] || top.phase || "단계 미상"} · ${top.company || ""})`);
        out.krCt = kct;
      }
    }
    out.krComboMax = Math.max(0, ...out.kr.map((k) => n.bases.filter((b) => hasBase(k, b)).length));
    const sameSet = out.kr.filter((k) => k.bases.length === n.bases.length && n.bases.every((b) => hasBase(k, b)));
    if (n.bases.length > 1 && !missing.length && !sameSet.length) { out.types.push("복합 조합"); out.notes.push("각 성분은 국내에 있으나 같은 조합의 복합제가 없음"); }
    if (sameSet.length) {
      if (!n.form) out.check = "이 제품의 제형 정보가 없어 국내 품목과 비교할 수 없음";
      const sameForm = n.form ? sameSet.filter((k) => k.formCat === n.form) : [];
      if (n.form && !sameForm.length && sameSet.some((k) => !k.formCat))   // 제형을 모르는 국내 품목이 하나라도 있으면 '다르다'고 단정하지 않음
        out.check = out.check || `국내 같은 성분 품목 중 제형을 알 수 없는 것이 있어 제형 차이를 단정할 수 없음(${sameSet.filter((k) => !k.formCat).map((k) => k.title).slice(0, 3).join(", ")})`;
      else if (n.form && !sameForm.length) { out.types.push("제형 차이"); out.notes.push(`국내 제형: ${[...new Set(sameSet.map((k) => k.formCat || "미상"))].join(", ")}`); }
      const pool = sameForm.length ? sameForm : sameSet;
      if (n.salts.length && pool.every((k) => k.salts.length && !n.salts.some((s) => k.salts.includes(s)))) {
        out.types.push("염 차이"); out.notes.push(`국내 염: ${[...new Set(pool.flatMap((k) => k.salts))].join(", ") || "-"}`);
      }
      if (sameForm.length && n.strengths.length && sameForm.some((k) => k.strengths.length)
          && n.strengths.some((s) => !sameForm.some((k) => k.strengths.includes(s)))) {
        out.types.push("용량 차이"); out.notes.push(`국내 함량: ${[...new Set(sameForm.flatMap((k) => k.strengths))].slice(0, 6).join(", ")}`);
      }
      out.closest = (sameForm[0] || sameSet[0]);
      if (!out.types.length && !out.check) out.same = true;          // 성분·제형·염·함량 모두 같음 → 국내와 같은 제품
    } else out.closest = out.kr[0] || null;
    if (n.strengths.length === 0 && sameSet.length && !out.types.length && !out.same) out.check = out.check || "함량 정보가 없어 비교할 수 없음";
    out.types.sort((a, b) => TYPES.indexOf(a) - TYPES.indexOf(b));
    if (out.types.length && coverage < cfg.krCoverageMin) {   // 국내 자료가 덜 찼으면 '다르다'는 판정도 잠정 → 확인 필요로
      out.tentative = out.types[0];
      out.check = `국내 허가정보 적재 중(${Math.round(coverage * 100)}%) — 국내 품목이 더 들어오면 판정이 바뀔 수 있음`;
      out.types = [];
    }
    return out;
  }

  /* ---------------- 3단계: 점수 ---------------- */
  function grade(total, cfg) { return (cfg.grades.find((g) => total >= g.min) || { g: "-" }).g; }
  function score(c, rv, cfg) {
    const auto = {
      diff: cfg.diffByType[c.type] || 1, market: cfg.marketDefault, req: cfg.reqDefault,
    };
    const why = {
      diff: c.notes[0] || c.type, market: "시장 규모 자료 없음(출처 미정) — 보통으로 계산",
      req: `${c.countryKo} 허가 완료 · 국내 허가에 필요한 자료(임상·가교시험)는 확인 전`,
    };
    const s = { ...auto, ...((rv && rv.scores) || {}) }, reasons = { ...why, ...((rv && rv.reasons) || {}) };
    const total = cfg.items.reduce((a, it) => a + (+s[it.k] || 0), 0);
    let g = grade(total, cfg), marketFlag = null;
    const marketSet = rv && rv.scores && rv.scores.market != null;
    if (!marketSet) marketFlag = "시장성 확인 필요";
    else if (g !== "A" && +s.market < 2 && grade(total - s.market + 2, cfg) === "A") { g = "A"; marketFlag = "시장성 확인 필요"; }
    return { s, reasons, total, g, auto: !rv || !rv.scores, marketFlag };
  }

  /* ---------------- 전체 ---------------- */
  async function loadConfig() {
    try { const row = await API.evalConfig(); return { ...DEFAULT_CONFIG, ...((row && row.config) || {}), _row: row }; }
    catch (e) { return { ...DEFAULT_CONFIG, _err: e }; }
  }

  async function run(opts) {
    const cfg = opts.cfg || await loadConfig();
    const to = opts.to, from30 = addD(to, -29);
    if (!UI.SOURCES.length) throw new Error("출처 목록을 읽지 못해 계산할 수 없습니다(107번 SQL 실행 후 새로고침).");
    const srcIds = UI.SOURCES.filter((s) => ["IN", "IL", "CN"].includes(s.country) && !/^cortellis_|_leaflet$|_ingredient$/.test(s.id)).map((s) => s.id);
    const [records, krCount, reviews] = await Promise.all([
      API.approvalsSeen(from30, to, srcIds, addD(from30, -cfg.backfillDays)),
      Promise.resolve(Number((UI.SOURCES.find((x) => x.id === "kr_mfds_permit") || {}).record_count) || 0)
        .then((c) => c || API.krPermitCount().catch(() => 0)),
      API.reviews().catch((e) => { opts.warn && opts.warn("평가 저장 표가 없습니다 — 105번 SQL 을 실행해 주세요. (" + e.message + ")"); return []; }),
    ]);
    const krSrc = UI.SOURCES.find((s) => s.id === "kr_mfds_permit") || {};
    const krTotal = Number(krSrc.total_on_site) || 0;
    const coverage = krTotal ? Math.min(1, krCount / krTotal) : (krCount > 30000 ? 1 : 0);
    const s30 = stage1(records, from30, to, cfg);
    const terms = [...new Set(s30.items.flatMap((g) => g.n.bases.flatMap((b) => [...variants(b), baseOf(b), stem(b)])))].filter((t) => t.length >= 4);
    let krRows = [], krErr = null;
    try { krRows = terms.length ? await API.krMatch(terms) : []; } catch (e) { krErr = e; }
    const kr = krIndex(krRows);
    const rv = new Map(reviews.map((x) => [x.cand_key, x]));
    const cands = s30.items.map((g) => {
      const c = krErr ? { types: [], notes: [], kr: [], check: "국내 비교를 못 함: " + (krErr.message || krErr) } : classify(g, kr, coverage, cfg);
      const n = g.n, r = g.n.r;
      const countries = [...g.countries].filter(Boolean);
      const cand = {
        key: g.key, grp: g, r, records: g.records, n, ...c, type: c.types[0] || null,
        name: n.ings.length ? n.ings.map((i) => i.base.replace(/\b\w/g, (m) => m.toUpperCase())).join(" + ") : (r.title || "-"),
        title: r.title, indication: r.indication || dget(r, "적응증", "Indication"), company: r.company,
        countries, countryKo: countries.map((x) => COUNTRY_KO[x] || x).join("·"), day: n.day, firstSeen: r.first_seen_date,
        review: rv.get(g.key) || null,
      };
      cand.status = c.same ? "same" : c.check ? "check" : c.types.length ? "cand" : "check";
      if (cand.status === "cand") Object.assign(cand, score(cand, cand.review, cfg));
      if (cand.review && cand.review.rights === "계약됨") cand.rightsTaken = true;
      return cand;
    });
    const sum = (list) => {
      const s1 = list.length, same = list.filter((c) => c.status === "same"), s2 = list.filter((c) => c.status !== "same");
      const rights = s2.filter((c) => c.rightsTaken), rest = s2.filter((c) => !c.rightsTaken);
      const a = rest.filter((c) => c.status === "cand" && c.g === "A").sort((x, y) => y.total - x.total);
      const bc = rest.filter((c) => c.status === "cand" && c.g !== "A"), chk = rest.filter((c) => c.status === "check");
      return { s1, same: same.length, s2: s2.length, rights: rights.length, bc: bc.length, check: chk.length, a, list };
    };
    const within = (d) => cands.filter((c) => c.firstSeen >= d);
    let period = { k: "today", l: "오늘", from: to }, list = within(to);
    if (!list.length) { period = { k: "7", l: "최근 7일", from: addD(to, -6) }; list = within(period.from); }
    if (!list.length) { period = { k: "30", l: "최근 30일", from: from30 }; list = cands; }
    return { cfg, to, period, cands, main: sum(list), d30: sum(cands), s30, coverage, krCount, krTotal, krErr, within, sum,
             today: sum(within(to)), d7: sum(within(addD(to, -6))) };
  }

  function head(active, day) {
    return `<div class="pagehead xhead"><div><h1>개량신약·차별화 제품 발굴</h1>
        <p class="sub">해외 신규 허가를 국내 허가 품목과 비교해 우선 검토할 품목을 좁힙니다. 자동 판정·점수는 초안이며 담당자가 확정합니다.</p></div>
      <div class="xtabs"><span class="small">${UI.esc(day)} 기준</span>
        <a class="${active === "c" ? "on" : ""}" href="index.html">오늘의 결론</a><a class="${active === "e" ? "on" : ""}" href="eval.html">품목별 상세·평가</a></div></div>`;
  }
  window.SELECT = { canon, variants, head, run, loadConfig, DEFAULT_CONFIG, TYPES, addD, ingredients, formOf, strengths, freqOf, stage1, classify, krIndex, score, grade };
})();
