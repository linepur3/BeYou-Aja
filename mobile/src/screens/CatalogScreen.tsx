import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { Product } from '../api';
import ProductImage from '../components/ProductImage';
import LineIcon from '../components/LineIcon';
import { formatMoney } from '../utils/format';
import { styles } from '../theme/styles';

type CatalogScreenProps = {
  products: Product[]; search: string; loading: boolean; error: string;
  onSearchChange: (value: string) => void; onReload: () => void;
  onOpenProduct: (product: Product) => void; onProceedCart: (items: Product[]) => void;
};

export default function CatalogScreen({ products, search, loading, error, onSearchChange, onReload, onOpenProduct, onProceedCart }: CatalogScreenProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [category, setCategory] = useState('Semua');
  const [color, setColor] = useState('Semua');
  const [size, setSize] = useState('Semua');
  const [cart, setCart] = useState<Record<string, number>>({});
  const categories = useMemo(() => ['Semua', ...Array.from(new Set(products.map((item) => item.kategori).filter(Boolean)))], [products]);
  const colors = useMemo(() => ['Semua', ...Array.from(new Set(products.map((item) => item.warna).filter(Boolean)))], [products]);
  const sizes = useMemo(() => ['Semua', ...Array.from(new Set(products.map((item) => item.ukuran).filter(Boolean)))], [products]);
  const visibleProducts = products.filter((item) => (category === 'Semua' || item.kategori === category) && (color === 'Semua' || item.warna === color) && (size === 'Semua' || item.ukuran === size));
  const cartItems = products.filter((item) => (cart[item.id_produk] ?? 0) > 0);
  const cartCount = cartItems.reduce((sum, item) => sum + cart[item.id_produk], 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.harga_jual * cart[item.id_produk], 0);
  const changeQty = (product: Product, delta: number) => setCart((current) => ({ ...current, [product.id_produk]: Math.max(0, Math.min(product.stok, (current[product.id_produk] ?? 0) + delta)) }));

  return <>
    <View style={styles.sectionHeading}><View><Text style={styles.screenTitle}>Katalog</Text><Text style={styles.muted}>Pilih produk untuk pesanan pelanggan.</Text></View></View>
    <View style={styles.searchRow}>
      <View style={styles.searchWrap}><LineIcon name="search" size={17} color="#61777b" /><TextInput accessibilityLabel="Cari produk" value={search} onChangeText={onSearchChange} placeholder="Cari produk, SKU, warna…" style={styles.searchInputInline} /></View>
      <Pressable onPress={() => setFilterOpen(true)} style={styles.filterButton} accessibilityRole="button" accessibilityLabel="Filter produk berdasarkan kategori, warna, dan ukuran"><LineIcon name="filter" size={21} color="#163b47" /></Pressable>
    </View>
    <FlatList data={visibleProducts} numColumns={2} columnWrapperStyle={styles.productGridRow} keyExtractor={(item) => item.id_produk}
      contentContainerStyle={[styles.listPadding, { paddingBottom: cartCount ? 112 : 22 }]} refreshing={loading} onRefresh={onReload}
      ListEmptyComponent={<View style={styles.emptyPanel}><Text style={styles.empty}>{loading ? 'Memuat katalog…' : error ? 'Katalog belum dapat dimuat.' : 'Belum ada produk aktif.'}</Text></View>}
      renderItem={({ item }) => {
        const qty = cart[item.id_produk] ?? 0;
        return <View style={styles.productCardGrid}>
          <Pressable onPress={() => onOpenProduct(item)} accessibilityRole="button" accessibilityLabel={`Detail ${item.nama_produk}`}>
            <ProductImage uri={item.gambar_url} category={item.kategori} containerStyle={styles.productThumbGrid} />
            <View style={styles.productInfoGrid}>
              <Text numberOfLines={1} style={styles.productName}>{item.nama_produk}</Text>
              <Text numberOfLines={1} style={styles.productMeta}>{item.warna} · {item.ukuran}</Text>
            </View>
          </Pressable>
          <View style={styles.catalogBottomInfo}>
            <View style={{ flex: 1 }}>
              <Text style={styles.productPrice}>{formatMoney(item.harga_jual)}</Text>
              <Text style={[styles.stock, item.stok < 1 && styles.stockOut]}>{item.stok < 1 ? 'Stok habis' : `Stok ${item.stok}`}</Text>
            </View>
            {qty > 0 ? <View style={styles.catalogQty}>
              <Pressable onPress={() => changeQty(item, -1)} style={styles.catalogQtyButton} accessibilityLabel="Kurangi dari keranjang"><LineIcon name="minus" size={14} color="#163b47" /></Pressable>
              <Text style={styles.catalogQtyValue}>{qty}</Text>
              <Pressable onPress={() => changeQty(item, 1)} disabled={qty >= item.stok} style={[styles.catalogQtyButton, qty >= item.stok && styles.disabled]} accessibilityLabel="Tambah ke keranjang"><LineIcon name="plus" size={14} color="#163b47" /></Pressable>
            </View> : <Pressable onPress={() => changeQty(item, 1)} disabled={item.stok < 1} style={[styles.catalogAddButton, item.stok < 1 && styles.disabled]} accessibilityRole="button" accessibilityLabel={`Tambah ${item.nama_produk} ke keranjang`}><LineIcon name="plus" size={17} color="#ffffff" /></Pressable>}
          </View>
        </View>;
      }} />
    {cartCount > 0 && <View style={styles.cartDock}><View style={styles.cartSummary}><Text style={styles.cartTitle}>{cartCount} item dipilih</Text><Text style={styles.cartSub}>{cartItems.length} jenis produk · {formatMoney(cartTotal)}</Text></View><Pressable onPress={() => { onProceedCart(cartItems.flatMap((item) => Array.from({ length: cart[item.id_produk] }, () => item))); setCart({}); }} style={styles.cartNext} accessibilityRole="button"><Text style={styles.cartNextText}>Lanjut</Text><Text style={styles.cartNextArrow}>›</Text></Pressable></View>}
    <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}><View style={styles.modalShade}><View style={styles.modalCard}>
      <View style={styles.modalTop}><Text style={styles.subheading}>Filter produk</Text><Pressable onPress={() => setFilterOpen(false)}><Text style={styles.modalClose}>×</Text></Pressable></View>
      <ScrollView style={{ maxHeight: '72%' }} keyboardShouldPersistTaps="handled">
        <FilterGroup title="Kategori" values={categories} selected={category} onSelect={setCategory} />
        <FilterGroup title="Warna" values={colors} selected={color} onSelect={setColor} />
        <FilterGroup title="Ukuran" values={sizes} selected={size} onSelect={setSize} />
        <View style={{ flexDirection: 'row', gap: 9, marginTop: 18, marginBottom: 4 }}><Pressable style={styles.filterReset} onPress={() => { setCategory('Semua'); setColor('Semua'); setSize('Semua'); }}><Text style={styles.filterResetText}>Reset filter</Text></Pressable><Pressable style={styles.filterApply} onPress={() => setFilterOpen(false)}><Text style={styles.filterApplyText}>Terapkan</Text></Pressable></View>
      </ScrollView>
    </View></View></Modal>
  </>;
}

function FilterGroup({ title, values, selected, onSelect }: { title: string; values: string[]; selected: string; onSelect: (value: string) => void }) {
  return <View style={{ marginBottom: 17 }}>
    <Text style={{ color: '#283129', fontSize: 14, fontWeight: '700', marginBottom: 9 }}>{title}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
      {values.map((value) => {
        const active = selected === value;
        return <Pressable key={`${title}-${value}`} onPress={() => onSelect(value)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: active ? '#176b78' : '#e1e8e5', backgroundColor: active ? '#e3f1ef' : '#fff' }} accessibilityRole="button" accessibilityState={{ selected: active }}>
          <Text style={{ color: active ? '#145b63' : '#53645f', fontSize: 13, fontWeight: active ? '700' : '500' }}>{value}{active ? '  ✓' : ''}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
