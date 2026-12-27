import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  changeOwnPassword,
  updateOwnEmail,
  type AuthUser,
} from '../api/authApi';
import { getUsers, registerUser, updateUserPassword, updateUserEmail, updateUserStatus, updateUserRoles, type ManagedUser } from '../api/usersApi';
import ModalDialog from '../components/ModalDialog';
import PasswordInput from '../components/PasswordInput';
import StatusFilter from '../components/StatusFilter';

const roleLabels: Record<ManagedUser['role'], string> = {
  ADMIN: 'Admin',
  SPG: 'SPG',
  KASIR: 'Kasir',
};

export default function UsersScreen({ currentUserId, onUserUpdated }: {
  currentUserId: string;
  onUserUpdated: (user: AuthUser) => void;
}) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roles, setRoles] = useState<ManagedUser['role'][]>([]);
  const [accountTarget, setAccountTarget] = useState<ManagedUser | null>(null);
  const [accountEmail, setAccountEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountError, setAccountError] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [roleTarget, setRoleTarget] = useState<ManagedUser | null>(null);
  const [roleSelection, setRoleSelection] = useState<ManagedUser['role'][]>([]);
  const [roleError, setRoleError] = useState('');
  const [savingRoles, setSavingRoles] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ManagedUser | null>(null);
  const [statusError, setStatusError] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const editingOwnAccount = accountTarget?.id_pengguna === currentUserId;
  const accountHasChanges = Boolean(accountTarget && (
    accountEmail.trim().toLowerCase() !== (accountTarget.email ?? '').trim().toLowerCase() ||
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0
  ));
  const activeUsers = users.filter((user) => user.is_aktif);
  const inactiveUsers = users.length - activeUsers.length;
  const visibleUsers = useMemo(() => {
    const query = userQuery.trim().toLocaleLowerCase('id-ID');
    return users.filter((user) => {
      const matchesQuery = !query || `${user.nama_lengkap} ${user.username} ${user.email ?? ''}`.toLocaleLowerCase('id-ID').includes(query);
      const matchesStatus = userStatusFilter === 'all' ||
        (userStatusFilter === 'active' ? user.is_aktif : !user.is_aktif);
      return matchesQuery && matchesStatus;
    });
  }, [users, userQuery, userStatusFilter]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 4500);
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
    if (roles.length === 0) {
      setFormError('Pilih minimal satu role akun sebelum mendaftarkan pengguna.');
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
        roles,
      });
      setUsers((current) => [user, ...current]);
      setUsername('');
      setEmail('');
      setPassword('');
      setRoles([]);
      setNotice('Akun berhasil didaftarkan.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Akun gagal didaftarkan.');
    } finally {
      setSaving(false);
    }
  };

  const openAccountEditor = (user: ManagedUser) => {
    setAccountTarget(user);
    setAccountEmail(user.email ?? '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setAccountError('');
  };

  const closeAccountEditor = () => {
    if (savingAccount) return;
    setAccountTarget(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setAccountError('');
  };

  const saveAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accountTarget) return;

    const normalizedEmail = accountEmail.trim().toLowerCase();
    const previousEmail = (accountTarget.email ?? '').trim().toLowerCase();
    const emailChanged = normalizedEmail !== previousEmail;
    const passwordRequested = currentPassword.length > 0 || newPassword.length > 0 || confirmPassword.length > 0;

    setAccountError('');
    if (!emailChanged && !passwordRequested) {
      return;
    }
    if (passwordRequested) {
      if (newPassword.length < 8 || newPassword.length > 128) {
        setAccountError('Kata sandi baru harus berisi 8–128 karakter.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setAccountError('Konfirmasi kata sandi baru tidak sama.');
        return;
      }
      if (editingOwnAccount && !currentPassword) {
        setAccountError('Masukkan kata sandi saat ini untuk mengubah kata sandi Anda.');
        return;
      }
    }

    setSavingAccount(true);
    let emailUpdated = false;
    try {
      if (emailChanged) {
        if (editingOwnAccount) {
          const updated = await updateOwnEmail(normalizedEmail);
          onUserUpdated(updated);
        } else {
          await updateUserEmail(accountTarget.id_pengguna, normalizedEmail);
        }
        setUsers((current) => current.map((user) => (
          user.id_pengguna === accountTarget.id_pengguna
            ? { ...user, email: normalizedEmail }
            : user
        )));
        emailUpdated = true;
      }

      if (passwordRequested) {
        if (editingOwnAccount) {
          const updated = await changeOwnPassword(currentPassword, newPassword);
          onUserUpdated(updated);
        } else {
          await updateUserPassword(accountTarget.id_pengguna, newPassword);
        }
      }

      const changedItems = [
        ...(emailChanged ? ['email'] : []),
        ...(passwordRequested ? ['kata sandi'] : []),
      ];
      setNotice(`Perubahan ${changedItems.join(' dan ')} untuk ${accountTarget.nama_lengkap} berhasil disimpan.`);
      closeAccountEditorAfterSave();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Pengaturan akun gagal disimpan.';
      setAccountError(emailUpdated
        ? `Email berhasil diperbarui, tetapi kata sandi gagal diubah: ${message}`
        : message);
    } finally {
      setSavingAccount(false);
    }
  };

  function closeAccountEditorAfterSave() {
    setAccountTarget(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setAccountError('');
  }

  const saveRoles = async () => {
    if (!roleTarget || roleSelection.length === 0) {
      setRoleError('Pilih minimal satu role.');
      return;
    }
    setSavingRoles(true);
    setRoleError('');
    try {
      const updated = await updateUserRoles(roleTarget.id_pengguna, roleSelection);
      setUsers((current) => current.map((user) => user.id_pengguna === updated.id_pengguna ? updated : user));
      setNotice(`Role akun ${updated.nama_lengkap} berhasil diperbarui. Sesi lama dicabut.`);
      setRoleTarget(null);
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : 'Role akun gagal diperbarui.');
    } finally {
      setSavingRoles(false);
    }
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
        <div>
          <div className="eyebrow">ADMINISTRASI</div>
          <h1>Pengguna</h1>
          <p className="page-description">Kelola akun, status akses, dan email pemulihan pengguna.</p>
        </div>
      </div>

      <section className="users-summary-grid" aria-label="Ringkasan pengguna">
        <article className="sales-summary-card"><span>Total pengguna</span><strong>{users.length.toLocaleString('id-ID')}</strong></article>
        <article className="sales-summary-card"><span>Akun aktif</span><strong>{activeUsers.length.toLocaleString('id-ID')}</strong></article>
        <article className="sales-summary-card"><span>Akun nonaktif</span><strong>{inactiveUsers.toLocaleString('id-ID')}</strong></article>
      </section>

      <section className="product-panel users-register-panel">
        <div className="panel-heading">
          <div>
            <h2>Daftarkan pengguna</h2>
            <p>Buat akun Admin, SPG, atau Kasir.</p>
          </div>
        </div>
        <form className="users-form" onSubmit={submit}>
          <label className="form-field"><span>Nama pengguna <b>*</b></span><input autoComplete="username" autoCapitalize="words" autoCorrect="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} maxLength={100} required /></label>
          <label className="form-field"><span>Email pemulihan <b>*</b></span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
          <fieldset className="form-field users-role-field"><legend>Role akun <b>*</b></legend><div className="users-role-options">{(['ADMIN', 'SPG', 'KASIR'] as const).map((item) => <label key={item}><input type="checkbox" checked={roles.includes(item)} onChange={(event) => setRoles((current) => event.target.checked ? [...current, item] : current.filter((value) => value !== item))} />{roleLabels[item]}</label>)}</div></fieldset>
          <label className="form-field"><span>Kata sandi <b>*</b></span><PasswordInput autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={128} required /></label>
          {formError && <p className="form-error users-form-message" role="alert">{formError}</p>}
          <div className="users-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Mendaftarkan…' : 'Daftarkan pengguna'}</button></div>
        </form>
      </section>

      <section className="product-panel users-list-panel">
        <div className="panel-heading">
          <div><h2>Akun terdaftar</h2><p>{users.length} akun. Kelola email, kata sandi, dan akses akun dari sini.</p></div>
        </div>
        <div className="sales-toolbar users-list-toolbar">
          <label className="sales-search"><input aria-label="Cari pengguna" placeholder="Cari nama, username, atau email" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} /></label>
          <StatusFilter value={userStatusFilter} options={[
            { value: 'all', label: 'Semua status' },
            { value: 'active', label: 'Aktif' },
            { value: 'inactive', label: 'Nonaktif' },
          ]} onChange={setUserStatusFilter} />
          <button className="outline-button" type="button" onClick={() => void loadUsers()} disabled={loading}>{loading ? 'Memuat…' : 'Muat ulang'}</button>
        </div>
        {loadError ? <div className="empty-state"><strong>Daftar akun belum tersedia</strong><p>{loadError}</p><button className="text-button" type="button" onClick={() => void loadUsers()}>Coba lagi</button></div> : loading ? <div className="empty-state"><strong>Memuat akun…</strong></div> : users.length === 0 ? <div className="empty-state"><strong>Belum ada akun</strong></div> : visibleUsers.length === 0 ? <div className="empty-state"><strong>Akun tidak ditemukan</strong><p>Ubah kata kunci atau filter status akun.</p></div> : (
          <div className="table-wrap">
            <table aria-label="Daftar pengguna"><thead><tr><th>NAMA TAMPILAN / LOGIN</th><th>EMAIL</th><th>ROLE</th><th>STATUS AKUN</th><th>AKSI AKUN</th></tr></thead>
              <tbody>{visibleUsers.map((user) => <tr key={user.id_pengguna}>
                <td><strong>{user.nama_lengkap}</strong></td>
                <td>{user.email || '—'}</td>
                <td><div className="user-role-list">{(user.roles ?? [user.role]).map((item) => <span className="user-role-pill" key={item}>{roleLabels[item]}</span>)}</div></td>
                <td><span className={'user-active-pill' + (user.is_aktif ? ' is-active' : ' is-inactive')}>{user.is_aktif ? 'Aktif' : 'Nonaktif'}</span></td>
                <td><div className="users-row-actions">
                  <button className="outline-button" type="button" onClick={() => openAccountEditor(user)}>Atur akun</button>
                  <button className="outline-button" type="button" onClick={() => { setRoleTarget(user); setRoleSelection(user.roles ?? [user.role]); setRoleError(''); }}>Atur role</button>
                  {user.id_pengguna !== currentUserId && <button className={user.is_aktif ? 'users-deactivate-button' : 'outline-button'} type="button" onClick={() => { setStatusTarget(user); setStatusError(''); }}>{user.is_aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>}
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
      <footer className="page-footer"><span>BeYou Prestige Apparel</span><span>Menampilkan {visibleUsers.length} dari {users.length} akun</span></footer>
      {notice && <div className="toast" role="status" aria-live="polite"><span className="toast-check" aria-hidden="true">✓</span>{notice}</div>}

      {accountTarget && <ModalDialog labelledBy="account-settings-title" onClose={closeAccountEditor} closeDisabled={savingAccount}>
        <section className="product-modal users-account-modal">
          <div className="modal-header">
            <div>
              <div className="eyebrow">PENGELOLAAN AKUN</div>
              <h2 id="account-settings-title">Atur akun</h2>
              <p>{accountTarget.nama_lengkap}{editingOwnAccount ? ' · akun yang sedang Anda gunakan' : ' · ubah email pemulihan atau atur kata sandi baru.'}</p>
            </div>
            <button className="icon-button modal-close" type="button" onClick={closeAccountEditor} disabled={savingAccount}>×</button>
          </div>
          <form onSubmit={saveAccount}>
            <label className="form-field"><span>Email pemulihan <b>*</b></span><input type="email" autoComplete="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} required maxLength={254} /></label>
            <p className="account-helper">Email ini digunakan untuk mengirim tautan verifikasi saat pemilik akun meminta reset kata sandi.</p>
            {editingOwnAccount && <label className="form-field"><span>Kata sandi saat ini</span><PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} maxLength={128} placeholder="Isi jika ingin mengganti kata sandi" /></label>}
            <label className="form-field"><span>{editingOwnAccount ? 'Kata sandi baru' : 'Kata sandi baru (opsional)'}</span><PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={128} /></label>
            <label className="form-field"><span>Konfirmasi kata sandi baru</span><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} maxLength={128} /></label>
            <p className="account-helper">{editingOwnAccount ? 'Untuk mengganti kata sandi sendiri, isi kata sandi saat ini, kata sandi baru, dan konfirmasinya.' : 'Kosongkan kedua kolom kata sandi jika hanya ingin mengubah email. Mengubah kata sandi akan mencabut sesi lama pengguna.'}</p>
            {accountError && <p className="form-error" role="alert" aria-live="assertive">{accountError}</p>}
            <div className="modal-footer">
              <button className="outline-button" type="button" onClick={closeAccountEditor} disabled={savingAccount}>Batal</button>
              <button className="primary-button" type="submit" disabled={savingAccount || !accountHasChanges}>{savingAccount ? 'Menyimpan…' : 'Simpan perubahan'}</button>
            </div>
          </form>
        </section>
      </ModalDialog>}

      {roleTarget && <ModalDialog labelledBy="account-roles-title" onClose={() => !savingRoles && setRoleTarget(null)} closeDisabled={savingRoles}>
        <section className="product-modal users-account-modal">
          <div className="modal-header"><div><div className="eyebrow">HAK AKSES</div><h2 id="account-roles-title">Atur role akun</h2><p>{roleTarget.nama_lengkap}</p></div><button className="icon-button modal-close" type="button" onClick={() => setRoleTarget(null)} disabled={savingRoles}>×</button></div>
          <div className="users-role-editor">{(['ADMIN', 'SPG', 'KASIR'] as const).map((item) => <label key={item}><input type="checkbox" checked={roleSelection.includes(item)} onChange={(event) => setRoleSelection((current) => event.target.checked ? [...current, item] : current.filter((value) => value !== item))} />{roleLabels[item]}</label>)}</div>
          <p className="account-helper">Satu akun dapat memiliki lebih dari satu role. Perubahan akan mencabut sesi lama pada aplikasi terkait.</p>
          {roleError && <p className="form-error" role="alert">{roleError}</p>}
          <div className="modal-footer"><button className="outline-button" type="button" onClick={() => setRoleTarget(null)} disabled={savingRoles}>Batal</button><button className="primary-button" type="button" onClick={() => void saveRoles()} disabled={savingRoles}>{savingRoles ? 'Menyimpan…' : 'Simpan role'}</button></div>
        </section>
      </ModalDialog>}

      {statusTarget && <ModalDialog labelledBy="account-status-title" onClose={() => !savingStatus && setStatusTarget(null)} closeDisabled={savingStatus} alert>
        <section className="product-modal confirm-dialog users-status-dialog">
          <div className="modal-header"><div><div className="eyebrow">AKSES PENGGUNA</div><h2 id="account-status-title">{statusTarget.is_aktif ? 'Nonaktifkan akun?' : 'Aktifkan kembali akun?'}</h2><p>{statusTarget.is_aktif
            ? <>{statusTarget.nama_lengkap} tidak dapat login lagi dan sesi aktif akan dicabut. Akun serta riwayat transaksi tetap tersimpan.</>
            : <>Izinkan {statusTarget.nama_lengkap} login kembali ke aplikasi BeYou.</>}</p></div><button className="icon-button modal-close" type="button" onClick={() => setStatusTarget(null)} disabled={savingStatus}>×</button></div>
          {statusError && <p className="form-error" role="alert">{statusError}</p>}
          <div className="modal-footer"><button className="outline-button" type="button" onClick={() => setStatusTarget(null)} disabled={savingStatus}>Batal</button><button className={statusTarget.is_aktif ? 'danger-button' : 'primary-button'} type="button" onClick={() => void saveStatus()} disabled={savingStatus}>{savingStatus ? 'Menyimpan…' : statusTarget.is_aktif ? 'Nonaktifkan akun' : 'Aktifkan akun'}</button></div>
        </section>
      </ModalDialog>}
    </div>
  );
}