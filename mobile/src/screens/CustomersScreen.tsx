import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import type { Customer } from '../api';
import { updateCustomer } from '../api';
import AppButton from '../components/AppButton';
import { styles } from '../theme/styles';
import { getIndonesianPhoneError } from '../utils/phone';

type Props = {
  customers: Customer[];
  loading: boolean;
  onReload: () => void;
  onNewCustomer: () => void;
  onUpdated: (customer: Customer) => void;
};

export default function CustomersScreen({ customers, loading, onReload, onNewCustomer, onUpdated }: Props) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCustomers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return customers.filter((customer) => (
      `${customer.nama_pelanggan} ${customer.no_telepon ?? ''}`
        .toLowerCase()
        .includes(term)
    ));
  }, [customers, query]);

  const startEditing = () => {
    if (!selected) return;
    setName(selected.nama_pelanggan);
    setPhone(selected.no_telepon ?? '');
    setAddress(selected.alamat ?? '');
    setError('');
    setEditing(true);
  };

  const saveChanges = async () => {
    if (!selected || !name.trim()) return;
    const phoneError = getIndonesianPhoneError(phone); if (phoneError) { Alert.alert('Periksa nomor telepon', phoneError); return; }
    Alert.alert('Simpan perubahan?', 'Perubahan data pelanggan akan disimpan dan digunakan pada transaksi berikutnya.', [{ text: 'Batal', style: 'cancel' }, { text: 'Ya, simpan', onPress: () => void persistChanges() }]);
  };

  const persistChanges = async () => {
    if (!selected || !name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateCustomer(selected.id_pelanggan, {
        nama_pelanggan: name.trim(),
        no_telepon: phone.trim() || undefined,
        alamat: address.trim() || undefined,
      });
      onUpdated(updated);
      setSelected(updated);
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Data pelanggan gagal diperbarui.');
    } finally {
      setSaving(false);
    }
  };

  const closeDetails = () => {
    if (saving) return;
    setSelected(null);
    setEditing(false);
    setError('');
  };

  return (
    <>
      <View style={styles.sectionHeading}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>Pelanggan</Text>
          <Text style={styles.muted}>{customers.length} data pelanggan</Text>
        </View>
        <Pressable onPress={onNewCustomer} style={styles.refresh} accessibilityRole="button">
          <Text style={styles.refreshText}>+ Tambah</Text>
        </Pressable>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        style={[styles.input, { marginHorizontal: 16, marginBottom: 10 }]}
        placeholder="Cari nama atau nomor telepon"
        accessibilityLabel="Cari pelanggan"
      />

      <ScrollView
        contentContainerStyle={styles.listPadding}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={onReload} tintColor="#245c50" />}
      >
        {filteredCustomers.map((customer) => (
          <Pressable
            key={customer.id_pelanggan}
            style={styles.customerCard}
            onPress={() => {
              setSelected(customer);
              setEditing(false);
              setError('');
            }}
            accessibilityRole="button"
            accessibilityLabel={`Lihat data ${customer.nama_pelanggan}`}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {customer.nama_pelanggan.trim().slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.productInfo}>
              <Text style={styles.productName}>{customer.nama_pelanggan}</Text>
              <Text style={styles.productMeta}>
                {customer.no_telepon || 'Nomor telepon belum diisi'}
              </Text>
            </View>
            <Text style={styles.check}>›</Text>
          </Pressable>
        ))}
        {filteredCustomers.length === 0 && (
          <Text style={styles.empty}>
            {customers.length ? 'Pelanggan tidak ditemukan.' : 'Belum ada pelanggan. Tambahkan pelanggan pertama.'}
          </Text>
        )}
      </ScrollView>

      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={closeDetails}>
        <View style={styles.modalShade}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.subheading}>{editing ? 'Ubah pelanggan' : 'Detail pelanggan'}</Text>
              <Pressable
                onPress={closeDetails}
                accessibilityRole="button"
                accessibilityLabel="Tutup detail pelanggan"
                disabled={saving}
              >
                <Text style={styles.modalClose}>×</Text>
              </Pressable>
            </View>

            {editing ? (
              <>
                <Text style={styles.label}>Nama lengkap *</Text>
                <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Nama pelanggan" />

                <Text style={[styles.label, styles.passwordLabel]}>Nomor telepon <Text style={{ color: '#c4473a' }}>*</Text></Text>
                <TextInput
                  value={phone}
                  onChangeText={(value) => setPhone(value.replace(/[^0-9+]/g, '').slice(0, 16))}
                  keyboardType="phone-pad"
                  style={styles.input}
                  placeholder="08xxxxxxxxxx / +628xxxxxxxxxx"
                />

                <Text style={[styles.label, styles.passwordLabel]}>Alamat</Text>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  style={styles.input}
                  placeholder="Alamat pelanggan"
                />

                {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}
                <AppButton
                  title={saving ? 'Menyimpan…' : 'Simpan perubahan'}
                  onPress={() => void saveChanges()}
                  disabled={saving || !name.trim()}
                />
              </>
            ) : (
              <>
                <Text style={styles.productName}>{selected?.nama_pelanggan}</Text>
                <Text style={styles.productMeta}>Telepon</Text>
                <Text style={styles.productName}>{selected?.no_telepon || 'Belum diisi'}</Text>
                <Text style={styles.productMeta}>Alamat</Text>
                <Text style={styles.productName}>{selected?.alamat || 'Belum diisi'}</Text>
                <View style={{ height: 16 }} />
                <AppButton title="Ubah data pelanggan" onPress={startEditing} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
