import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import {
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPreferences,
  type AppNotification,
  type NotificationCategory,
  type NotificationPreference,
} from '../api/notificationApi';

const categoryLabels: Record<NotificationCategory, string> = {
  auth: 'Keamanan & autentikasi',
  users: 'Pengguna & hak akses',
  orders: 'Pesanan antarplatform',
  sales: 'Transaksi penjualan',
  products: 'Produk',
  stock: 'Persediaan & stok',
  customers: 'Pelanggan',
  system: 'Sistem & koneksi',
};

const formatDate = (value: string) => {
  const date = new Date(value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'));
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
};

export default function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [preferences, setPreferences] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [browserEnabled, setBrowserEnabled] = useState(false);
  const knownIds = useRef<Set<string> | null>(null);

  const refresh = useCallback(async (notifyBrowser = false) => {
    try {
      const response = await getNotifications();
      const incoming = response.data ?? [];
      if (notifyBrowser && browserEnabled && 'Notification' in window && Notification.permission === 'granted') {
        const known = knownIds.current;
        if (known) {
          incoming.filter((item) => !known.has(item.id_notifikasi) && !item.is_read).slice(0, 3).forEach((item) => {
            new Notification(item.title, { body: item.message, tag: item.id_notifikasi });
          });
        }
      }
      knownIds.current = new Set(incoming.map((item) => item.id_notifikasi));
      setItems(incoming);
      setUnread(response.unread_count ?? 0);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Notifikasi gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [browserEnabled]);

  useEffect(() => {
    setBrowserEnabled(window.localStorage.getItem('beyou-browser-notifications') === 'true');
    void refresh(false);
    const timer = window.setInterval(() => void refresh(true), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    getNotificationPreferences()
      .then((result) => setPreferences(result.data))
      .catch(() => setError('Preferensi notifikasi gagal dimuat.'));
  }, [open]);

  const markRead = async (item: AppNotification) => {
    if (item.is_read) return;
    try {
      await markNotificationRead(item.id_notifikasi);
      setItems((current) => current.map((entry) => entry.id_notifikasi === item.id_notifikasi ? { ...entry, is_read: 1 } : entry));
      setUnread((count) => Math.max(0, count - 1));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Notifikasi gagal diperbarui.'); }
  };

  const markAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, is_read: 1 })));
      setUnread(0);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Notifikasi gagal diperbarui.'); }
  };

  const remove = async (id: string) => {
    const target = items.find((item) => item.id_notifikasi === id);
    try {
      await deleteNotification(id);
      setItems((current) => current.filter((item) => item.id_notifikasi !== id));
      if (target && !target.is_read) setUnread((count) => Math.max(0, count - 1));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Notifikasi gagal dihapus.'); }
  };

  const togglePreference = async (category: NotificationCategory, enabled: boolean) => {
    const previous = preferences;
    const next = previous.map((item) => item.category === category ? { ...item, enabled } : item);
    setPreferences(next);
    setSavingPreferences(true);
    try {
      const result = await saveNotificationPreferences({ [category]: enabled });
      setPreferences(result.data);
    } catch (cause) {
      setPreferences(previous);
      setError(cause instanceof Error ? cause.message : 'Preferensi gagal disimpan.');
    } finally { setSavingPreferences(false); }
  };

  const enableBrowser = async () => {
    if (!('Notification' in window)) {
      setError('Browser ini tidak mendukung notifikasi desktop.');
      return;
    }
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== 'granted') {
      setBrowserEnabled(false);
      window.localStorage.removeItem('beyou-browser-notifications');
      setError('Izin notifikasi browser belum diberikan.');
      return;
    }
    setBrowserEnabled(true);
    window.localStorage.setItem('beyou-browser-notifications', 'true');
    new Notification('Notifikasi BeYou aktif', { body: 'Notifikasi baru akan muncul di browser ini.' });
  };

  return (
    <div className="notification-center">
      <button className="icon-button notification-button" type="button" aria-label={`Notifikasi, ${unread} belum dibaca`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Icon name="bell" size={19} />
        {unread > 0 && <span />}
      </button>
      {open && <section className="notification-popover" aria-label="Pusat notifikasi">
        <header className="notification-popover-header">
          <div><strong>Notifikasi</strong><small>{unread} belum dibaca</small></div>
          <button type="button" className="notification-close" aria-label="Tutup notifikasi" onClick={() => setOpen(false)}><Icon name="close" size={16} /></button>
        </header>
        <div className="notification-toolbar">
          <button type="button" onClick={() => void markAllRead()} disabled={unread === 0}>Tandai semua dibaca</button>
          <button type="button" onClick={() => setSettingsOpen((value) => !value)}>{settingsOpen ? 'Tutup pengaturan' : 'Pengaturan'}</button>
        </div>
        {settingsOpen && <div className="notification-settings">
          <strong>Preferensi notifikasi</strong>
          <p>Atur kategori aktivitas yang ingin ditampilkan di Web Admin.</p>
          {preferences.map((item) => <label key={item.category}>
            <input type="checkbox" checked={item.enabled} disabled={savingPreferences} onChange={(event) => void togglePreference(item.category, event.target.checked)} />
            <span>{categoryLabels[item.category]}</span>
          </label>)}
          <div className="notification-browser-setting">
            <div><strong>Notifikasi browser</strong><small>Munculkan pemberitahuan di luar tab BeYou.</small></div>
            <button type="button" onClick={() => void enableBrowser()}>{browserEnabled ? 'Aktif' : 'Aktifkan'}</button>
          </div>
        </div>}
        {error && <p className="notification-error" role="alert">{error}</p>}
        <div className="notification-list">
          {loading ? <p className="notification-empty">Memuat notifikasi…</p>
            : items.length === 0 ? <p className="notification-empty">Belum ada notifikasi.</p>
            : items.map((item) => <article key={item.id_notifikasi} className={'notification-item' + (item.is_read ? '' : ' is-unread')}>
              <button type="button" className="notification-item-main" onClick={() => void markRead(item)}>
                <span className="notification-item-category">{categoryLabels[item.category]}</span>
                <strong>{item.title}</strong>
                <span>{item.message}</span>
                <time>{formatDate(item.created_at)}</time>
              </button>
              <button type="button" className="notification-delete" aria-label="Hapus notifikasi" title="Hapus notifikasi" onClick={() => void remove(item.id_notifikasi)}><Icon name="trash" size={14} /></button>
            </article>)}
        </div>
      </section>}
    </div>
  );
}
