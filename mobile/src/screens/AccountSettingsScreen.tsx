import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import type { User } from '../api';
import { changeOwnPassword, updateOwnEmail } from '../api';
import PasswordVisibilityIcon from '../components/PasswordVisibilityIcon';

type Props = { user: User; loading: boolean; onReload: () => void; onUserUpdated: (user: User) => void };

export default function AccountSettingsScreen({ user, loading, onReload, onUserUpdated }: Props) {
  const [email, setEmail] = useState(user.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState({ current: false, new: false, confirm: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [emailExpanded, setEmailExpanded] = useState(false);
  const [passwordExpanded, setPasswordExpanded] = useState(false);

  const saveEmail = async () => {
    setBusy(true); setError(''); setSuccess('');
    try {
      const updated = await updateOwnEmail(email.trim().toLowerCase());
      onUserUpdated(updated); setEmail(updated.email ?? '');
      setSuccess('Email pemulihan berhasil disimpan.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Email gagal disimpan.'); }
    finally { setBusy(false); }
  };

  const savePassword = async () => {
    setBusy(true); setError(''); setSuccess('');
    if (newPassword !== confirmPassword) { setError('Konfirmasi kata sandi baru tidak sama.'); setBusy(false); return; }
    try {
      const updated = await changeOwnPassword(currentPassword, newPassword);
      onUserUpdated(updated);
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setSuccess('Kata sandi berhasil diganti.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Kata sandi gagal diganti.'); }
    finally { setBusy(false); }
  };

  const field = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    secureTextEntry = false,
    keyboardType: 'default' | 'email-address' = 'default',
    visible = false,
    onToggle?: () => void,
  ) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: '#3b483e', fontWeight: '700', fontSize: 13, marginBottom: 7 }}>{label}</Text>
      <View style={secureTextEntry ? { position: 'relative', justifyContent: 'center' } : undefined}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry && !visible}
          keyboardType={keyboardType}
          autoCapitalize={secureTextEntry || keyboardType === 'email-address' ? 'none' : 'sentences'}
          autoCorrect={false}
          maxLength={secureTextEntry ? 128 : 254}
          style={{ minHeight: 46, borderWidth: 1, borderColor: '#dfe3d8', borderRadius: 10, paddingHorizontal: 12, paddingRight: secureTextEntry ? 52 : 12, color: '#202820', backgroundColor: '#fff' }}
        />
        {secureTextEntry && onToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Sembunyikan password' : 'Lihat password'}
            onPress={onToggle}
            style={{ position: 'absolute', right: 4, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}
          >
            <PasswordVisibilityIcon hidden={!visible} />
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onReload} tintColor="#245c50" />}
    >
      <Text style={{ color: '#202820', fontSize: 23, fontWeight: '700', marginBottom: 4 }}>Pengaturan Akun</Text>
      <Text style={{ color: '#79827c', fontSize: 13, marginBottom: 18 }}>{user.nama_lengkap} · {user.username}</Text>
      <Pressable onPress={() => setEmailExpanded((value) => !value)} style={{ padding: 15, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff', marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={{ fontSize: 16, color: '#202820', fontWeight: '700' }}>Email pemulihan</Text>
          <Text numberOfLines={1} style={{ color: '#79827c', fontSize: 13, marginTop: 4 }}>{user.email || 'Belum ada email pemulihan'}</Text>
        </View>
        <Text style={{ color: '#176b78', fontSize: 22, fontWeight: '500' }}>{emailExpanded ? '−' : '+'}</Text>
      </Pressable>
      {emailExpanded && <View style={{ padding: 16, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff', marginBottom: 14 }}>
        <Text style={{ color: '#79827c', fontSize: 12, lineHeight: 18, marginBottom: 14 }}>Email ini digunakan untuk menerima tautan verifikasi saat Anda meminta reset kata sandi.</Text>
        {field('Email', email, setEmail, false, 'email-address')}
        <Pressable disabled={busy} onPress={() => Alert.alert('Perbarui email pemulihan?', 'Email ini akan digunakan untuk proses pemulihan kata sandi.', [{ text: 'Batal', style: 'cancel' }, { text: 'Ya, simpan', onPress: () => void saveEmail() }])} style={{ backgroundColor: '#245c50', borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{busy ? 'Menyimpan…' : 'Simpan email'}</Text>
        </Pressable>
      </View>}
      <Pressable onPress={() => setPasswordExpanded((value) => !value)} style={{ padding: 15, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff', marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={{ fontSize: 16, color: '#202820', fontWeight: '700' }}>Ubah kata sandi</Text>
          <Text style={{ color: '#79827c', fontSize: 12, marginTop: 4 }}>Perbarui kata sandi akun Anda</Text>
        </View>
        <Text style={{ color: '#176b78', fontSize: 22, fontWeight: '500' }}>{passwordExpanded ? '−' : '+'}</Text>
      </Pressable>
      {passwordExpanded && <View style={{ padding: 16, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff', marginBottom: 14 }}>
        <Text style={{ color: '#79827c', fontSize: 12, lineHeight: 18, marginBottom: 14 }}>Kata sandi baru harus terdiri dari 8–128 karakter.</Text>
        {field('Kata sandi saat ini', currentPassword, setCurrentPassword, true, 'default', visiblePasswords.current, () => setVisiblePasswords((current) => ({ ...current, current: !current.current })))}
        {field('Kata sandi baru', newPassword, setNewPassword, true, 'default', visiblePasswords.new, () => setVisiblePasswords((current) => ({ ...current, new: !current.new })))}
        {field('Konfirmasi kata sandi baru', confirmPassword, setConfirmPassword, true, 'default', visiblePasswords.confirm, () => setVisiblePasswords((current) => ({ ...current, confirm: !current.confirm })))}
        <Pressable disabled={busy} onPress={() => Alert.alert('Ubah kata sandi?', 'Pastikan kata sandi baru sudah benar. Sesi lama akan diperbarui setelah berhasil.', [{ text: 'Batal', style: 'cancel' }, { text: 'Ya, ubah', onPress: () => void savePassword() }])} style={{ backgroundColor: '#245c50', borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{busy ? 'Memperbarui…' : 'Ubah kata sandi'}</Text>
        </Pressable>
      </View>}
      {!!error && <Text accessibilityRole="alert" style={{ color: '#a14031', fontSize: 13, marginTop: 14 }}>{error}</Text>}
      {!!success && <Text accessibilityRole="alert" style={{ color: '#28734f', fontSize: 13, marginTop: 14 }}>{success}</Text>}
    </ScrollView>
  );
}
