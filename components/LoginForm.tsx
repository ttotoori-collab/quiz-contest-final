import { signInWithGithub, signInWithPassword } from "@/app/actions";

export default function LoginForm() {
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>로그인</h2>
      <form action={signInWithGithub}>
        <button type="submit" className="btn" data-testid="login-github">깃허브로 로그인</button>
      </form>
      <p className="muted">채점용 계정은 이메일과 비밀번호로 로그인합니다.</p>
      <form action={signInWithPassword}>
        <label className="field">
          <span>이메일</span>
          <input type="email" name="email" required autoComplete="username" data-testid="login-email" />
        </label>
        <label className="field">
          <span>비밀번호</span>
          <input type="password" name="password" required autoComplete="current-password" data-testid="login-password" />
        </label>
        <button type="submit" className="btn ghost" data-testid="login-submit">이메일로 로그인</button>
      </form>
    </div>
  );
}
