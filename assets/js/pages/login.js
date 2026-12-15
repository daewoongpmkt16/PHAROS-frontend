/* 로그인 화면 — 회원가입 없음(계정은 관리자가 Supabase 에서 발급) */
(function () {
  const $ = (s) => document.querySelector(s);
  const next = () => {
    const v = new URLSearchParams(location.search).get("next") || "index.html";
    return /^[a-z0-9/_-]+\.html(\?[^#]*)?$/i.test(v) ? v : "index.html";   // 같은 사이트 안의 화면으로만 이동
  };
  (async () => {
    if (window.API.mode === "demo") { $("#demoNote").hidden = false; }
    try { if (await window.API.session() && window.API.mode !== "demo") return location.replace(next()); } catch (e) { /* 로그인 필요 */ }
    $("#loginForm").hidden = false;
  })();
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault(); $("#loginErr").textContent = ""; $("#btn").disabled = true;
    try { await window.API.signIn($("#email").value.trim(), $("#pw").value); location.replace(next()); }
    catch (er) { $("#loginErr").textContent = "로그인 실패: 이메일 또는 비밀번호를 확인하세요."; console.error(er); }
    finally { $("#btn").disabled = false; }
  });
})();
