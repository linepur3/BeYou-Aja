import { Alert, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { getIndonesianPhoneError } from '../utils/phone';
import AppButton from './AppButton';
import { styles } from '../theme/styles';

type CustomerFormModalProps = {
  visible: boolean;
  name: string;
  phone: string;
  address: string;
  saving: boolean;
  editableDraft: boolean;
  onClose: () => void;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onSave: () => void;
};

export default function CustomerFormModal({
  visible,
  name,
  phone,
  address,
  saving,
  editableDraft,
  onClose,
  onNameChange,
  onPhoneChange,
  onAddressChange,
  onSave,
}: CustomerFormModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalShade}>
        <View style={styles.modalCard}>
          <View style={styles.modalTop}>
            <Text style={styles.subheading}>Pelanggan baru</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup dialog">
              <Text style={styles.modalClose}>×</Text>
            </Pressable>
          </View>
          <Text style={styles.label}>Nama lengkap *</Text>
          <TextInput accessibilityLabel="Nama pelanggan" value={name} onChangeText={onNameChange} style={styles.input} placeholder="Nama pelanggan" />
          <Text style={[styles.label, styles.passwordLabel]}>Nomor telepon <Text style={{ color: '#c4473a' }}>*</Text></Text>
          <TextInput
            accessibilityLabel="Nomor telepon pelanggan"
            value={phone}
            onChangeText={(value) => onPhoneChange(value.replace(/[^0-9+]/g, '').slice(0, 16))}
            keyboardType="phone-pad"
            style={styles.input}
            placeholder="08xxxxxxxxxx / +628xxxxxxxxxx"
          />
          <Text style={[styles.label, styles.passwordLabel]}>Alamat</Text>
          <TextInput accessibilityLabel="Alamat pelanggan" value={address} onChangeText={onAddressChange} style={styles.input} placeholder="Alamat pelanggan (opsional)" />
          {!editableDraft && <Text style={styles.muted}>Pelanggan akan dibuat dan bisa dipilih di draft baru.</Text>}
          <AppButton title={saving ? 'Menyimpan…' : 'Simpan pelanggan'} onPress={() => {
            const phoneError = getIndonesianPhoneError(phone); if (phoneError) { Alert.alert('Periksa nomor telepon', phoneError); return; }
            Alert.alert('Simpan pelanggan?', 'Pastikan nama, nomor telepon, dan alamat sudah benar.', [{ text: 'Periksa kembali', style: 'cancel' }, { text: 'Ya, simpan', onPress: onSave }]);
          }} disabled={saving || !name.trim() || !phone.trim()} />
        </View>
      </View>
    </Modal>
  );
}
