import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Text } from 'react-native';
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
import WorkspaceScreen from './src/screens/WorkspaceScreen';
import type { WorkspaceTab } from './src/types';
import { styles } from './src/theme/styles';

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
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  useEffect(() => {
    let active = true;
    onTokenExpired(() => {
      setUser(null);
      setSelectedDraft(null);
      setError('Sesi berakhir. Silakan login lagi.');
    });

    getToken()
      .then((token) => token ? me() : null)
      .then((sessionUser) => {
        if (!active) return;
        if (sessionUser?.role === 'SPG') setUser(sessionUser);
        else if (sessionUser) void clearToken();
      })
      .catch(() => undefined)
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
      setError(cause instanceof Error ? cause.message : 'Login gagal.');
    } finally {
      setLoginPending(false);
    }
  };

  const addProductToDraft = async (product: Product) => {
    if (product.stok < 1 || !product.is_aktif) return;
    const draft = selectedDraft?.status === 'DRAFT' && selectedDraft.id_pelanggan
      ? selectedDraft
      : drafts.find((item) => item.status === 'DRAFT' && item.id_pelanggan) ?? null;
    if (!draft) {
      setActiveTab('Draft');
      setProductDetail(null);
      setError('Pilih pelanggan dan buat draft terlebih dahulu sebelum menambahkan produk.');
      return;
    }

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

  const startNewDraft = async (customer: Customer) => {
    setActionId('draft');
    setError('');
    try {
      const draft = await createDraft(customer.id_pelanggan);
      setSelectedDraft(null);
      setActiveTab('Draft');
      setDrafts((current) => [draft, ...current.filter((item) => item.id_pesanan_sementara !== draft.id_pesanan_sementara)]);
      await loadWorkspace();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft baru gagal dibuat.');
    } finally { setActionId(null); }
  };

  const changeQuantity = async (lineId: string, quantity: number) => {
    if (!selectedDraft) return;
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
    if (!selectedDraft || draftNote === (selectedDraft.catatan ?? '')) return;
    void updateDraft(selectedDraft.id_pesanan_sementara, { catatan: draftNote || null })
      .then(setSelectedDraft)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Catatan gagal disimpan.'));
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
      setSelectedDraft(sentDraft);
      await loadWorkspace();
      Alert.alert('Draft dikirim', 'Kasir dapat melihat draft ini di antrean pembayaran. Pembayaran dilakukan di Desktop Kasir.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft gagal dikirim.');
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
    return (
      <LoginScreen
        username={username}
        password={password}
        error={error}
        pending={loginPending}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmit={() => void handleLogin()}
      />
    );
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
