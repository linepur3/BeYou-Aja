import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { Customer, Draft, Product } from '../api';
import AppButton from '../components/AppButton';
import { draftStatusLabels, formatMoney } from '../utils/format';
import { styles } from '../theme/styles';

type DraftScreenProps = {
  drafts: Draft[];
  products: Product[];
  customers: Customer[];
  selectedDraft: Draft | null;
  actionId: string | null;
  loading: boolean;
  draftNote: string;
  onReload: () => void;
  onSelectDraft: (draft: Draft) => void;
  onClearSelection: () => void;
  onChooseCustomer: (customer: Customer | null) => void;
  onCreateDraft: () => void;
  onAddProduct: (product: Product) => void;
  onNewCustomer: () => void;
  onChangeNote: (value: string) => void;
  onSaveNote: () => void;
  onChangeQuantity: (lineId: string, quantity: number) => void;
  onRemoveLine: (lineId: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onDelete: () => void;
};

export default function DraftScreen({
  drafts,
  products,
  customers,
  selectedDraft,
  actionId,
  loading,
  draftNote,
  onReload,
  onSelectDraft,
  onClearSelection,
  onChooseCustomer,
  onCreateDraft,
  onAddProduct,
  onNewCustomer,
  onChangeNote,
  onSaveNote,
  onChangeQuantity,
  onRemoveLine,
  onSubmit,
  onCancel,
  onDelete,
}: DraftScreenProps) {
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const matchingCustomers = useMemo(() => {
    const term = customerSearch.trim().toLowerCase();
    return customers.filter((customer) => (
      `${customer.nama_pelanggan} ${customer.no_telepon ?? ''}`
        .toLowerCase()
        .includes(term)
    ));
  }, [customers, customerSearch]);

  const matchingProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    return products.filter((product) => (
      product.is_aktif && product.stok > 0 &&
      `${product.nama_produk} ${product.sku} ${product.warna} ${product.ukuran}`
        .toLowerCase()
        .includes(term)
    ));
  }, [products, productSearch]);

  const editable = selectedDraft?.status === 'DRAFT';
  const total = selectedDraft?.detail.reduce(
    (sum, line) => sum + line.qty * line.harga_satuan_draft,
    0,
  ) ?? 0;

  const chooseCustomer = (customer: Customer | null) => {
    onChooseCustomer(customer);
    setCustomerPickerOpen(false);
    setCustomerSearch('');
  };

  const addProduct = (product: Product) => {
    setProductPickerOpen(false);
    setProductSearch('');
    onAddProduct(product);
  };

  return (
    <>
      <View style={styles.sectionHeading}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>Pesanan</Text>
          <Text style={styles.muted}>Draft untuk diproses Kasir.</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 7 }}>
          <Pressable onPress={onReload} style={styles.refresh} accessibilityRole="button">
            <Text style={styles.refreshText}>Muat ulang</Text>
          </Pressable>
          {!selectedDraft && (
            <Pressable onPress={onCreateDraft} disabled={actionId === 'draft'} style={styles.refresh} accessibilityRole="button">
              <Text style={styles.refreshText}>{actionId === 'draft' ? 'Membuat…' : '+ Draft'}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {selectedDraft ? (
        <ScrollView contentContainerStyle={styles.listPadding}>
          <Pressable onPress={onClearSelection} style={styles.backLink} accessibilityRole="button">
            <Text style={styles.refreshText}>‹ Semua draft</Text>
          </Pressable>

          <View style={styles.draftHeader}>
            <View>
              <Text style={styles.draftId}>
                #{selectedDraft.id_pesanan_sementara.slice(0, 8).toUpperCase()}
              </Text>
              <Text style={styles.productMeta}>
                {selectedDraft.nama_pelanggan || 'Tanpa pelanggan'}
              </Text>
            </View>
            <Text style={styles.status}>
              {draftStatusLabels[selectedDraft.status] || selectedDraft.status}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
            <Text style={styles.subheading}>Produk · {selectedDraft.detail.length}</Text>
            {editable && (
              <Pressable onPress={() => setProductPickerOpen(true)} style={styles.refresh} accessibilityRole="button">
                <Text style={styles.refreshText}>+ Tambah produk</Text>
              </Pressable>
            )}
          </View>

          {!selectedDraft.detail.length && <Text style={styles.empty}>Belum ada produk di draft ini.</Text>}
          {selectedDraft.detail.map((line) => (
            <View key={line.id_detail_sementara} style={styles.draftLine}>
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{line.nama_produk}</Text>
                <Text style={styles.productMeta}>{line.warna} · {line.ukuran}</Text>
                <Text style={styles.productPrice}>
                  {formatMoney(line.harga_satuan_draft * line.qty)}
                </Text>
              </View>
              {editable && (
                <View style={styles.qtyControls}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Kurangi jumlah"
                    onPress={() => line.qty > 1
                      ? onChangeQuantity(line.id_detail_sementara, line.qty - 1)
                      : onRemoveLine(line.id_detail_sementara)}
                    style={styles.qtyButton}
                  >
                    <Text style={styles.qtyText}>−</Text>
                  </Pressable>
                  <Text style={styles.qtyValue}>{line.qty}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Tambah jumlah"
                    onPress={() => onChangeQuantity(line.id_detail_sementara, line.qty + 1)}
                    style={styles.qtyButton}
                  >
                    <Text style={styles.qtyText}>+</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}

          {editable && (
            <View style={styles.customerSelect}>
              <Text style={styles.label}>Pelanggan</Text>
              <Pressable
                onPress={() => setCustomerPickerOpen(true)}
                style={styles.selectButton}
                accessibilityRole="button"
              >
                <Text style={styles.selectText}>
                  {selectedDraft.nama_pelanggan || 'Pilih pelanggan (opsional)'}
                </Text>
                <Text style={styles.selectArrow}>›</Text>
              </Pressable>

              <Text style={[styles.label, styles.noteLabel]}>Catatan untuk Kasir</Text>
              <TextInput
                accessibilityLabel="Catatan untuk Kasir"
                value={draftNote}
                onChangeText={onChangeNote}
                onEndEditing={onSaveNote}
                multiline
                placeholder="Catatan pilihan pelanggan atau informasi lain…"
                style={styles.noteInput}
              />
            </View>
          )}

          {!editable && !!selectedDraft.catatan && (
            <Text style={styles.disclaimer}>Catatan: {selectedDraft.catatan}</Text>
          )}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total perkiraan</Text>
            <Text style={styles.totalValue}>{formatMoney(total)}</Text>
          </View>
          <Text style={styles.disclaimer}>
            Harga dan ketersediaan akan divalidasi ulang oleh Kasir. Draft belum mengurangi stok.
          </Text>

          {editable && (
            <AppButton
              title={actionId === 'send' ? 'Mengirim…' : 'Kirim ke Kasir'}
              onPress={onSubmit}
              disabled={loading || actionId === 'send' || !selectedDraft.detail.length}
            />
          )}
          {selectedDraft.status === 'DRAFT' && (
            <AppButton
              title={actionId === 'cancel' ? 'Membatalkan…' : 'Batalkan draft'}
              onPress={onCancel}
              disabled={actionId === 'cancel'}
              secondary
            />
          )}
          {['DRAFT', 'DIBATALKAN'].includes(selectedDraft.status) && (
            <Pressable
              onPress={onDelete}
              disabled={!!actionId}
              style={styles.forgotLink}
              accessibilityRole="button"
            >
              <Text style={[styles.forgotText, { color: '#a14031' }]}>Hapus draft</Text>
            </Pressable>
          )}
          {selectedDraft.status === 'DIKONVERSI' && (
            <Text style={styles.successText}>Pesanan sudah menjadi transaksi resmi di Desktop Kasir.</Text>
          )}
          {selectedDraft.status === 'DIBATALKAN' && !!selectedDraft.alasan_batal && (
            <Text style={styles.muted}>Alasan: {selectedDraft.alasan_batal}</Text>
          )}

          <View style={styles.divider} />
          <Text style={styles.subheading}>Draft lainnya</Text>
          {drafts
            .filter((draft) => draft.id_pesanan_sementara !== selectedDraft.id_pesanan_sementara)
            .map((draft) => (
              <DraftRow
                key={draft.id_pesanan_sementara}
                draft={draft}
                onPress={() => onSelectDraft(draft)}
              />
            ))}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.listPadding}>
          {drafts.length === 0 && (
            <View style={styles.emptyPanel}>
              <Text style={styles.emptyIcon}>□</Text>
              <Text style={styles.subheading}>Belum ada draft</Text>
              <Text style={styles.muted}>Mulai dari katalog atau buat draft baru.</Text>
            </View>
          )}
          {drafts.map((draft) => (
            <DraftRow
              key={draft.id_pesanan_sementara}
              draft={draft}
              onPress={() => onSelectDraft(draft)}
              showCount
            />
          ))}
        </ScrollView>
      )}

      <Modal
        visible={customerPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCustomerPickerOpen(false)}
      >
        <View style={styles.modalShade}>
          <View style={[styles.modalCard, { maxHeight: '86%' }]}>
            <ModalHeading title="Pilih pelanggan" onClose={() => setCustomerPickerOpen(false)} />
            <TextInput
              value={customerSearch}
              onChangeText={setCustomerSearch}
              placeholder="Cari nama atau telepon"
              style={styles.input}
              accessibilityLabel="Cari pelanggan"
            />
            <ScrollView style={{ maxHeight: 340 }} keyboardShouldPersistTaps="handled">
              <Pressable style={styles.customerCard} onPress={() => chooseCustomer(null)} accessibilityRole="button">
                <Text style={styles.productName}>Tanpa pelanggan</Text>
              </Pressable>
              {matchingCustomers.map((customer) => (
                <Pressable
                  key={customer.id_pelanggan}
                  style={styles.customerCard}
                  onPress={() => chooseCustomer(customer)}
                  accessibilityRole="button"
                >
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{customer.nama_pelanggan}</Text>
                    <Text style={styles.productMeta}>{customer.no_telepon || 'Tanpa telepon'}</Text>
                  </View>
                  <Text style={styles.check}>›</Text>
                </Pressable>
              ))}
              {!matchingCustomers.length && <Text style={styles.empty}>Pelanggan tidak ditemukan.</Text>}
            </ScrollView>
            <AppButton
              title="+ Tambah pelanggan baru"
              onPress={() => {
                setCustomerPickerOpen(false);
                setCustomerSearch('');
                onNewCustomer();
              }}
              secondary
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={productPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setProductPickerOpen(false)}
      >
        <View style={styles.modalShade}>
          <View style={[styles.modalCard, { maxHeight: '86%' }]}>
            <ModalHeading title="Tambah produk" onClose={() => setProductPickerOpen(false)} />
            <TextInput
              value={productSearch}
              onChangeText={setProductSearch}
              placeholder="Cari nama, SKU, warna, ukuran"
              style={styles.input}
              accessibilityLabel="Cari produk"
            />
            <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
              {matchingProducts.map((product) => (
                <Pressable
                  key={product.id_produk}
                  style={styles.customerCard}
                  onPress={() => addProduct(product)}
                  accessibilityRole="button"
                >
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.nama_produk}</Text>
                    <Text style={styles.productMeta}>
                      {product.sku} · {product.warna} · {product.ukuran} · Stok {product.stok}
                    </Text>
                    <Text style={styles.productPrice}>{formatMoney(product.harga_jual)}</Text>
                  </View>
                  <Text style={styles.check}>+</Text>
                </Pressable>
              ))}
              {!matchingProducts.length && (
                <Text style={styles.empty}>Produk aktif dengan stok tersedia tidak ditemukan.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function ModalHeading({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.modalTop}>
      <Text style={styles.subheading}>{title}</Text>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup dialog">
        <Text style={styles.modalClose}>×</Text>
      </Pressable>
    </View>
  );
}

function DraftRow({
  draft,
  onPress,
  showCount = false,
}: {
  draft: Draft;
  onPress: () => void;
  showCount?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.otherDraft} accessibilityRole="button">
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{draft.nama_pelanggan || 'Tanpa pelanggan'}</Text>
        <Text style={styles.productMeta}>
          #{draft.id_pesanan_sementara.slice(0, 8).toUpperCase()}
          {showCount ? ` · ${draft.detail?.length ?? 0} produk` : ''}
        </Text>
      </View>
      <Text style={styles.status}>{draftStatusLabels[draft.status] || draft.status}</Text>
    </Pressable>
  );
}
