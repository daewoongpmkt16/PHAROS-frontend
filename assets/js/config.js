/* Supabase 접속 정보 — 공개돼도 되는 값만 넣습니다.
   - supabaseUrl    : Project Settings > API > Project URL
   - supabaseAnonKey: Project Settings > API > anon(public) 키
   anon 키는 브라우저에 노출되는 공개용 키이며, 데이터는 로그인 + RLS 정책으로 보호됩니다.
   service_role 키는 절대 넣지 마세요(백엔드 GitHub Secrets 전용).
   두 값이 비어 있으면 샘플 데이터(데모 모드)로 화면만 보여줍니다. */
window.PHAROS_CONFIG = {
  supabaseUrl: "https://pmivahoyezlkrxsnxbqf.supabase.co",
  supabaseAnonKey: "sb_publishable_fBADA-ca68nLrCae4GDakA_rDgvGH0a",
};
