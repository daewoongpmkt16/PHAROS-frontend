/* 데이터 조회·저장 함수 — 화면(pages/*.js)은 이 함수들만 사용합니다.
   실데이터: Supabase(anon 키 + 로그인 + RLS) / 데모: demo-data.js 샘플 */
(function () {
  const CFG = window.PHAROS_CONFIG || {};
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
  const SEARCH_COLS = ["title", "title_en", "ingredient", "dev_code", "company", "indication", "accept_no", "approval_no"];
  const LATE = ["P2", "P2/3", "P3"];

  /* ---------------- Supabase ---------------- */
  function liveApi() {
    const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "pharos-cn-auth" },
    });
    const clean = (s) => String(s).replace(/[,()*%\\.:"]/g, " ").trim();
    const orSearch = (q) => SEARCH_COLS.map((c) => `${c}.ilike.*${clean(q)}*`).join(",");
    const ok = ({ data, error, count }) => { if (error) throw error; return count === undefined || count === null ? data : { rows: data, count }; };
    function filters(qb, f) {
      if (f.source) qb = qb.eq("source_id", f.source);
      if (f.sources && f.sources.length) qb = qb.in("source_id", f.sources);
      if (f.stage) qb = qb.eq("stage", f.stage);
      if (f.phases && f.phases.length) qb = qb.in("phase", f.phases);
      const col = f.dateField === "first_seen" ? "first_seen_date" : "official_date";
      if (f.from) qb = qb.gte(col, f.from);
      if (f.to) qb = qb.lte(col, f.to);
      if (f.onOfficial) qb = qb.eq("official_date", f.onOfficial);
      if (f.onFirstSeen) qb = qb.eq("first_seen_date", f.onFirstSeen);
      if (f.notOfficial) qb = qb.or(`official_date.is.null,official_date.neq.${f.notOfficial}`);
      if (f.q && clean(f.q)) qb = qb.or(orSearch(f.q));
      return qb;
    }
    const range = (qb, f) => { const s = f.pageSize || 50, p = f.page || 0; return qb.range(p * s, p * s + s - 1); };
    return {
      mode: "live",
      async session() { return (await sb.auth.getSession()).data.session; },
      async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
      async signOut() { await sb.auth.signOut(); },
      async me() { return (await sb.auth.getUser()).data.user; },
      async myRole() {
        const { data: u } = await sb.auth.getUser();
        if (!u || !u.user) return null;
        const { data, error } = await sb.from("user_roles").select("role").eq("user_id", u.user.id).maybeSingle();
        if (error) throw error;                      // 권한 조회 오류는 '권한 없음'과 구분해 화면에 표시
        return data ? data.role : null;
      },
      async sources() { return ok(await sb.from("v_source_status").select("*").order("sort_order")); },
      async records(f = {}) {
        let qb = filters(sb.from("v_records").select("*", { count: "exact" }), f);
        const o = f.order || { col: f.dateField === "first_seen" ? "first_seen_at" : "official_date", asc: false };
        qb = qb.order(o.col, { ascending: !!o.asc, nullsFirst: false }).order("id", { ascending: false });
        return ok(await range(qb, f));
      },
      async changes(f = {}) {
        let qb = sb.from("v_changes").select("*", { count: "exact" });
        if (f.type) qb = qb.eq("change_type", f.type);
        if (f.source) qb = qb.eq("source_id", f.source);
        if (f.sources && f.sources.length) qb = qb.in("source_id", f.sources);
        if (f.on) qb = qb.eq("detected_date", f.on);
        if (f.from) qb = qb.gte("detected_date", f.from);
        if (f.to) qb = qb.lte("detected_date", f.to);
        if (f.recordId) qb = qb.eq("record_id", f.recordId);
        if (f.lateOnly) qb = qb.eq("stage", "late");
        if (f.fields && f.fields.length) qb = qb.overlaps("changed_fields", f.fields);   // 예: 단계·상태가 바뀐 것만
        return ok(await range(qb.order("detected_at", { ascending: false }), f));
      },
      async progress(from, to) { return ok(await sb.rpc("pharos_progress", { p_from: from, p_to: to })); },   // 111번 SQL
      async summary(from, to, basis) { return ok(await sb.rpc("pharos_summary", { p_from: from, p_to: to, p_basis: basis })); },   // 112번 SQL
      async summaryItems(from, to, basis, country, category) {
        const ids = ok(await sb.rpc("pharos_summary_ids", { p_from: from, p_to: to, p_basis: basis, p_country: country || null, p_category: category })).map((x) => x.id);
        const out = [];
        for (let i = 0; i < ids.length; i += 200) out.push(...ok(await sb.from("v_records").select("*").in("id", ids.slice(i, i + 200))));
        return out.sort((a, b) => String(b.official_date || "").localeCompare(String(a.official_date || "")));
      },
      /* 인사이트(115번 SQL) */
      async topCompanies(from, to, basis) { return ok(await sb.rpc("pharos_top_companies", { p_from: from, p_to: to, p_basis: basis })); },
      async topIndications(from, to, basis) { return ok(await sb.rpc("pharos_top_indications", { p_from: from, p_to: to, p_basis: basis })); },
      async upcoming(days) { return ok(await sb.rpc("pharos_upcoming", { p_days: days })); },
      async krCtOrigin(from, to) { return ok(await sb.rpc("pharos_kr_ct_origin", { p_from: from, p_to: to })); },
      async drugLookup(q) { return ok(await sb.rpc("pharos_drug_lookup", { p_q: q })); },
      async dayCounts(day, source, sources) {
        if (!source && sources && sources.length) {           // 나라별: 99번 SQL 함수(없으면 출처마다 세어 합침)
          try { return ok(await sb.rpc("dash_day_counts_src", { p_day: day, p_sources: sources })); }
          catch (e) { const parts = await Promise.all(sources.map((x) => sb.rpc("dash_day_counts", { p_day: day, p_source: x }).then(ok)));
            const m = {}; parts.flat().forEach((r) => { const k = r.event_type + "|" + r.stage; m[k] = m[k] || { ...r, official: 0, fresh: 0 };
              m[k].official += Number(r.official); m[k].fresh += Number(r.fresh); }); return Object.values(m); }
        }
        return ok(await sb.rpc("dash_day_counts", { p_day: day, p_source: source || null }));
      },
      async recordsByIds(ids) { return ids.length ? ok(await sb.from("v_records").select("*").in("id", ids)) : []; },
      async recordById(id) { const { data, error } = await sb.from("v_records").select("*").eq("id", id).maybeSingle(); if (error) throw error; return data; },
      async phaseCounts(from, sources) {
        try { return ok(await sb.rpc("dash_phase_src", { p_from: from || null, p_sources: sources && sources.length ? sources : null })); }
        catch (e) { if (sources && sources.length) throw new Error("나라별 단계 집계 함수가 없습니다 — Supabase 에서 99_country_dashboard.sql 을 실행해 주세요."); return ok(await sb.rpc("dash_phase", { p_from: from || null })); }
      },
      async runs(limit = 80) { return ok(await sb.from("collection_runs").select("*").order("started_at", { ascending: false }).limit(limit)); },
      /* 수집·검증 현황(일자별) — 날짜는 한국 시간 */
      async runDays(from, to) { return ok(await sb.rpc("dash_run_days", { p_from: from, p_to: to })); },
      async runSources(from, to) { return ok(await sb.rpc("dash_run_sources", { p_from: from, p_to: to })); },
      async runsOn(day) {
        const next = new Date(Date.parse(day + "T00:00:00+09:00") + 86400e3).toISOString();
        return ok(await sb.from("collection_runs").select("*").gte("started_at", day + "T00:00:00+09:00").lt("started_at", next)
          .order("started_at", { ascending: true }).limit(5000));
      },
      async runningNow() { return ok(await sb.from("collection_runs").select("*").eq("status", "running").order("started_at", { ascending: false }).limit(50)); },
      /* 화면에서 수집 실행·진행 상황: Edge Function collect-trigger (GitHub 토큰은 함수에만 있음) */
      async collect(action, body = {}) {
        const { data, error } = await sb.functions.invoke("collect-trigger", { body: { action, ...body } });
        if (error) {
          let msg = error.message;
          try { const j = await error.context.json(); msg = j.error || msg; } catch (e) { /* 본문 없음 */ }
          const err = new Error(msg); err.code = error.context && error.context.status; err.missing = /Failed to send|404|not found/i.test(String(error.message)); throw err;
        }
        return data;
      },
      /* 외부 자료(Cortellis 엑셀) 올리기: 비공개 보관함 imports/inbox → import-files 작업이 읽어 저장(관리자만) */
      async uploadImport(file) {
        const t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 19).replace(/[-:T]/g, "");
        const safe = file.name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/_+/g, "_").slice(-80) || "file.xls";
        const path = `inbox/${t}_${Math.random().toString(36).slice(2, 6)}_${safe}`;
        ok(await sb.storage.from("imports").upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" }));
        return path;
      },
      async listImports(folder) {
        const { data, error } = await sb.storage.from("imports").list(folder, { limit: 30, sortBy: { column: "created_at", order: "desc" } });
        if (error) throw error;
        return (data || []).filter((x) => x.id);
      },
      /* ---- 오늘의 결론 · 품목별 상세·평가(105번 SQL) ---- */
      async approvalsSeen(from, to, sources, minOfficial) {  // 최초 확인일이 기간 안인 해외 허가 기록(페이지로 나눠 모두)
        /* 10분 동안 기억(같은 날·같은 출처) — 결론·상세·보고서를 오가도 다시 받지 않음. 116번 SQL 이 있으면 가벼운 칸만 */
        const ck = `pharos.appr.${from}.${to}.${sources.length}`;
        try { const x = JSON.parse(sessionStorage.getItem(ck) || "null"); if (x && Date.now() - x.t < 600e3) return x.v; } catch (e) { /* */ }
        let LITE = true;
        try { const t = await sb.from("v_approvals_lite").select("id").limit(1); if (t.error) LITE = false; } catch (e) { LITE = false; }
        const out = [];                                    // 공식 일자가 아주 오래된 것(과거 자료 적재분)은 DB 에서 미리 거름
        for (let p = 0; p < 40; p++) {                    // 화면 계산에 필요한 칸만(원본 기록 전체는 상세에서 다시 읽음)
          const { data, error } = await sb.from(LITE ? "v_approvals_lite" : "v_records").select("*").in("source_id", sources).in("event_type", ["APPROVAL", "REGISTRY"])
            .gte("first_seen_date", from).lte("first_seen_date", to).or(`official_date.gte.${minOfficial || "1900-01-01"},official_date.is.null`)
            .order("id", { ascending: true }).range(p * 1000, p * 1000 + 999);
          if (error) throw error;
          out.push(...data);
          if (data.length < 1000) break;
        }
        try { sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), v: out })); } catch (e) { /* 저장 공간 부족이면 기억 안 함 */ }
        return out;
      },
      async krMatch(terms) {                             // 성분 이름 → 국내 허가 품목(식약처)
        /* 성분별 국내 비교 결과는 하루 동안 기억(국내 허가정보는 하루 몇 번만 바뀜) → 두 번째부터는 새 성분만 물어봄 */
        const KEY = "pharos.krmatch.v2", day = new Date().toISOString().slice(0, 10);
        let memo = {};
        try { const x = JSON.parse(localStorage.getItem(KEY) || "{}"); if (x.day === day) memo = x.terms || {}; } catch (e) { /* */ }
        const known = terms.filter((t) => memo[t]), todo = terms.filter((t) => !memo[t]);
        const parts = [];                                  // 40개씩 묶어 2묶음씩 동시에(한 번에 너무 많으면 시간 제한에 걸림)
        for (let i = 0; i < todo.length; i += 40) parts.push(todo.slice(i, i + 40));
        const out = known.flatMap((t) => memo[t]);
        for (let i = 0; i < parts.length; i += 2) {
          const rs = await Promise.all(parts.slice(i, i + 2).map((p) => sb.rpc("pharos_kr_match", { p_terms: p })));
          rs.forEach((r, j) => { const rows = ok(r); out.push(...rows);
            parts[i + j].forEach((t) => { memo[t] = rows.filter((x) => x.term === t).slice(0, 30)
              .map((x) => ({ ...x, dosage: x.dosage ? String(x.dosage).slice(0, 120) : x.dosage })); }); });
        }
        try { localStorage.setItem(KEY, JSON.stringify({ day, terms: memo })); } catch (e) { /* 공간 부족이면 기억 안 함 */ }
        return out;
      },
      async krPermitCount() {
        const { count, error } = await sb.from("records").select("id", { count: "exact", head: true }).eq("source_id", "kr_mfds_permit");
        if (error) throw error; return count || 0;
      },
      async evalConfig() { const { data, error } = await sb.from("eval_config").select("*").eq("id", 1).maybeSingle(); if (error) throw error; return data; },
      async saveEvalConfig(config, by) { ok(await sb.from("eval_config").upsert({ id: 1, config, updated_by: by, updated_at: new Date().toISOString() })); },
      async reviews() { return ok(await sb.from("candidate_reviews").select("*")); },
      async reviewLog(key) { return ok(await sb.from("candidate_review_log").select("*").eq("cand_key", key).order("edited_at", { ascending: false }).limit(20)); },
      async saveReview(row, before, reason, editor) {
        ok(await sb.from("candidate_reviews").upsert({ ...row, updated_by: editor, updated_at: new Date().toISOString() }));
        ok(await sb.from("candidate_review_log").insert({ cand_key: row.cand_key, before: before || null, after: row, reason, editor }));
      },
      async fillRates() { return ok(await sb.from("v_fill_rates").select("*")); },
      async watchlist() { return ok(await sb.from("watchlist").select("*").order("created_at", { ascending: false })); },
      async addWatch(keyword, note) { ok(await sb.from("watchlist").insert({ keyword, note })); },
      async delWatch(id) { ok(await sb.from("watchlist").delete().eq("id", id)); },
      async adminUsers() { return ok(await sb.rpc("admin_list_users")); },
      async setRole(userId, role) { ok(await sb.rpc("admin_set_role", { p_user: userId, p_role: role || null })); },
    };
  }

  /* ---------------- 데모(샘플 데이터) ---------------- */
  function demoApi() {
    const D = window.PHAROS_DEMO();
    const match = (r, q) => SEARCH_COLS.some((c) => String(r[c] || "").toLowerCase().includes(q.toLowerCase()));
    const filt = (f) => D.records.filter((r) => {
      if (f.source && r.source_id !== f.source) return false;
      if (f.sources && f.sources.length && !f.sources.includes(r.source_id)) return false;
      if (f.stage && r.stage !== f.stage) return false;
      if (f.phases && f.phases.length && !f.phases.includes(r.phase)) return false;
      const v = f.dateField === "first_seen" ? r.first_seen_date : r.official_date;
      if (f.from && !(v && v >= f.from)) return false;
      if (f.to && !(v && v <= f.to)) return false;
      if (f.onOfficial && r.official_date !== f.onOfficial) return false;
      if (f.onFirstSeen && r.first_seen_date !== f.onFirstSeen) return false;
      if (f.notOfficial && r.official_date === f.notOfficial) return false;
      if (f.q && !match(r, f.q)) return false;
      return true;
    });
    const sortBy = (arr, col, asc) => arr.slice().sort((a, b) => {
      const x = a[col], y = b[col];
      if (x == null && y == null) return b.id - a.id; if (x == null) return 1; if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : b.id - a.id) * (asc ? 1 : -1);
    });
    const page = (arr, f) => { const s = f.pageSize || 50, p = f.page || 0; return arr.slice(p * s, p * s + s); };
    let watch = [{ id: 1, keyword: "司美格鲁肽", note: "GLP-1 경쟁 품목", created_at: D.today + "T09:00:00+09:00" },
                 { id: 2, keyword: "BL-M07D1", note: "ADC 관심", created_at: D.today + "T09:00:00+09:00" }];
    let users = [{ user_id: "u1", email: "admin@sample", role: "admin", last_sign_in_at: D.today + "T08:40:00+09:00" },
                 { user_id: "u2", email: "bd@sample", role: "viewer", last_sign_in_at: null },
                 { user_id: "u3", email: "new@sample", role: null, last_sign_in_at: null }];
    /* 일자별 화면용 샘플 실행 기록: 최근 7일, 출처마다 하루 1~6회 */
    const DSRC = D.sources.concat([
      { id: "il_idr_detail", org: "IDR", name_ko: "의약품 DB – 개별 의약품 상세", country: "IL", sort_order: 240 },
      { id: "il_mytrial", org: "MOH", name_ko: "임상시험(MyTrial) 검색·상세", country: "IL", sort_order: 270 },
      { id: "il_moh_new", org: "MOH", name_ko: "신규 허가 의약품 공시", country: "IL", sort_order: 210 },
      { id: "in_cdsco_ct", org: "CDSCO", name_ko: "임상시험 승인(CT Approvals)", country: "IN", sort_order: 310 },
      { id: "in_cdsco_sec", org: "CDSCO", name_ko: "전문가위원회(SEC) 권고·회의록", country: "IN", sort_order: 330 },
      { id: "in_ctgov", org: "CTGOV", name_ko: "임상시험 – ClinicalTrials.gov 인도", country: "IN", sort_order: 440 }]);
    D.sources = DSRC;
    const demoRuns = []; let rid = 1;
    for (let k = 6; k >= 0; k--) {
      const day = new Date(Date.parse(D.today + "T00:00:00+09:00") - k * 86400e3 + 9 * 3600e3).toISOString().slice(0, 10);
      DSRC.forEach((s, i) => {
        const times = s.country === "CN" ? 1 : 6;
        for (let t = 0; t < times; t++) {
          const hh = s.country === "CN" ? 8 : (s.country === "IN" ? 0 : 1) + t * 4, st = s.id === "il_moh_new" ? "blocked" : (k === 2 && i === 3 && t === 0) ? "failed" : (i % 5 === 1 ? "partial" : "success");
          const at = `${day}T${String(hh).padStart(2, "0")}:${String(10 + i).padStart(2, "0")}:00+09:00`;
          demoRuns.push({ id: rid++, day, source_id: s.id, started_at: at, finished_at: at, status: st, fetched: 20 + i,
            new_count: st === "success" || st === "partial" ? (i * 3 + k) % 9 : 0, changed_count: (i + k) % 3,
            message: st === "blocked" ? "보안 확인·차단 화면(우회하지 않음)" : st === "failed" ? "접속 실패: 시간 초과(샘플)" : "샘플 실행 기록",
            runner: "GitHub (샘플)", run_url: null });
        }
      });
    }
    let demoGh = [{ id: 1, workflow: "collect-il.yml", name: "collect-il", title: "collect-il", event: "schedule", status: "completed",
      conclusion: "success", created_at: D.today + "T07:41:00+09:00", run_started_at: D.today + "T07:41:00+09:00", updated_at: D.today + "T07:52:00+09:00", url: null }];
    return {
      mode: "demo",
      async session() { return { user: { email: "demo@sample" } }; },
      async signIn() {}, async signOut() {},
      async me() { return { email: "demo@sample" }; },
      async myRole() { return "admin"; },
      async sources() { return D.sources; },
      async records(f = {}) {
        const o = f.order || { col: f.dateField === "first_seen" ? "first_seen_at" : "official_date", asc: false };
        const all = sortBy(filt(f), o.col, o.asc);
        return { rows: page(all, f), count: all.length };
      },
      async changes(f = {}) {
        let a = D.changes.filter((c) => (!f.type || c.change_type === f.type) && (!f.source || c.source_id === f.source) &&
          (!f.sources || !f.sources.length || f.sources.includes(c.source_id)) &&
          (!f.on || c.detected_date === f.on) && (!f.from || c.detected_date >= f.from) && (!f.to || c.detected_date <= f.to) &&
          (!f.recordId || c.record_id === f.recordId) && (!f.lateOnly || c.stage === "late"));
        a = sortBy(a, "detected_at", false);
        return { rows: page(a, f), count: a.length };
      },
      async dayCounts(day, source, sources) {
        const m = {};
        D.records.filter((r) => (!source || r.source_id === source) && (!sources || !sources.length || sources.includes(r.source_id))).forEach((r) => {
          const off = r.official_date === day, fr = r.first_seen_date === day && r.official_date !== day;
          if (!off && !fr) return;
          const k = r.event_type + "|" + r.stage; m[k] = m[k] || { event_type: r.event_type, stage: r.stage, official: 0, fresh: 0 };
          if (off) m[k].official++; if (fr) m[k].fresh++;
        });
        return Object.values(m);
      },
      async phaseCounts(from, sources) {
        const m = {};
        D.records.filter((r) => (r.event_type === "TRIAL" || r.phase) && (!sources || !sources.length || sources.includes(r.source_id)) && (!from || (r.official_date && r.official_date >= from))).forEach((r) => {
          const p = r.phase || "미확인"; m[p] = m[p] || { phase: p, cnt: 0, set: new Set() }; m[p].cnt++; m[p].set.add(r.ingredient);
        });
        return Object.values(m).map((x) => ({ phase: x.phase, cnt: x.cnt, ingredients: x.set.size }));
      },
      async recordById(id) { return D.records.find((r) => r.id === id) || null; },
      async runs() { return D.runs; },
      async runDays(from, to) {
        const m = {};
        demoRuns.filter((r) => r.day >= from && r.day <= to).forEach((r) => {
          const x = m[r.day] = m[r.day] || { day: r.day, src: new Set(), runs: 0, new_sum: 0, changed_sum: 0, failed_runs: 0, last: {} };
          x.src.add(r.source_id); x.runs++; x.new_sum += r.new_count; x.changed_sum += r.changed_count; if (r.status === "failed") x.failed_runs++;
          x.last[r.source_id] = r.status;
        });
        return Object.values(m).map((x) => ({ day: x.day, sources: x.src.size, runs: x.runs, new_sum: x.new_sum, changed_sum: x.changed_sum,
          failed_runs: x.failed_runs, failed_last: Object.values(x.last).filter((v) => v === "failed").length,
          blocked_last: Object.values(x.last).filter((v) => v === "blocked").length }));
      },
      async runSources(from, to) {
        const m = {};
        demoRuns.filter((r) => r.day >= from && r.day <= to).forEach((r) => {
          const x = m[r.source_id] = m[r.source_id] || { source_id: r.source_id, runs: 0, ok_runs: 0, failed_runs: 0, blocked_runs: 0, new_sum: 0, changed_sum: 0 };
          x.runs++; if (["success", "partial"].includes(r.status)) x.ok_runs++; if (r.status === "failed") x.failed_runs++; if (r.status === "blocked") x.blocked_runs++;
          x.new_sum += r.new_count; x.changed_sum += r.changed_count; x.last_at = r.started_at; x.last_status = r.status; x.last_message = r.message;
        });
        return Object.values(m);
      },
      async runsOn(day) { return demoRuns.filter((r) => r.day === day); },
      async runningNow() { return []; },
      async collect(action, body = {}) {
        if (action === "status") return { runs: demoGh, requests: [] };
        demoGh = [{ id: Date.now(), workflow: "collect-il.yml", name: "collect-il", title: "collect-il", event: "workflow_dispatch",
          status: "queued", conclusion: null, created_at: new Date().toISOString(), url: null }, ...demoGh];
        return { ok: true, message: "샘플 모드: 실제로 실행하지 않았습니다" };
      },
      async fillRates() { return D.fill; },
      async watchlist() { return watch; },
      async addWatch(keyword, note) { watch = [{ id: Date.now(), keyword, note, created_at: new Date().toISOString() }, ...watch]; },
      async delWatch(id) { watch = watch.filter((w) => w.id !== id); },
      async adminUsers() { return users; },
      async setRole(id, role) { users = users.map((u) => (u.user_id === id ? { ...u, role: role || null } : u)); },
    };
  }

  let forceDemo = false;
  try { forceDemo = /[?&]demo=1/.test(location.search) || sessionStorage.getItem("pharos-demo") === "1"; if (/[?&]demo=1/.test(location.search)) sessionStorage.setItem("pharos-demo", "1"); } catch (e) { /* 저장소 사용 불가 */ }
  const live = CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase && !forceDemo;
  window.API = live ? liveApi() : demoApi();
  window.API.today = today;
  window.API.LATE = LATE;
})();
