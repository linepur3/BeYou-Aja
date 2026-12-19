import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { requestPasswordReset } from '../api';
import AppButton from '../components/AppButton';
import { styles } from '../theme/styles';

type LoginScreenProps = {
  username: string;
  password: string;
  error: string;
  pending: boolean;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
};

export default function LoginScreen({
  username,
  password,
  error,
  pending,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
}: LoginScreenProps) {
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [requesting, setRequesting] = useState(false);
  const submitForgot = async () => {
    setNotice('');
    setRequesting(true);
    try { await requestPasswordReset(email.trim()); setNotice('Jika email akun terdaftar, cek Inbox dan Spam. Tautan berlaku 15 menit; buka dari Gmail untuk membuat kata sandi baru.'); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Email pemulihan gagal dikirim.'); }
    finally { setRequesting(false); }
  };

  return (
    <SafeAreaView style={styles.loginPage} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.loginWrap}>
        <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Text style={styles.brandLetter}>B</Text></View>
          <Text style={styles.kicker}>BEYOU SPG</Text>
          <Text style={styles.loginTitle}>{forgotMode ? 'Lupa kata sandi' : 'Masuk'}</Text>

          <View style={styles.loginCard}>
            {forgotMode ? <>
            <Text style={styles.label}>Email akun</Text>
            <TextInput accessibilityLabel="Email akun" autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} placeholder="nama@email.com" style={styles.input} />
            {!!notice && <Text style={styles.muted} accessibilityRole="alert">{notice}</Text>}
            <AppButton title={requesting ? 'Mengirim…' : 'Kirim tautan reset'} onPress={() => void submitForgot()} disabled={requesting || !email.includes('@')} />
            <Pressable accessibilityRole="button" onPress={() => { setForgotMode(false); setNotice(''); }} style={styles.forgotLink}><Text style={styles.forgotText}>Kembali ke login</Text></Pressable>
            </> : <>
            <Text style={styles.label}>Username atau email</Text>
            <TextInput
              accessibilityLabel="Username atau email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect={false}
              value={username}
              onChangeText={onUsernameChange}
              placeholder="Username atau email"
              style={styles.input}
              returnKeyType="next"
            />

            <Text style={[styles.label, styles.passwordLabel]}>Kata sandi</Text>
            <TextInput
              accessibilityLabel="Kata sandi"
              autoComplete="current-password"
              secureTextEntry
              value={password}
              onChangeText={onPasswordChange}
              placeholder="Kata sandi"
              style={styles.input}
              onSubmitEditing={onSubmit}
            />

            {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}
            <AppButton
              title={pending ? 'Menghubungkan…' : 'Masuk'}
              onPress={onSubmit}
              disabled={pending || !username.trim() || !password}
            />
            <Pressable accessibilityRole="button" onPress={() => { setForgotMode(true); setNotice(''); }} style={styles.forgotLink}>
              <Text style={styles.forgotText}>Lupa kata sandi?</Text>
            </Pressable>
            </>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
