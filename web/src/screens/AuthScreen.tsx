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

const extractResetToken = (url?: string): string => {
  if (!url) return '';
  try {
    return new URL(url, window.location.origin).searchParams.get('reset_token') ?? '';
  } catch {
    const match = url.match(/[?&]reset_token=([^&#]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }
};

export default function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const initialToken = new URLSearchParams(window.location.search).get('reset_token') ?? '';
  const [resetToken, setResetToken] = useState(initialToken);
  const [view, setView] = useState<AuthView>(initialToken ? 'reset-password' : 'login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [originalPassword, setOriginalPassword] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (view === 'reset-password') {
      if (!resetToken && !/^\d{6}$/.test(otp.trim())) {
        setError('Masukkan 6 digit kode OTP dari email Anda.');
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        setError('Kata sandi baru harus berisi 8–128 karakter.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak sama.');
        return;
      }
    }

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
        const trimmedEmail = email.trim();
        const result = await requestPasswordReset(trimmedEmail);
        const devToken = extractResetToken(result.reset_url);
        setOtp(result.dev_otp ?? '');
        setResetToken(devToken);
        setNewPassword('');
        setConfirmPassword('');
        setView('reset-password');
        setMessage(
          devToken
            ? 'Mode development: tautan reset lokal aktif. Silakan buat kata sandi baru.'
            : 'Jika email terdaftar, kode OTP 6 digit telah dikirim ke Gmail Anda. Periksa kotak masuk atau folder spam.',
        );
      } else {
        if (resetToken) {
          await resetPassword({ token: resetToken, password: newPassword });
        } else {
          await resetPassword({ email: email.trim(), otp: otp.trim(), password: newPassword });
        }
        window.history.replaceState({}, '', window.location.pathname);
        setResetToken('');
        setOtp('');
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setView('login');
        setMessage('Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Permintaan gagal. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (submitting || !email.trim()) return;
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(email.trim());
      const devToken = extractResetToken(result.reset_url);
      setOtp(result.dev_otp ?? '');
      setResetToken(devToken);
      setMessage('Kode verifikasi baru telah dikirim. Periksa kotak masuk Gmail Anda.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal mengirim ulang kode.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchView = (nextView: AuthView) => {
    setError('');
    setMessage('');
    if (nextView === 'login') {
      if (window.location.search.includes('reset_token')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      setResetToken('');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
    }
    if (nextView === 'forgot-password' && !email && identifier.includes('@')) {
      setEmail(identifier.trim());
    }
    setView(nextView);
  };

  const title = view === 'initial-setup'
    ? 'Amankan akun Admin'
    : view === 'forgot-password'
      ? 'Lupa kata sandi?'
      : view === 'reset-password'
        ? 'Verifikasi & kata sandi baru'
        : 'Selamat datang kembali';
  const description = view === 'initial-setup'
    ? 'Sebelum masuk ke workspace, buat username, email pemulihan, dan kata sandi baru.'
    : view === 'forgot-password'
      ? 'Masukkan email akun Anda. Kami akan mengirim kode OTP 6 digit dan tautan reset ke Gmail Anda.'
      : view === 'reset-password'
        ? resetToken
          ? 'Masukkan kata sandi baru untuk mengamankan akun Anda.'
          : `Masukkan kode OTP 6 digit yang dikirim ke ${email.trim() || 'email Anda'} beserta kata sandi baru.`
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
            <label className="auth-field"><span>Email akun</span><input type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
          )}
          {view === 'reset-password' && (
            <>
              {!resetToken && (
                <label className="auth-field">
                  <span>Kode OTP (6 digit)</span>
                  <input
                    className="auth-otp-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    maxLength={6}
                    required
                  />
                </label>
              )}
              <label className="auth-field"><span>Kata sandi baru</span><PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={128} required /></label>
              <label className="auth-field"><span>Konfirmasi kata sandi baru</span><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} maxLength={128} required /></label>
            </>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memproses…' : view === 'login' ? 'Masuk' : view === 'initial-setup' ? 'Simpan dan masuk' : view === 'forgot-password' ? 'Kirim kode verifikasi' : 'Simpan kata sandi baru'}
          </button>
        </form>

        {view === 'reset-password' && !resetToken && (
          <div className="auth-secondary-actions">
            <button className="auth-switch" type="button" onClick={() => void handleResendOtp()} disabled={submitting}>Kirim ulang kode</button>
            <button className="auth-switch" type="button" onClick={() => switchView('login')}>Kembali ke login</button>
          </div>
        )}
        {(view === 'forgot-password' || (view === 'reset-password' && !!resetToken)) && (
          <button className="auth-switch" type="button" onClick={() => switchView('login')}>Kembali ke login</button>
        )}
      </section>
    </main>
  );
}
