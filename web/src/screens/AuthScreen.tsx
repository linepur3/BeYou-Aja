import { useState, type FormEvent } from 'react';
import { bootstrapAdmin, login, requestPasswordReset, resetPassword, type AuthUser } from '../api/authApi';

export default function AuthScreen({
  canBootstrap,
  setupRequired,
  onAuthenticated,
}: {
  canBootstrap: boolean;
  setupRequired: boolean;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const registering = canBootstrap;
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('reset') ?? '');
  const [success, setSuccess] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    const cleanUsername = username.trim();
    if (registering && (!cleanUsername || Array.from(cleanUsername).length > 100 || /[\u0000-\u001F\u007F]/.test(cleanUsername))) {
      setError('Nama pengguna wajib diisi dan maksimal 100 karakter.');
      return;
    }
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
      const user = registering
        ? await bootstrapAdmin({
          username: cleanUsername,
          email,
          password,
          setup_token: setupToken,
        })
        : await login(cleanUsername, password);
      onAuthenticated(user);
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
          <h1 id="auth-title">{resetToken ? 'Buat kata sandi baru' : forgot ? 'Lupa kata sandi' : registering ? 'Siapkan akun Admin' : 'Selamat datang kembali'}</h1>
          <p>{resetToken ? 'Tautan reset hanya berlaku 15 menit.' : forgot ? 'Masukkan email yang terdaftar. Kami kirim tautan untuk membuat kata sandi baru.' : registering
            ? 'Buat akun Admin pertama untuk mulai mengelola toko.'
            : 'Masuk untuk melanjutkan ke workspace BeYou.'}</p>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {forgot && !resetToken ? <label className="auth-field"><span>Email akun</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label> : !forgot && !resetToken && <>
            {registering && <label className="auth-field"><span>Nama pengguna</span><input autoComplete="username" autoCapitalize="words" autoCorrect="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={100} required /><small>Boleh memakai nama lengkap dan spasi. Nama ini dipakai untuk login.</small></label>}
            {registering && <label className="auth-field"><span>Email pemulihan <b>*</b></span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />{registering && <small>Dipakai untuk login dan menerima tautan reset kata sandi.</small>}</label>}
            {!registering && <label className="auth-field"><span>Username atau email</span><input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={254} required /></label>}
          </>}
          {(!forgot || resetToken) && <label className="auth-field"><span>{resetToken ? 'Kata sandi baru' : 'Kata sandi'}</span><input type="password" autoComplete={registering || resetToken ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={registering || resetToken ? 8 : undefined} maxLength={128} required /></label>}
          {registering && <label className="auth-field"><span>Token setup Admin</span><input type="password" autoComplete="off" value={setupToken} onChange={(event) => setSetupToken(event.target.value)} required /><small>Hanya dipakai saat membuat Admin pertama. Setelah setup awal, token tidak diminta saat login.</small></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {success && <p className="auth-success" role="status">{success}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memproses…' : resetToken ? 'Simpan kata sandi baru' : forgot ? 'Kirim tautan reset' : registering ? 'Daftarkan Admin pertama' : 'Masuk ke workspace'}
          </button>
        </form>
        {!registering && !resetToken && <button className="text-button" type="button" onClick={() => { setForgot(!forgot); setError(''); setSuccess(''); }}>{forgot ? 'Kembali ke login' : 'Lupa kata sandi?'}</button>}

        {setupRequired && !canBootstrap && <p className="auth-setup-note" role="status">
          Setup awal belum dikonfigurasi. Isi <code>ADMIN_BOOTSTRAP_TOKEN</code> pada <code>server/.env</code>, lalu mulai ulang API.
        </p>}
        <p className="auth-footer">Akses hanya untuk akun yang terdaftar pada sistem.</p>
      </section>
    </main>
  );
}
