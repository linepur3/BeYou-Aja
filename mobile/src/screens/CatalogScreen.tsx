import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import type { Product } from '../api';
import AppButton from '../components/AppButton';
import { formatMoney } from '../utils/format';
import { styles } from '../theme/styles';

type CatalogScreenProps = {
  products: Product[];
  search: string;
  loading: boolean;
  error: string;
  actionId: string | null;
  onSearchChange: (value: string) => void;
  onReload: () => void;
  onOpenProduct: (product: Product) => void;
  onAddProduct: (product: Product) => void;
};

export default function CatalogScreen({
  products,
  search,
  loading,
  error,
  actionId,
  onSearchChange,
  onReload,
  onOpenProduct,
  onAddProduct,
}: CatalogScreenProps) {
  return (
    <>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.screenTitle}>Katalog</Text>
          <Text style={styles.muted}>Pilih produk untuk pesanan pelanggan.</Text>
        </View>
        <Pressable onPress={onReload} style={styles.refresh} accessibilityRole="button">
          <Text style={styles.refreshText}>Muat ulang</Text>
        </Pressable>
      </View>
      <TextInput
        accessibilityLabel="Cari produk"
        value={search}
        onChangeText={onSearchChange}
        placeholder="Cari produk, SKU, warna…"
        style={styles.searchInput}
      />
      <FlatList
        data={products}
        keyExtractor={(item) => item.id_produk}
        contentContainerStyle={styles.listPadding}
        refreshing={loading}
        onRefresh={onReload}
        ListEmptyComponent={(
          <View style={styles.emptyPanel}>
            <Text style={styles.empty}>
              {loading ? 'Memuat katalog…' : error ? 'Katalog belum dapat dimuat.' : 'Belum ada produk aktif.'}
            </Text>
            {!!error && <AppButton title="Coba lagi" onPress={onReload} secondary />}
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.productCard}>
            <Pressable onPress={() => onOpenProduct(item)} style={styles.productThumb} accessibilityRole="button">
              <Text style={styles.thumbText}>{item.kategori.slice(0, 1)}</Text>
            </Pressable>
            <Pressable onPress={() => onOpenProduct(item)} style={styles.productInfo} accessibilityRole="button">
              <Text style={styles.productName}>{item.nama_produk}</Text>
              <Text style={styles.productMeta}>{item.warna} · {item.ukuran} · {item.sku}</Text>
              <Text style={styles.productPrice}>{formatMoney(item.harga_jual)}</Text>
              <Text style={[styles.stock, item.stok < 1 && styles.stockOut]}>
                {item.stok < 1 ? 'Stok habis' : `Stok ${item.stok}`}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tambah ${item.nama_produk} ke draft`}
              disabled={item.stok < 1 || actionId === item.id_produk}
              onPress={() => onAddProduct(item)}
              style={[styles.addButton, item.stok < 1 && styles.disabled]}
            >
              <Text style={styles.addButtonText}>{actionId === item.id_produk ? '…' : '+'}</Text>
            </Pressable>
          </View>
        )}
      />
    </>
  );
}
