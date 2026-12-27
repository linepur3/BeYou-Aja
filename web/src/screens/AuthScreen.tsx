import { useState, type FormEvent } from 'react';
import {
  completeInitialSetup,
  login,
  requestPasswordReset,
  resetPassword,
  type AuthUser,
} from '../api/authApi';
import PasswordInput from '../components/PasswordInput';

type AuthView = 'login' | 'initial-setup' | 'forgot-password' | 'reset-password';

export default function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const resetToken = new URLSearchParams(window.location.search).get('reset_token') ?? '';
  const [view, setView] = useState<AuthView>(resetToken ? 'reset-password' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [originalPassword, setOriginalPassword] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [developmentResetUrl, setDevelopmentResetUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      if (view === 'login') {
        const result = await login(identifier.trim(), password);
        if (result.requires_initial_setup) {
          setOriginalPassword(password);
          setView('initial-setup');
          return;
        }
        onAuthenticated(result.user);
      } else if (view === 'initial-setup') {
        const user = await completeInitialSetup(originalPassword, username.trim(), email.trim(), newPassword);
        onAuthenticated(user);
      } else if (view === 'forgot-password') {
        const result = await requestPasswordReset(email.trim());
        setDevelopmentResetUrl(result.reset_url ?? '');
        setMessage(result.reset_url ? 'Mode development aktif. Tautan reset lokal siap digunakan.' : 'Jika email terdaftar, tautan verifikasi untuk mengatur ulang kata sandi akan segera dikirim.');
      } else {
        await resetPassword(resetToken, newPassword);
        window.history.replaceState({}, '', window.location.pathname);
        setMessage('Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru.');
        setPassword('');
        setNewPassword('');
        setView('login');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Permintaan gagal. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchView = (nextView: AuthView) => {
    setError('');
    setMessage('');
    setDevelopmentResetUrl('');
    setView(nextView);
  };

  const title = view === 'initial-setup'
    ? 'Amankan akun Admin'
    : view === 'forgot-password'
      ? 'Lupa kata sandi?'
      : view === 'reset-password'
        ? 'Buat kata sandi baru'
        : 'Selamat datang kembali';
  const description = view === 'initial-setup'
    ? 'Sebelum masuk ke workspace, buat username, email pemulihan, dan kata sandi baru.'
    : view === 'forgot-password'
      ? 'Masukkan email akun Anda. Kami akan mengirim tautan verifikasi melalui email.'
      : view === 'reset-password'
        ? 'Masukkan kata sandi baru untuk akun Anda.'
        : 'Masuk menggunakan akun Admin BeYou.';

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand"><strong>BeYou</strong><span>PRESTIGE APPAREL</span></div>
        <div className="auth-intro">
          <span className="auth-eyebrow">WEB ADMIN</span>
          <h1 id="auth-title">{title}</h1>
          <p>{description}</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {view === 'login' && (
            <>
              <label className="auth-field"><span>Username atau email</span><input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={identifier} onChange={(event) => setIdentifier(event.target.value)} maxLength={254} required /></label>
              <label className="auth-field"><span>Kata sandi</span><PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} maxLength={128} required /></label>
              <div className="auth-login-links"><button className="auth-switch" type="button" onClick={() => switchView('forgot-password')}>Lupa kata sandi?</button></div>
              <div className="auth-login-links"><button className="auth-switch" type="button" onClick={() => switchView('forgot-password')}>Lupa kata sandi?</button></div>
            </>
          )}
          {view === 'initial-setup' && (
            <>
              <label className="auth-field"><span>Username baru</span><input autoComplete="username" autoCapitalize="none" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={100} required /></label>
              <label className="auth-field"><span>Email pemulihan</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
              <label className="auth-field"><span>Kata sandi baru</span><PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={128} required /><small>Gunakan minimal 8 karakter. Data ini hanya diminta saat setup pertama.</small></label>
            </>
          )}
          {view === 'forgot-password' && (
            <label className="auth-field"><span>Email akun</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
          )}
          {view === 'reset-password' && (
            <label className="auth-field"><span>Kata sandi baru</span><PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={128} required /></label>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          {developmentResetUrl && <div className="auth-dev-reset"><a href={developmentResetUrl}>Buka tautan reset lokal</a><button type="button" onClick={() => void navigator.clipboard.writeText(developmentResetUrl)}>Salin tautan</button></div>}
          {developmentResetUrl && <div className="auth-dev-reset"><a href={developmentResetUrl}>Buka tautan reset lokal</a><button type="button" onClick={() => void navigator.clipboard.writeText(developmentResetUrl)}>Salin tautan</button></div>}
          <button className="auth-submit" type="submit" disabled={submitting || (view === 'reset-password' && !resetToken)}>
            {submitting ? 'Memproses…' : view === 'login' ? 'Masuk ke workspace' : view === 'initial-setup' ? 'Simpan dan masuk' : view === 'forgot-password' ? 'Kirim tautan verifikasi' : 'Simpan kata sandi baru'}
          </button>
        </form>

        {view === 'forgot-password' && <button className="auth-switch" type="button" onClick={() => switchView('login')}>Kembali ke login</button>}
        {view === 'reset-password' && !resetToken && <p className="auth-error" role="alert">Tautan reset tidak valid. Minta tautan baru dari halaman login.</p>}
      </section>
    </main>
  );
}
