import { Modal, Pressable, Text, View } from 'react-native';
import type { Product } from '../api';
import AppButton from './AppButton';
import { styles } from '../theme/styles';
import { formatMoney } from '../utils/format';

type ProductDetailModalProps = {
  product: Product | null;
  onClose: () => void;
  onAdd: (product: Product) => void;
};

export default function ProductDetailModal({ product, onClose, onAdd }: ProductDetailModalProps) {
  return (
    <Modal visible={!!product} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalShade}>
        <View style={styles.modalCard}>
          <View style={styles.modalTop}>
            <Text style={styles.kicker}>DETAIL PRODUK</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup dialog">
              <Text style={styles.modalClose}>×</Text>
            </Pressable>
          </View>
          {product && (
            <>
              <Text style={styles.detailProductTitle}>{product.nama_produk}</Text>
              <Text style={styles.productMeta}>{product.kategori} · {product.sku}</Text>
              <ProductDetailRow label="Warna" value={product.warna} />
              <ProductDetailRow label="Ukuran" value={product.ukuran} />
              <ProductDetailRow label="Stok tersedia" value={product.stok < 1 ? 'Habis' : `${product.stok} pcs`} />
              <ProductDetailRow label="Harga jual" value={formatMoney(product.harga_jual)} price />
              <AppButton
                title={product.stok < 1 ? 'Stok habis' : 'Tambah ke draft'}
                onPress={() => onAdd(product)}
                disabled={product.stok < 1}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function ProductDetailRow({ label, value, price = false }: { label: string; value: string; price?: boolean }) {
  return (
    <View style={styles.detailProductRow}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={price ? styles.detailPrice : styles.detailValue}>{value}</Text>
    </View>
  );
}
