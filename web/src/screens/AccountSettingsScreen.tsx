import { useState, type FormEvent } from 'react';
import { changeOwnPassword, updateOwnEmail, type AuthUser } from '../api/authApi';

export default function AccountSettingsScreen({ user, onUserUpdated }: { user: AuthUser; onUserUpdated: (user: AuthUser) => void }) {
  const [email, setEmail] = useState(user.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const saveEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSavingEmail(true); setEmailError(''); setEmailMessage('');
    try {
      const updated = await updateOwnEmail(email.trim().toLowerCase());
      onUserUpdated(updated); setEmail(updated.email ?? ''); setEmailMessage('Email pemulihan berhasil disimpan.');
    } catch (error) { setEmailError(error instanceof Error ? error.message : 'Email gagal disimpan.'); }
    finally { setSavingEmail(false); }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSavingPassword(true); setPasswordError(''); setPasswordMessage('');
    if (newPassword !== confirmPassword) { setPasswordError('Konfirmasi kata sandi baru tidak sama.'); setSavingPassword(false); return; }
    try {
      const updated = await changeOwnPassword(currentPassword, newPassword);
      onUserUpdated(updated); setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setPasswordMessage('Kata sandi berhasil diganti. Sesi Anda tetap aktif.');
    } catch (error) { setPasswordError(error instanceof Error ? error.message : 'Kata sandi gagal diganti.'); }
    finally { setSavingPassword(false); }
  };

  return (
    <div className="content account-settings-screen">
      <div className="page-heading"><div><div className="eyebrow">PENGATURAN</div><h1>Pengaturan Akun</h1><p>Kelola email pemulihan dan keamanan kata sandi akun Anda.</p></div></div>
      <section className="product-panel account-settings-panel">
        <div className="panel-heading"><div><h2>Informasi akun</h2><p>{user.nama_lengkap} · {user.username} · {user.role}</p></div></div>
        <form className="users-form" onSubmit={saveEmail}>
          <label className="form-field"><span>Email pemulihan</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required placeholder="nama@email.com" /></label>
          <p className="account-helper">Email disimpan sebagai kontak pemulihan. Aplikasi ini tidak mengirim tautan reset otomatis.</p>
          {emailError && <p className="form-error" role="alert">{emailError}</p>}
          {emailMessage && <p className="account-success" role="status">{emailMessage}</p>}
          <div className="users-form-actions"><button className="primary-button" type="submit" disabled={savingEmail}>{savingEmail ? 'Menyimpan…' : 'Simpan email'}</button></div>
        </form>
      </section>
      <section className="product-panel account-settings-panel">
        <div className="panel-heading"><div><h2>Ubah kata sandi</h2><p>Masukkan kata sandi saat ini untuk mengonfirmasi perubahan.</p></div></div>
        <form className="users-form" onSubmit={savePassword}>
          <label className="form-field"><span>Kata sandi saat ini</span><input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required maxLength={128} /></label>
          <label className="form-field"><span>Kata sandi baru</span><input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} maxLength={128} /></label>
          <label className="form-field"><span>Konfirmasi kata sandi baru</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} maxLength={128} /></label>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
          {passwordMessage && <p className="account-success" role="status">{passwordMessage}</p>}
          <div className="users-form-actions"><button className="primary-button" type="submit" disabled={savingPassword}>{savingPassword ? 'Memperbarui…' : 'Ubah kata sandi'}</button></div>
        </form>
      </section>
      <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Keamanan akun</span></footer>
    </div>
  );
}
