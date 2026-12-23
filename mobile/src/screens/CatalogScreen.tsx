import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import type { Product } from '../api';
import AppButton from '../components/AppButton';
import ProductImage from '../components/ProductImage';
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
  const [layout, setLayout] = useState<'list' | 'grid'>('list');

  return (
    <>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.screenTitle}>Katalog</Text>
          <Text style={styles.muted}>Pilih produk untuk pesanan pelanggan.</Text>
        </View>
        <View style={styles.layoutToggle} accessibilityRole="toolbar" accessibilityLabel="Tampilan produk">
          {(['list', 'grid'] as const).map((option) => (
            <Pressable
              key={option}
              onPress={() => setLayout(option)}
              style={[styles.layoutToggleButton, layout === option && styles.layoutToggleButtonActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: layout === option }}
              accessibilityLabel={option === 'list' ? 'Tampilan daftar' : 'Tampilan grid'}
            >
              <Text style={[styles.layoutToggleText, layout === option && styles.layoutToggleTextActive]}>
                {option === 'list' ? 'Daftar' : 'Grid'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <TextInput
        accessibilityLabel="Cari produk"
        value={search}
        onChangeText={onSearchChange}
        placeholder="Cari produk, SKU, warna…"
        style={styles.searchInput}
      />
      <FlatList
        key={layout}
        data={products}
        numColumns={layout === 'grid' ? 2 : 1}
        columnWrapperStyle={layout === 'grid' ? styles.productGridRow : undefined}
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
          <View style={[styles.productCard, layout === 'grid' && styles.productCardGrid]}>
            <Pressable onPress={() => onOpenProduct(item)} accessibilityRole="button" accessibilityLabel={`Lihat ${item.nama_produk}`}>
              <ProductImage uri={item.gambar_url} category={item.kategori} />
            </Pressable>
            <Pressable onPress={() => onOpenProduct(item)} style={[styles.productInfo, layout === 'grid' && styles.productInfoGrid]} accessibilityRole="button">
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
              style={[styles.addButton, layout === 'grid' && styles.addButtonGrid, item.stok < 1 && styles.disabled]}
            >
              <Text style={styles.addButtonText}>{actionId === item.id_produk ? '…' : '+'}</Text>
            </Pressable>
          </View>
        )}
      />
    </>
  );
}
