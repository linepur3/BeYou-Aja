import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import PasswordVisibilityIcon from '../components/PasswordVisibilityIcon';
import { styles } from '../theme/styles';

type Props = {
  mode: 'forgot' | 'reset';
  email: string;
  token?: string;
  devOtp?: string;
  pending: boolean;
  error: string;
  notice: string;
  onBack: () => void;
  onRequest: (email: string) => void;
  onReset: (params: { otp?: string; password: string }) => void;
};

export default function PasswordRecoveryScreen({
  mode,
  email: initialEmail,
  token,
  devOtp,
  pending,
  error,
  notice,
  onBack,
  onRequest,
  onReset,
}: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState(devOtp ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const isReset = mode === 'reset';
  const needsOtp = isReset && !token;
  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const otpValid = !needsOtp || /^\d{6}$/.test(otp.trim());
  const passwordsValid = password.length >= 8 && password.length <= 128 && password === confirm;

  const submit = () => {
    if (pending) return;
    if (isReset) {
      if (!otpValid || !passwordsValid) return;
      onReset({ otp: needsOtp ? otp.trim() : undefined, password });
    } else if (emailValid) {
      onRequest(email.trim());
    }
  };

  return (
    <SafeAreaView style={styles.loginPage} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={styles.loginWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
          <Pressable onPress={onBack} style={styles.recoveryBack} accessibilityRole="button">
            <Text style={styles.forgotText}>‹  Kembali ke Login</Text>
          </Pressable>
          <View style={styles.brandMark}><Text style={styles.brandLetter}>B</Text></View>
          <Text style={styles.kicker}>BEYOU • SPG</Text>
          <Text style={styles.loginTitle}>{isReset ? 'Verifikasi & kata sandi baru' : 'Lupa kata sandi?'}</Text>
          <Text style={styles.muted}>
            {isReset
              ? (needsOtp
                ? `Masukkan kode OTP 6 digit yang dikirim ke ${initialEmail || email || 'email Anda'} beserta kata sandi baru.`
                : 'Gunakan kata sandi baru untuk mengamankan akunmu.')
              : 'Masukkan email yang terdaftar. Kami akan mengirim kode OTP 6 digit ke Gmail Anda.'}
          </Text>

          <View style={styles.loginCard}>
            {!isReset ? (
              <>
                <Text style={styles.label}>Email terdaftar</Text>
                <TextInput
                  accessibilityLabel="Email terdaftar"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="nama@email.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
              </>
            ) : (
              <>
                {needsOtp && (
                  <>
                    <Text style={styles.label}>Kode OTP (6 digit)</Text>
                    <TextInput
                      accessibilityLabel="Kode OTP"
                      value={otp}
                      onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      keyboardType="number-pad"
                      maxLength={6}
                      style={[styles.input, styles.otpInput]}
                    />
                  </>
                )}

                <Text style={[styles.label, needsOtp ? styles.passwordLabel : undefined]}>Kata sandi baru</Text>
                <View style={styles.passwordInputWrap}>
                  <TextInput
                    accessibilityLabel="Kata sandi baru"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Minimal 8 karakter"
                    secureTextEntry={!showPassword}
                    style={[styles.input, styles.passwordInput]}
                    autoCapitalize="none"
                  />
                  <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.passwordVisibilityButton}>
                    <PasswordVisibilityIcon hidden={!showPassword} />
                  </Pressable>
                </View>

                <Text style={[styles.label, styles.passwordLabel]}>Konfirmasi kata sandi</Text>
                <TextInput
                  accessibilityLabel="Konfirmasi kata sandi"
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="Ulangi kata sandi baru"
                  secureTextEntry={!showPassword}
                  style={styles.input}
                  autoCapitalize="none"
                />
              </>
            )}

            {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}
            {!!notice && <Text style={styles.recoveryNotice}>{notice}</Text>}

            <AppButton
              title={pending ? 'Memproses…' : isReset ? 'Simpan kata sandi' : 'Kirim kode verifikasi'}
              onPress={submit}
              disabled={pending || (isReset ? !otpValid || !passwordsValid : !emailValid)}
            />

            {needsOtp && !pending && (
              <Pressable
                onPress={() => onRequest((initialEmail || email).trim())}
                style={styles.forgotLink}
                accessibilityRole="button"
              >
                <Text style={styles.forgotText}>Kirim ulang kode OTP</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
