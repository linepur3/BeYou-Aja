import { Modal, Pressable, Text, TextInput, View } from 'react-native';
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
          <Text style={[styles.label, styles.passwordLabel]}>Nomor telepon</Text>
          <TextInput
            accessibilityLabel="Nomor telepon pelanggan"
            value={phone}
            onChangeText={(value) => onPhoneChange(value.replace(/\D/g, ''))}
            keyboardType="phone-pad"
            style={styles.input}
            placeholder="08…"
          />
          <Text style={[styles.label, styles.passwordLabel]}>Alamat</Text>
          <TextInput accessibilityLabel="Alamat pelanggan" value={address} onChangeText={onAddressChange} style={styles.input} placeholder="Alamat pelanggan (opsional)" />
          {!editableDraft && <Text style={styles.muted}>Pelanggan akan dibuat dan bisa dipilih di draft baru.</Text>}
          <AppButton title={saving ? 'Menyimpan…' : 'Simpan pelanggan'} onPress={onSave} disabled={saving || !name.trim()} />
        </View>
      </View>
    </Modal>
  );
}
