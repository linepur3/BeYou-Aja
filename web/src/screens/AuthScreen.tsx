import { useState, type FormEvent } from 'react';
import { login, type AuthUser } from '../api/authApi';

export default function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setSubmitting(true);
    try { onAuthenticated(await login(identifier.trim(), password)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Login gagal.'); }
    finally { setSubmitting(false); }
  };
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand"><strong>BeYou</strong><span>PRESTIGE APPAREL</span></div>
        <div className="auth-intro"><span className="auth-eyebrow">WEB ADMIN</span><h1 id="auth-title">Selamat datang kembali</h1><p>Masuk menggunakan akun Admin BeYou.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field"><span>Username atau email</span><input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={identifier} onChange={(event) => setIdentifier(event.target.value)} maxLength={254} required /></label>
          <label className="auth-field"><span>Kata sandi</span><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} maxLength={128} required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? 'Memproses…' : 'Masuk ke workspace'}</button>
        </form>
        <p className="auth-footer">Lupa kata sandi? Hubungi Admin lain untuk mengatur kata sandi sementara. Email dan kata sandi dapat dikelola melalui menu Pengguna > Atur akun.</p>
      </section>
    </main>
  );
}
