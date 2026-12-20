import { useEffect, useState, type FormEvent } from 'react';
import { getUsers, registerUser, updateUserPassword, updateUserEmail, updateUserStatus, type ManagedUser } from '../api/usersApi';
import ModalDialog from '../components/ModalDialog';

const roleLabels: Record<ManagedUser['role'], string> = {
  ADMIN: 'Admin',
  SPG: 'SPG',
  KASIR: 'Kasir',
};

export default function UsersScreen({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<ManagedUser['role'] | ''>('');
  const [emailTarget, setEmailTarget] = useState<ManagedUser | null>(null);
  const [accountEmail, setAccountEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [rowActionError, setRowActionError] = useState('');
  const [passwordTarget, setPasswordTarget] = useState<ManagedUser | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ManagedUser | null>(null);
  const [statusError, setStatusError] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const loadUsers = async (signal?: AbortSignal) => {
    if (!signal?.aborted) setLoading(true);
    try {
      setUsers(await getUsers(signal));
      setLoadError('');
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error instanceof Error ? error.message : 'Daftar pengguna gagal dimuat.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setNotice('');
    if (!role) {
      setFormError('Pilih role akun sebelum mendaftarkan pengguna.');
      return;
    }
    const cleanUsername = username.trim();
    if (!cleanUsername || Array.from(cleanUsername).length > 100 || /[\u0000-\u001F\u007F]/.test(cleanUsername)) {
      setFormError('Nama pengguna wajib diisi dan maksimal 100 karakter.');
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setFormError('Kata sandi harus berisi 8–128 karakter.');
      return;
    }
    setSaving(true);
    try {
      const user = await registerUser({
        username: cleanUsername,
        email: email.trim().toLowerCase(),
        password,
        role,
      });
      setUsers((current) => [user, ...current]);
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('');
      setNotice('Akun berhasil didaftarkan.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Akun gagal didaftarkan.');
    } finally {
      setSaving(false);
    }
  };

  const saveEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!emailTarget) return;
    setSavingEmail(true); setEmailError('');
    try { const updated = await updateUserEmail(emailTarget.id_pengguna, accountEmail.trim().toLowerCase()); setUsers((current) => current.map((user) => user.id_pengguna === updated.id_pengguna ? updated : user)); setNotice('Email pemulihan berhasil diperbarui.'); setEmailTarget(null); }
    catch (error) { setEmailError(error instanceof Error ? error.message : 'Email gagal diperbarui.'); }
    finally { setSavingEmail(false); }
  };

  const saveTemporaryPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!passwordTarget) return;
    setSavingPassword(true); setPasswordError('');
    try {
      await updateUserPassword(passwordTarget.id_pengguna, temporaryPassword);
      setNotice(`Kata sandi sementara untuk ${passwordTarget.nama_lengkap} berhasil diatur. Minta pengguna menggantinya setelah login.`);
      setPasswordTarget(null); setTemporaryPassword('');
    } catch (error) { setPasswordError(error instanceof Error ? error.message : 'Kata sandi gagal diatur.'); }
    finally { setSavingPassword(false); }
  };

  const saveStatus = async () => {
    if (!statusTarget) return;
    const nextStatus = !statusTarget.is_aktif;
    setSavingStatus(true);
    setStatusError('');
    try {
      const updated = await updateUserStatus(statusTarget.id_pengguna, nextStatus);
      setUsers((current) => current.map((user) => user.id_pengguna === updated.id_pengguna ? updated : user));
      setNotice(nextStatus ? `Akun ${updated.nama_lengkap} diaktifkan kembali.` : `Akun ${updated.nama_lengkap} dinonaktifkan. Sesi aktifnya dicabut.`);
      setStatusTarget(null);
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : 'Status akun gagal diperbarui.');
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <div className="content users-screen">
      <div className="page-heading">
        <div><div className="eyebrow">ADMINISTRASI</div><h1>Pengguna</h1><p>Daftarkan akun untuk Admin, SPG, dan Kasir.</p></div>
      </div>

      <section className="product-panel users-register-panel">
        <div className="panel-heading"><div><h2>Daftarkan akun</h2><p>Kata sandi disimpan sebagai hash pada server.</p></div></div>
        <form className="users-form" onSubmit={submit}>
          <label className="form-field"><span>Nama pengguna <b>*</b></span><input autoComplete="username" autoCapitalize="words" autoCorrect="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={100} required /></label>
          <label className="form-field"><span>Email pemulihan <b>*</b></span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
          <label className="form-field"><span>Role <b>*</b></span><select value={role} onChange={(event) => setRole(event.target.value as ManagedUser['role'] | '')} required><option value="" disabled>Pilih role akun</option><option value="ADMIN">Admin</option><option value="SPG">SPG</option><option value="KASIR">Kasir</option></select></label>
          <label className="form-field"><span>Kata sandi <b>*</b></span><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={128} required /></label>
          {formError && <p className="form-error users-form-message" role="alert">{formError}</p>}
          <div className="users-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Mendaftarkan…' : 'Daftarkan pengguna'}</button></div>
        </form>
      </section>

      <section className="product-panel users-list-panel">
        <div className="panel-heading"><div><h2>Akun terdaftar</h2><p>{users.length} akun pada sistem. Nonaktifkan akun pegawai yang sudah tidak bertugas; riwayat transaksi tetap tersimpan.</p></div><button className="outline-button" type="button" onClick={() => void loadUsers()} disabled={loading}>{loading ? 'Memuat…' : 'Muat ulang'}</button></div>
        {rowActionError && <p className="form-error users-action-error" role="alert">{rowActionError}</p>}
        {loadError ? <div className="empty-state"><strong>Daftar akun belum tersedia</strong><p>{loadError}</p><button className="text-button" type="button" onClick={() => void loadUsers()}>Coba lagi</button></div> : loading ? <div className="empty-state"><strong>Memuat akun…</strong></div> : users.length === 0 ? <div className="empty-state"><strong>Belum ada akun</strong></div> : (
          <div className="table-wrap">
            <table aria-label="Daftar pengguna"><thead><tr><th>NAMA TAMPILAN / LOGIN</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>AKSI AKUN</th></tr></thead>
              <tbody>{users.map((user) => <tr key={user.id_pengguna}>
                <td><strong>{user.nama_lengkap}</strong></td>
                <td>{user.email}</td>
                <td><span className="user-role-pill">{roleLabels[user.role]}</span></td>
                <td><span className={'user-active-pill' + (user.is_aktif ? ' is-active' : ' is-inactive')}>{user.is_aktif ? 'Aktif' : 'Nonaktif'}</span></td>
                <td><div className="users-row-actions">
                  <button className="outline-button" type="button" onClick={() => { setEmailTarget(user); setAccountEmail(user.email ?? ''); setEmailError(''); }}>Atur email</button>
                  {user.id_pengguna !== currentUserId && <button className="outline-button" type="button" onClick={() => { setPasswordTarget(user); setTemporaryPassword(""); setPasswordError(""); }} disabled={!user.is_aktif}>Atur kata sandi</button>}
                  {user.id_pengguna === currentUserId
                    ? <span className="users-self-label">Akun Anda</span>
                    : <button className={user.is_aktif ? 'users-deactivate-button' : 'outline-button'} type="button" onClick={() => { setStatusTarget(user); setStatusError(''); }}>{user.is_aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>}
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
      <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Manajemen akun</span></footer>
      {notice && <p className="users-success-toast" role="status" aria-live="polite">{notice}</p>}
      {emailTarget && <ModalDialog labelledBy="account-email-title" onClose={() => !savingEmail && setEmailTarget(null)} closeDisabled={savingEmail}><section className="product-modal users-reset-modal"><div className="modal-header"><div><div className="eyebrow">PEMULIHAN AKUN</div><h2 id="account-email-title">Email akun</h2><p>{emailTarget.nama_lengkap} menggunakan email ini sebagai kontak pemulihan akun.</p></div><button className="icon-button modal-close" type="button" onClick={() => setEmailTarget(null)} disabled={savingEmail}>×</button></div><form onSubmit={saveEmail}><label className="form-field"><span>Email</span><input type="email" autoComplete="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} required maxLength={254} /></label>{emailError && <p className="form-error" role="alert">{emailError}</p>}<div className="modal-footer"><button className="outline-button" type="button" onClick={() => setEmailTarget(null)} disabled={savingEmail}>Batal</button><button className="primary-button" disabled={savingEmail}>{savingEmail ? 'Menyimpan…' : 'Simpan email'}</button></div></form></section></ModalDialog>}
      {passwordTarget && <ModalDialog labelledBy="account-password-title" onClose={() => !savingPassword && setPasswordTarget(null)} closeDisabled={savingPassword}><section className="product-modal users-reset-modal"><div className="modal-header"><div><div className="eyebrow">PEMULIHAN AKUN</div><h2 id="account-password-title">Atur kata sandi sementara</h2><p>Masukkan kata sandi baru untuk {passwordTarget.nama_lengkap}. Sesi lama akun akan dicabut.</p></div><button className="icon-button modal-close" type="button" onClick={() => setPasswordTarget(null)} disabled={savingPassword}>×</button></div><form onSubmit={saveTemporaryPassword}><label className="form-field"><span>Kata sandi sementara</span><input type="password" autoComplete="new-password" value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} minLength={8} maxLength={128} required /></label>{passwordError && <p className="form-error" role="alert">{passwordError}</p>}<div className="modal-footer"><button className="outline-button" type="button" onClick={() => setPasswordTarget(null)} disabled={savingPassword}>Batal</button><button className="primary-button" disabled={savingPassword}>{savingPassword ? 'Menyimpan…' : 'Simpan kata sandi'}</button></div></form></section></ModalDialog>}
      {statusTarget && <ModalDialog labelledBy="account-status-title" onClose={() => !savingStatus && setStatusTarget(null)} closeDisabled={savingStatus} alert><section className="product-modal confirm-dialog users-status-dialog"><div className="modal-header"><div><div className="eyebrow">AKSES PENGGUNA</div><h2 id="account-status-title">{statusTarget.is_aktif ? 'Nonaktifkan akun?' : 'Aktifkan kembali akun?'}</h2><p>{statusTarget.is_aktif
        ? <>{statusTarget.nama_lengkap} tidak dapat login lagi dan sesi aktif akan dicabut. Akun serta riwayat transaksi tetap tersimpan.</>
        : <>Izinkan {statusTarget.nama_lengkap} login kembali ke aplikasi BeYou.</>}</p></div><button className="icon-button modal-close" type="button" onClick={() => setStatusTarget(null)} disabled={savingStatus}>×</button></div>{statusError && <p className="form-error" role="alert">{statusError}</p>}<div className="modal-footer"><button className="outline-button" type="button" onClick={() => setStatusTarget(null)} disabled={savingStatus}>Batal</button><button className={statusTarget.is_aktif ? 'danger-button' : 'primary-button'} type="button" onClick={() => void saveStatus()} disabled={savingStatus}>{savingStatus ? 'Menyimpan…' : statusTarget.is_aktif ? 'Nonaktifkan akun' : 'Aktifkan akun'}</button></div></section></ModalDialog>}
    </div>
  );
}
