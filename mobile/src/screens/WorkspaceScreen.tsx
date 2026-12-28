import { Alert, Pressable, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Customer, Draft, Product, User } from '../api';
import type { WorkspaceTab } from '../types';
import CustomerFormModal from '../components/CustomerFormModal';
import LineIcon from '../components/LineIcon';
import ProductDetailModal from '../components/ProductDetailModal';
import CatalogScreen from './CatalogScreen';
import CustomersScreen from './CustomersScreen';
import DraftScreen from './DraftScreen';
import AccountSettingsScreen from './AccountSettingsScreen';
import { styles } from '../theme/styles';

type WorkspaceScreenProps = {
  user: User;
  tab: WorkspaceTab;
  products: Product[];
  filteredProducts: Product[];
  customers: Customer[];
  drafts: Draft[];
  selectedDraft: Draft | null;
  productDetail: Product | null;
  search: string;
  draftNote: string;
  loading: boolean;
  actionId: string | null;
  error: string;
  customerModal: boolean;
  newCustomerName: string;
  newCustomerPhone: string;
  newCustomerAddress: string;
  creatingCustomer: boolean;
  onTabChange: (tab: WorkspaceTab) => void;
  onDismissError: () => void;
  onLogout: () => void;
  onUserUpdated: (user: User) => void;
  onReload: () => void;
  onSearchChange: (value: string) => void;
  onOpenProduct: (product: Product | null) => void;
  onAddProduct: (product: Product) => void;
  onProceedCart: (items: Product[]) => void;
  onChooseCustomer: (customer: Customer | null) => void;
  onCreateDraft: (customer: Customer) => void;
  onOpenCustomerModal: (open: boolean) => void;
  onChangeCustomerName: (value: string) => void;
  onChangeCustomerPhone: (value: string) => void;
  onChangeCustomerAddress: (value: string) => void;
  onSaveCustomer: () => void;
  onCustomerUpdated: (customer: Customer) => void;
  onSelectDraft: (draft: Draft) => void;
  onClearDraftSelection: () => void;
  onChangeNote: (value: string) => void;
  onSaveNote: () => void;
  onChangeQuantity: (lineId: string, qty: number) => void;
  onRemoveLine: (lineId: string) => void;
  onSubmitDraft: () => void;
  onDeleteDraft: (draft: Draft) => void;
};

export default function WorkspaceScreen(props: WorkspaceScreenProps) {
  const {
    user, tab, products, filteredProducts, customers, drafts, selectedDraft,
    productDetail, search, draftNote, loading, actionId, error, customerModal,
    newCustomerName, newCustomerPhone, newCustomerAddress, creatingCustomer, onTabChange,
    onDismissError, onLogout, onUserUpdated, onReload, onSearchChange, onOpenProduct,
    onAddProduct, onProceedCart, onChooseCustomer, onCreateDraft, onOpenCustomerModal, onChangeCustomerName,
    onChangeCustomerPhone, onChangeCustomerAddress, onSaveCustomer, onCustomerUpdated, onSelectDraft, onClearDraftSelection,
    onChangeNote, onSaveNote, onChangeQuantity, onRemoveLine, onSubmitDraft, onDeleteDraft,
  } = props;
  const editableDraft = selectedDraft ? ['DRAFT', 'MENUNGGU_KASIR'].includes(selectedDraft.status) : false;

  return (
    <SafeAreaView style={styles.appPage} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.topBar}>
        <View>
          <Text style={styles.kicker}>BEYOU • SPG</Text>
          <Text style={styles.greeting}>Halo, {user.nama_lengkap.split(' ')[0]}</Text>
        </View>
        <Pressable onPress={() => Alert.alert('Keluar dari akun?', 'Pastikan tidak ada perubahan draft yang belum disimpan.', [{ text: 'Batal', style: 'cancel' }, { text: 'Ya, keluar', style: 'destructive', onPress: onLogout }])} style={styles.logout} accessibilityRole="button">
          <Text style={styles.logoutText}>Keluar</Text>
        </Pressable>
      </View>
      {!!error && (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <View style={styles.errorBannerIcon}><Text style={styles.errorBannerIconText}>!</Text></View>
          <View style={{ flex: 1 }}><Text style={styles.errorBannerTitle}>Perlu diperiksa</Text><Text style={styles.errorText}>{error}</Text></View>
          <Pressable onPress={onDismissError} hitSlop={10} accessibilityRole="button" accessibilityLabel="Tutup pesan"><Text style={styles.errorDismiss}>×</Text></Pressable>
        </View>
      )}

      <View style={styles.content}>
        {tab === 'Katalog' && (
          <CatalogScreen
            products={filteredProducts}
            search={search}
            loading={loading}
            error={error}
            onSearchChange={onSearchChange}
            onReload={onReload}
            onOpenProduct={onOpenProduct}
            onProceedCart={onProceedCart}
          />
        )}
        {tab === 'Pelanggan' && (
          <CustomersScreen
            customers={customers}
            loading={loading}
            onReload={onReload}
            onNewCustomer={() => onOpenCustomerModal(true)}
            onUpdated={onCustomerUpdated}
          />
        )}
        {tab === 'Akun' && <AccountSettingsScreen user={user} loading={loading} onReload={onReload} onUserUpdated={onUserUpdated} />}
        {tab === 'Draft' && (
          <DraftScreen
            drafts={drafts}
            actionId={actionId}
            products={products}
            customers={customers}
            selectedDraft={selectedDraft}
            loading={loading}
            draftNote={draftNote}
            onReload={onReload}
            onSelectDraft={onSelectDraft}
            onClearSelection={onClearDraftSelection}
            onChooseCustomer={onChooseCustomer}
            onCreateDraft={onCreateDraft}
            onAddProduct={onAddProduct}
            onNewCustomer={() => onOpenCustomerModal(true)}
            onChangeNote={onChangeNote}
            onSaveNote={onSaveNote}
            onChangeQuantity={onChangeQuantity}
            onRemoveLine={onRemoveLine}
            onSubmit={onSubmitDraft}
            onDelete={onDeleteDraft}
          />
        )}
      </View>

      <View style={styles.tabBar}>
        {(['Katalog', 'Pelanggan', 'Draft', 'Akun'] as WorkspaceTab[]).map((item) => (
          <Pressable
            key={item}
            onPress={() => onTabChange(item)}
            style={styles.tabButton}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === item }}
          >
            <View style={styles.tabIconWrap}>
              <LineIcon name={item === 'Katalog' ? 'grid' : item === 'Pelanggan' ? 'user-circle' : item === 'Draft' ? 'receipt' : 'settings'} size={20} color={tab === item ? '#176b78' : '#89999a'} />
            </View>
            <Text style={[styles.tabText, tab === item && styles.tabActive]}>
              {item}{item === 'Draft' && drafts.filter((draft) => draft.status === 'DRAFT').length > 0
                ? ` (${drafts.filter((draft) => draft.status === 'DRAFT').length})`
                : ''}
            </Text>
          </Pressable>
        ))}
      </View>

      <CustomerFormModal
        visible={customerModal}
        name={newCustomerName}
        phone={newCustomerPhone}
        address={newCustomerAddress}
        saving={creatingCustomer}
        editableDraft={editableDraft}
        onClose={() => onOpenCustomerModal(false)}
        onNameChange={onChangeCustomerName}
        onPhoneChange={onChangeCustomerPhone}
        onAddressChange={onChangeCustomerAddress}
        onSave={onSaveCustomer}
      />
      <ProductDetailModal product={productDetail} onClose={() => onOpenProduct(null)} onAdd={onAddProduct} />
    </SafeAreaView>
  );
}
