/* 관리 > 사용자 권한 — 계정 생성은 Supabase 대시보드, 이 화면은 권한(조회/관리자) 부여·회수만 */
(function () {
  const { $, esc, fmtTs, fail } = UI;
  const RL = { admin: "관리자", viewer: "조회", "": "권한 없음" };
  async function render(main, ctx) {
    main.innerHTML = `<h1>사용자 권한</h1>
      <p class="sub">계정은 Supabase 대시보드(Authentication &gt; Users &gt; Add user)에서 만들고, 여기서 권한을 줍니다. 권한이 없는 계정은 로그인해도 데이터를 볼 수 없습니다.</p>
      <div class="card"><div id="list"><div class="loading">불러오는 중…</div></div></div>`;
    try {
      const users = await API.adminUsers();
      $("#list").innerHTML = `<table><thead><tr><th>이메일</th><th>현재 권한</th><th>최근 로그인</th><th>권한 변경</th></tr></thead><tbody>
        ${users.map((u, i) => `<tr><td><b>${esc(u.email)}</b></td><td>${esc(RL[u.role || ""])}</td><td class="num">${esc(fmtTs(u.last_sign_in_at))}</td>
        <td><select data-i="${i}" ${ctx.user && u.email === ctx.user.email ? "disabled" : ""}>${["", "viewer", "admin"].map((r) => `<option value="${r}" ${r === (u.role || "") ? "selected" : ""}>${RL[r]}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>
        <p class="small">본인 권한은 바꿀 수 없습니다(관리자 없는 상태 방지).</p>`;
      main.querySelectorAll("select[data-i]").forEach((s) => s.addEventListener("change", async () => {
        const u = users[Number(s.dataset.i)];
        try { await API.setRole(u.user_id, s.value || null); render(main, ctx); } catch (e) { fail(main, e); }
      }));
    } catch (e) { fail(main, e); }
  }
  UI.boot("admin-users", render, { admin: true });
})();
