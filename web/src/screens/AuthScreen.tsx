import { useState, type FormEvent } from 'react';
import { login, requestPasswordReset, resetPassword, type AuthUser } from '../api/authApi';

export default function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('reset') ?? '');
  const [success, setSuccess] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      if (resetToken) {
        await resetPassword(resetToken, password);
        setSuccess('Kata sandi berhasil diperbarui. Silakan login kembali.');
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }
      if (forgot) {
        await requestPasswordReset(email);
        setSuccess('Jika email akun terdaftar, cek Inbox dan Spam untuk tautan reset. Tautan berlaku 15 menit.');
        return;
      }
      onAuthenticated(await login(identifier.trim(), password));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Autentikasi gagal. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <strong>BeYou</strong>
          <span>PRESTIGE APPAREL</span>
        </div>
        <div className="auth-intro">
          <span className="auth-eyebrow">WEB ADMIN</span>
          <h1 id="auth-title">{resetToken ? 'Buat kata sandi baru' : forgot ? 'Lupa kata sandi' : 'Selamat datang kembali'}</h1>
          <p>{resetToken ? 'Tautan reset hanya berlaku 15 menit.' : forgot ? 'Masukkan email akun untuk menerima tautan reset.' : 'Masuk menggunakan akun Admin BeYou.'}</p>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {forgot && !resetToken
            ? <label className="auth-field"><span>Email akun</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            : !forgot && !resetToken && <label className="auth-field"><span>Username atau email</span><input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={identifier} onChange={(event) => setIdentifier(event.target.value)} maxLength={254} required /></label>}
          {(!forgot || resetToken) && <label className="auth-field"><span>{resetToken ? 'Kata sandi baru' : 'Kata sandi'}</span><input type="password" autoComplete={resetToken ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={resetToken ? 8 : undefined} maxLength={128} required /></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {success && <p className="auth-success" role="status">{success}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memproses…' : resetToken ? 'Simpan kata sandi baru' : forgot ? 'Kirim tautan reset' : 'Masuk ke workspace'}
          </button>
        </form>
        {!resetToken && <button className="text-button" type="button" onClick={() => { setForgot(!forgot); setError(''); setSuccess(''); }}>{forgot ? 'Kembali ke login' : 'Lupa kata sandi?'}</button>}
        <p className="auth-footer">Akun Admin awal: <strong>admin</strong> / <strong>Admin12345</strong></p>
      </section>
    </main>
  );
}

