import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import type { User } from '../api';
import { changeOwnPassword, updateOwnEmail } from '../api';

type Props = { user: User; onUserUpdated: (user: User) => void };

export default function AccountSettingsScreen({ user, onUserUpdated }: Props) {
  const [email, setEmail] = useState(user.email ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  const field = (label: string, value: string, onChangeText: (value: string) => void, secureTextEntry = false, keyboardType: 'default' | 'email-address' = 'default') => (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: '#3b483e', fontWeight: '700', fontSize: 13, marginBottom: 7 }}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry} keyboardType={keyboardType} autoCapitalize={secureTextEntry || keyboardType === 'email-address' ? 'none' : 'sentences'} autoCorrect={false} maxLength={secureTextEntry ? 128 : 254} style={{ minHeight: 46, borderWidth: 1, borderColor: '#dfe3d8', borderRadius: 10, paddingHorizontal: 12, color: '#202820', backgroundColor: '#fff' }} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28 }}>
      <Text style={{ color: '#202820', fontSize: 23, fontWeight: '700', marginBottom: 4 }}>Pengaturan Akun</Text>
      <Text style={{ color: '#79827c', fontSize: 13, marginBottom: 18 }}>{user.nama_lengkap} · {user.username}</Text>
      <View style={{ padding: 16, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff', marginBottom: 15 }}>
        <Text style={{ fontSize: 17, color: '#202820', fontWeight: '700', marginBottom: 6 }}>Email pemulihan</Text>
        <Text style={{ color: '#79827c', fontSize: 12, lineHeight: 18, marginBottom: 14 }}>Alamat ini disimpan sebagai kontak pemulihan akun. Aplikasi tidak mengirim tautan reset otomatis.</Text>
        {field('Email', email, setEmail, false, 'email-address')}
        <Pressable disabled={busy} onPress={() => void saveEmail()} style={{ backgroundColor: '#245c50', borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{busy ? 'Menyimpan…' : 'Simpan email'}</Text>
        </Pressable>
      </View>
      <View style={{ padding: 16, borderRadius: 14, borderWidth: 1, borderColor: '#e6e8df', backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 17, color: '#202820', fontWeight: '700', marginBottom: 6 }}>Ubah kata sandi</Text>
        <Text style={{ color: '#79827c', fontSize: 12, lineHeight: 18, marginBottom: 14 }}>Kata sandi baru harus terdiri dari 8–128 karakter.</Text>
        {field('Kata sandi saat ini', currentPassword, setCurrentPassword, true)}
        {field('Kata sandi baru', newPassword, setNewPassword, true)}
        {field('Konfirmasi kata sandi baru', confirmPassword, setConfirmPassword, true)}
        <Pressable disabled={busy} onPress={() => void savePassword()} style={{ backgroundColor: '#245c50', borderRadius: 10, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>{busy ? 'Memperbarui…' : 'Ubah kata sandi'}</Text>
        </Pressable>
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: '#a14031', fontSize: 13, marginTop: 14 }}>{error}</Text>}
      {!!success && <Text accessibilityRole="alert" style={{ color: '#28734f', fontSize: 13, marginTop: 14 }}>{success}</Text>}
    </ScrollView>
  );
}
