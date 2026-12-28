import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import PasswordVisibilityIcon from '../components/PasswordVisibilityIcon';
import { styles } from '../theme/styles';

type Props = { mode: 'forgot' | 'reset'; token?: string; pending: boolean; error: string; notice: string; onBack: () => void; onRequest: (email: string) => void; onReset: (password: string) => void };
export default function PasswordRecoveryScreen({ mode, token, pending, error, notice, onBack, onRequest, onReset }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const isReset = mode === 'reset';
  const submit = () => {
    if (isReset) {
      if (password.length < 8) return;
      if (password !== confirm) return;
      onReset(password);
    } else onRequest(email.trim());
  };
  return <SafeAreaView style={styles.loginPage} edges={['top','bottom']}>
    <StatusBar barStyle="dark-content" />
    <KeyboardAvoidingView style={styles.loginWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} style={styles.recoveryBack}><Text style={styles.forgotText}>‹  Kembali ke Login</Text></Pressable>
        <View style={styles.brandMark}><Text style={styles.brandLetter}>B</Text></View>
        <Text style={styles.kicker}>BEYOU • SPG</Text>
        <Text style={styles.loginTitle}>{isReset ? 'Buat kata sandi baru' : 'Lupa kata sandi?'}</Text>
        <Text style={styles.muted}>{isReset ? 'Gunakan kata sandi baru untuk mengamankan akunmu.' : 'Masukkan email yang terdaftar. Kami akan mengirim tautan untuk mengatur ulang kata sandi.'}</Text>
        <View style={styles.loginCard}>
          {!isReset ? <><Text style={styles.label}>Email terdaftar</Text><TextInput accessibilityLabel="Email terdaftar" value={email} onChangeText={setEmail} placeholder="nama@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={styles.input} /></> : <><Text style={styles.label}>Kata sandi baru</Text><View style={styles.passwordInputWrap}><TextInput value={password} onChangeText={setPassword} placeholder="Minimal 8 karakter" secureTextEntry={!showPassword} style={[styles.input,styles.passwordInput]} autoCapitalize="none"/><Pressable onPress={()=>setShowPassword(v=>!v)} style={styles.passwordVisibilityButton}><PasswordVisibilityIcon hidden={!showPassword}/></Pressable></View><Text style={[styles.label,styles.passwordLabel]}>Konfirmasi kata sandi</Text><TextInput value={confirm} onChangeText={setConfirm} placeholder="Ulangi kata sandi baru" secureTextEntry={!showPassword} style={styles.input}/></>}
          {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}
          {!!notice && <Text style={styles.recoveryNotice}>{notice}</Text>}
          <AppButton title={pending ? 'Memproses…' : isReset ? 'Simpan kata sandi' : 'Kirim tautan reset'} onPress={submit} disabled={pending || (isReset ? !token || password.length < 8 || password !== confirm : !/^\S+@\S+\.\S+$/.test(email.trim()))}/>
        </View>
        {isReset && !token ? <Text style={styles.errorText}>Token reset tidak ditemukan. Minta tautan reset yang baru.</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
