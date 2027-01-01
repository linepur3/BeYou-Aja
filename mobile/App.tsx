import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import {
  addDraftItem,
  deleteDraft,
  clearToken,
  createCustomer,
  createDraft,
  getCustomers,
  getDraft,
  getDrafts,
  getProducts,
  getToken,
  login,
  requestPasswordReset,
  resetPassword,
  logout,
  me,
  onTokenExpired,
  removeDraftItem,
  sendDraft,
  updateDraft,
  updateDraftItem,
  type Customer,
  type Draft,
  type Product,
  type User,
} from './src/api';
import LoginScreen from './src/screens/LoginScreen';
import PasswordRecoveryScreen from './src/screens/PasswordRecoveryScreen';
import WorkspaceScreen from './src/screens/WorkspaceScreen';
import type { WorkspaceTab } from './src/types';
import { styles } from './src/theme/styles';


function explainDraftError(message: string, fallback: string) {
  const value = (message || '').toLocaleLowerCase('id-ID');
  if (/tidak aktif|nonaktif|dinonaktifkan|produk aktif/i.test(value)) {
    return `Produk pada draft tidak bisa diproses karena statusnya sudah dinonaktifkan di Web Admin. Periksa daftar produk di draft, hapus produk yang tidak aktif, lalu tambahkan produk pengganti yang masih aktif. Detail server: ${message}`;
  }
  if (/stok|persediaan|quantity|qty/i.test(value)) {
    return `Stok produk tidak mencukupi. Buka detail draft, periksa produk yang jumlahnya melebihi stok tersedia, lalu kurangi jumlahnya atau hapus produk tersebut. Detail: ${message}`;
  }
  if (/pelanggan/i.test(value)) {
    return 'Draft belum dapat diproses karena data pelanggan tidak valid atau belum dipilih. Pilih kembali pelanggan pada detail draft.';
  }
  return message?.trim() || fallback;
}

export default function App() {
  return <SafeAreaProvider initialMetrics={initialWindowMetrics}><AppContent /></SafeAreaProvider>;
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('Katalog');
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selectedDraft, setSelectedDraft] = useState<Draft | null>(null);
  const [productDetail, setProductDetail] = useState<Product | null>(null);
  const [pendingCart, setPendingCart] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authView, setAuthView] = useState<'login' | 'forgot' | 'reset'>('login');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryNotice, setRecoveryNotice] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  useEffect(() => {
    const handleUrl = (url: string | null | undefined) => {
      if (!url) return;
      try {
        const match = url.match(/[?&](?:reset_token|token)=([^&#]+)/);
        const token = match ? decodeURIComponent(match[1]) : null;
        if (token) { setResetToken(token); setAuthView('reset'); setRecoveryError(''); setRecoveryNotice(''); }
      } catch { /* Ignore unrelated deep links. */ }
    };
    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;
    getToken()
      .then((token) => token ? me() : null)
      .then((sessionUser) => {
        if (!active) return;
        if (sessionUser?.role === 'SPG') {
          setUser(sessionUser);
          onTokenExpired(() => {
            setUser(null);
            setSelectedDraft(null);
            setError('Sesi berakhir. Silakan login lagi.');
          });
        } else if (sessionUser) {
          void clearToken();
          setError('Akun ini tidak memiliki akses ke aplikasi SPG. Silakan hubungi Admin.');
        }
      })
      .catch(async () => { await clearToken().catch(() => undefined); })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => { active = false; };
  }, []);

  const loadWorkspace = async () => {
    setLoading(true);
    setError('');
    try {
      const [productData, customerData, draftData] = await Promise.all([
        getProducts(),
        getCustomers(),
        getDrafts(),
      ]);
      setProducts(productData);
      setCustomers(customerData);
      setDrafts(draftData);

      if (selectedDraft) {
        const refreshed = draftData.find((draft) => draft.id_pesanan_sementara === selectedDraft.id_pesanan_sementara);
        if (refreshed) setSelectedDraft(await getDraft(refreshed.id_pesanan_sementara));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Data tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) void loadWorkspace();
  }, [user]);

  useEffect(() => {
    setDraftNote(selectedDraft?.catatan ?? '');
  }, [selectedDraft?.id_pesanan_sementara, selectedDraft?.catatan]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return products.filter((product) => {
      const searchable = `${product.nama_produk} ${product.sku} ${product.warna} ${product.ukuran} ${product.kategori}`;
      return !query || searchable.toLocaleLowerCase('id-ID').includes(query);
    });
  }, [products, search]);

  const handleLogin = async () => {
    if (loginPending) return;
    setLoginPending(true);
    setError('');
    try {
      const session = await login(username.trim(), password);
      setActiveTab('Katalog');
      setSelectedDraft(null);
      setUser(session);
      setPassword('');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Login gagal.';
      setError(/role|peran|akses aplikasi|tidak memiliki akses/i.test(message)
        ? 'Akun ini belum memiliki akses sebagai SPG. Hubungi Admin untuk mengaktifkan role SPG pada akun Anda.'
        : message);
    } finally {
      setLoginPending(false);
    }
  };

  const handleRequestPasswordReset = async (email: string) => {
    setRecoveryPending(true); setRecoveryError(''); setRecoveryNotice('');
    try {
      const trimmedEmail = email.trim();
      setRecoveryEmail(trimmedEmail);
      const result = await requestPasswordReset(trimmedEmail);
      const match = result.reset_url?.match(/[?&](?:reset_token|token)=([^&#]+)/);
      const token = match ? decodeURIComponent(match[1]) : '';
      setResetToken(token);
      setDevOtp(result.dev_otp ?? '');
      setAuthView('reset');
      setRecoveryNotice(
        token
          ? 'Mode development: tautan reset lokal aktif. Silakan buat kata sandi baru.'
          : 'Jika email terdaftar, kode OTP 6 digit telah dikirim ke Gmail Anda. Periksa kotak masuk atau folder spam.',
      );
    } catch (cause) { setRecoveryError(cause instanceof Error ? cause.message : 'Permintaan reset gagal.'); }
    finally { setRecoveryPending(false); }
  };

  const handleResetPassword = async ({ otp, password: newPassword }: { otp?: string; password: string }) => {
    setRecoveryPending(true); setRecoveryError(''); setRecoveryNotice('');
    try {
      if (resetToken) {
        await resetPassword({ token: resetToken, password: newPassword });
      } else {
        if (!otp || !/^\d{6}$/.test(otp.trim())) {
          setRecoveryError('Masukkan 6 digit kode OTP dari email Anda.');
          setRecoveryPending(false);
          return;
        }
        await resetPassword({ email: recoveryEmail.trim(), otp: otp.trim(), password: newPassword });
      }
      setResetToken(''); setDevOtp(''); setRecoveryEmail(''); setAuthView('login'); setPassword('');
      setError(''); setRecoveryNotice('Kata sandi berhasil diubah. Silakan login dengan kata sandi baru.');
      Alert.alert('Kata sandi diperbarui', 'Silakan login menggunakan kata sandi baru.');
    } catch (cause) { setRecoveryError(cause instanceof Error ? cause.message : 'Reset kata sandi gagal.'); }
    finally { setRecoveryPending(false); }
  };

  const addProductToDraft = async (product: Product) => {
    if (product.stok < 1 || !product.is_aktif) return;
    const draft = selectedDraft && ['DRAFT', 'MENUNGGU_KASIR'].includes(selectedDraft.status) && selectedDraft.id_pelanggan
      ? selectedDraft
      : drafts.find((item) => item.status === 'DRAFT' && item.id_pelanggan) ?? null;
    if (!draft) {
      setActiveTab('Draft');
      setProductDetail(null);
      setError('Pilih pelanggan dan buat draft terlebih dahulu sebelum menambahkan produk.');
      return;
    }

    const existingQty = draft.detail.find((line) => line.id_produk === product.id_produk)?.qty ?? 0;
    if (existingQty + 1 > product.stok) { Alert.alert('Stok tidak mencukupi', `Stok ${product.nama_produk} hanya ${product.stok}; draft sudah berisi ${existingQty}.`); return; }
    setActionId(product.id_produk);
    setError('');
    try {
      const updated = await addDraftItem(draft.id_pesanan_sementara, product.id_produk);
      setSelectedDraft(updated);
      setActiveTab('Draft');
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Produk gagal ditambahkan.');
    } finally {
      setActionId(null);
    }
  };

  const proceedCart = async (items: Product[]) => {
    if (!items.length) return;
    const targetDraft = selectedDraft && ['DRAFT', 'MENUNGGU_KASIR'].includes(selectedDraft.status) && selectedDraft.id_pelanggan
      ? selectedDraft
      : drafts.find((draft) => draft.status === 'DRAFT' && draft.id_pelanggan) ?? null;
    if (!targetDraft) {
      setPendingCart(items);
      setActiveTab('Draft');
      setSelectedDraft(null);
      setError('Keranjang siap. Pilih pelanggan dan buat draft untuk melanjutkan.');
      return;
    }
    setActionId('cart'); setError('');
    try {
      let updated = await getDraft(targetDraft.id_pesanan_sementara);
      for (const product of items) {
        const currentQty = updated.detail.find((line) => line.id_produk === product.id_produk)?.qty ?? 0;
        const requestedQty = items.filter((entry) => entry.id_produk === product.id_produk).length;
        if (currentQty + requestedQty > product.stok) throw new Error(`Stok ${product.nama_produk} tidak cukup. Tersedia ${product.stok}, sudah ada ${currentQty} di draft.`);
      }
      for (const product of items) updated = await addDraftItem(updated.id_pesanan_sementara, product.id_produk);
      setSelectedDraft(updated); setActiveTab('Draft'); await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Keranjang gagal dipindahkan ke draft.');
    } finally { setActionId(null); }
  };

  const startNewDraft = async (customer: Customer) => {
    setActionId('draft');
    setError('');
    try {
      for (const product of pendingCart) {
        const requestedQty = pendingCart.filter((entry) => entry.id_produk === product.id_produk).length;
        if (requestedQty > product.stok) throw new Error(`Stok ${product.nama_produk} tidak mencukupi. Stok tersedia ${product.stok} pcs.`);
      }
      let draft = await createDraft(customer.id_pelanggan);
      for (const product of pendingCart) draft = await addDraftItem(draft.id_pesanan_sementara, product.id_produk);
      setPendingCart([]);
      setSelectedDraft(draft);
      setActiveTab('Draft');
      setDrafts((current) => [draft, ...current.filter((item) => item.id_pesanan_sementara !== draft.id_pesanan_sementara)]);
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft baru gagal dibuat.');
    } finally { setActionId(null); }
  };

  const changeQuantity = async (lineId: string, quantity: number) => {
    if (!selectedDraft) return;
    const line = selectedDraft.detail.find((item) => item.id_detail_sementara === lineId);
    const product = line ? products.find((item) => item.id_produk === line.id_produk) : undefined;
    if (product && quantity > product.stok) { Alert.alert('Stok tidak mencukupi', `Stok tersedia untuk ${product.nama_produk} hanya ${product.stok} pcs.`); return; }
    setActionId(lineId);
    setError('');
    try {
      setSelectedDraft(await updateDraftItem(selectedDraft.id_pesanan_sementara, lineId, quantity));
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Jumlah produk gagal diperbarui.');
    } finally {
      setActionId(null);
    }
  };

  const removeDraftLine = async (lineId: string) => {
    if (!selectedDraft) return;
    setActionId(lineId);
    setError('');
    try {
      setSelectedDraft(await removeDraftItem(selectedDraft.id_pesanan_sementara, lineId));
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Produk gagal dihapus.');
    } finally {
      setActionId(null);
    }
  };

  const chooseCustomer = async (customer: Customer | null) => {
    if (selectedDraft && selectedDraft.status !== 'DRAFT') return;
    if (!customer) {
      setError('Pelanggan wajib dipilih untuk draft pesanan.');
      return;
    }
    setActionId('customer');
    setError('');
    try {
      if (!selectedDraft) return;
      setSelectedDraft(await updateDraft(selectedDraft.id_pesanan_sementara, {
        id_pelanggan: customer.id_pelanggan,
      }));
      setCustomerModalOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pelanggan gagal dipilih.');
    } finally {
      setActionId(null);
    }
  };

  const saveCustomer = async () => {
    if (!newCustomerName.trim()) {
      setError('Nama pelanggan wajib diisi.');
      return;
    }
    setCreatingCustomer(true);
    setError('');
    try {
      const customer = await createCustomer({
        nama_pelanggan: newCustomerName.trim(),
        no_telepon: newCustomerPhone.trim() || undefined,
        alamat: newCustomerAddress.trim() || undefined,
      });
      setCustomers((current) => [customer, ...current]);
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerAddress('');
      setCustomerModalOpen(false);

      if (selectedDraft?.status === 'DRAFT') {
        setSelectedDraft(await updateDraft(selectedDraft.id_pesanan_sementara, {
          id_pelanggan: customer.id_pelanggan,
        }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pelanggan gagal disimpan.');
    } finally {
      setCreatingCustomer(false);
    }
  };

  const updateCustomerData = (updated: Customer) => {
    setCustomers((current) => current.map((item) => item.id_pelanggan === updated.id_pelanggan ? updated : item));
    if (selectedDraft?.id_pelanggan === updated.id_pelanggan) setSelectedDraft((current) => current ? { ...current, nama_pelanggan: updated.nama_pelanggan } : current);
  };

  const saveDraftNote = () => {
    if (!selectedDraft) return;
    void updateDraft(selectedDraft.id_pesanan_sementara, {
      id_pelanggan: selectedDraft.id_pelanggan,
      catatan: draftNote || null,
    })
      .then((updated) => {
        setDrafts((current) => [updated, ...current.filter((item) => item.id_pesanan_sementara !== updated.id_pesanan_sementara)]);
        setSelectedDraft(null);
        setError('');
        Alert.alert('Draft tersimpan', 'Draft berhasil disimpan dan sudah kembali ke daftar draft.');
      })
      .catch((cause) => {
        const raw = cause instanceof Error ? cause.message : '';
        const message = explainDraftError(raw, 'Draft gagal disimpan.');
        setError(message); Alert.alert('Gagal menyimpan draft', message);
      });
  };

  const submitDraft = async () => {
    if (!selectedDraft) return;
    if (!selectedDraft.id_pelanggan) {
      setError('Pilih pelanggan sebelum mengirim draft ke Kasir.');
      return;
    }
    if (!selectedDraft.detail.length) {
      setError('Tambahkan produk sebelum mengirim draft.');
      return;
    }

    setActionId('send');
    setError('');
    try {
      if (draftNote !== (selectedDraft.catatan ?? '')) {
        await updateDraft(selectedDraft.id_pesanan_sementara, { catatan: draftNote || null });
      }
      const sentDraft = await sendDraft(selectedDraft.id_pesanan_sementara);
      setDrafts((current) => [sentDraft, ...current.filter((item) => item.id_pesanan_sementara !== sentDraft.id_pesanan_sementara)]);
      setSelectedDraft(null);
      await loadWorkspace();
      Alert.alert('Draft dikirim', 'Draft berhasil dikirim dan kembali ditampilkan pada daftar. Kasir dapat melanjutkan proses di Desktop Kasir.');
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : '';
      setError(explainDraftError(raw, 'Draft gagal dikirim. Periksa kembali produk, stok, dan data pelanggan.'));
    } finally {
      setActionId(null);
    }
  };

  const deleteDraftFromList = (draft: Draft) => {
    if (!['DRAFT', 'MENUNGGU_KASIR', 'DIPROSES_KASIR', 'DIBATALKAN'].includes(draft.status)) return;
    Alert.alert(
      'Hapus draft?',
      'Draft ini akan dihapus permanen. Jika Kasir sedang memprosesnya, proses tersebut akan terhenti. Draft yang sudah menjadi penjualan tidak dapat dihapus.',
      [
        { text: 'Kembali', style: 'cancel' },
        {
          text: 'Hapus draft',
          style: 'destructive',
          onPress: () => {
            const id = draft.id_pesanan_sementara;
            setActionId(`delete:${id}`);
            setError('');
            void deleteDraft(id)
              .then(() => {
                setDrafts((current) => current.filter((item) => item.id_pesanan_sementara !== id));
              })
              .catch((cause) => setError(cause instanceof Error ? cause.message : 'Draft gagal dihapus.'))
              .finally(() => setActionId(null));
          },
        },
      ],
    );
  };

  const selectDraft = async (draft: Draft) => {
    setActionId(draft.id_pesanan_sementara);
    setError('');
    try {
      setSelectedDraft(await getDraft(draft.id_pesanan_sementara));
      setActiveTab('Draft');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Detail draft gagal dimuat.');
    } finally {
      setActionId(null);
    }
  };

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    setUser(null);
    setSelectedDraft(null);
    setDrafts([]);
  };

  if (checkingSession) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#245c50" />
        <Text style={styles.muted}>Memeriksa sesi…</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    if (authView !== 'login') return <PasswordRecoveryScreen
      mode={authView} email={recoveryEmail || (username.includes('@') ? username.trim() : '')}
      token={resetToken} devOtp={devOtp} pending={recoveryPending}
      error={recoveryError} notice={recoveryNotice}
      onBack={() => { setAuthView('login'); setResetToken(''); setDevOtp(''); setRecoveryError(''); setRecoveryNotice(''); }}
      onRequest={(email) => void handleRequestPasswordReset(email)}
      onReset={(params) => void handleResetPassword(params)}
    />;
    return <LoginScreen
      username={username} password={password} error={error} pending={loginPending}
      onUsernameChange={setUsername} onPasswordChange={setPassword}
      onSubmit={() => void handleLogin()}
      onForgotPassword={() => { setAuthView('forgot'); setResetToken(''); setDevOtp(''); setRecoveryError(''); setRecoveryNotice(''); }}
    />;
  }

  return (
    <WorkspaceScreen
      user={user}
      tab={activeTab}
      products={products}
      filteredProducts={filteredProducts}
      customers={customers}
      drafts={drafts}
      selectedDraft={selectedDraft}
      productDetail={productDetail}
      search={search}
      draftNote={draftNote}
      loading={loading}
      actionId={actionId}
      error={error}
      customerModal={customerModalOpen}
      newCustomerName={newCustomerName}
      newCustomerPhone={newCustomerPhone}
      newCustomerAddress={newCustomerAddress}
      creatingCustomer={creatingCustomer}
      onTabChange={setActiveTab}
      onDismissError={() => setError('')}
      onLogout={() => void handleLogout()}
      onUserUpdated={setUser}
      onReload={() => void loadWorkspace()}
      onSearchChange={setSearch}
      onOpenProduct={setProductDetail}
      onAddProduct={(product) => void addProductToDraft(product)}
      onProceedCart={(items) => void proceedCart(items)}
      onChooseCustomer={(customer) => void chooseCustomer(customer)}
      onCreateDraft={(customer) => void startNewDraft(customer)}
      onOpenCustomerModal={setCustomerModalOpen}
      onChangeCustomerName={setNewCustomerName}
      onChangeCustomerPhone={setNewCustomerPhone}
      onChangeCustomerAddress={setNewCustomerAddress}
      onSaveCustomer={() => void saveCustomer()}
      onCustomerUpdated={(customer) => void updateCustomerData(customer)}
      onSelectDraft={(draft) => void selectDraft(draft)}
      onClearDraftSelection={() => setSelectedDraft(null)}
      onChangeNote={setDraftNote}
      onSaveNote={saveDraftNote}
      onChangeQuantity={(lineId, quantity) => void changeQuantity(lineId, quantity)}
      onRemoveLine={(lineId) => void removeDraftLine(lineId)}
      onSubmitDraft={() => void submitDraft()}
      onDeleteDraft={deleteDraftFromList}
    />
  );
}
