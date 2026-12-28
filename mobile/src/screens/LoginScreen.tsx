import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import AppButton from '../components/AppButton';
import PasswordVisibilityIcon from '../components/PasswordVisibilityIcon';
import { styles } from '../theme/styles';

type LoginScreenProps = {
  username: string;
  password: string;
  error: string;
  pending: boolean;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onForgotPassword: () => void;
};

export default function LoginScreen({
  username,
  password,
  error,
  pending,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
  onForgotPassword,
}: LoginScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <SafeAreaView style={styles.loginPage} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.loginWrap}>
        <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Text style={styles.brandLetter}>B</Text></View>
          <Text style={styles.kicker}>BEYOU SPG</Text>
          <Text style={styles.loginTitle}>Masuk</Text>

          <View style={styles.loginCard}>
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
            <View style={styles.passwordInputWrap}>
              <TextInput
                accessibilityLabel="Kata sandi"
                autoComplete="current-password"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={onPasswordChange}
                placeholder="Kata sandi"
                style={[styles.input, styles.passwordInput]}
                onSubmitEditing={onSubmit}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Lihat password'} onPress={() => setShowPassword((shown) => !shown)} style={styles.passwordVisibilityButton}>
                <PasswordVisibilityIcon hidden={!showPassword} />
              </Pressable>
            </View>

            {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}
            <Pressable onPress={onForgotPassword} style={styles.forgotLink} accessibilityRole="button"><Text style={styles.forgotText}>Lupa kata sandi?</Text></Pressable>
            <AppButton
              title={pending ? 'Menghubungkan…' : 'Masuk'}
              onPress={onSubmit}
              disabled={pending || !username.trim() || !password}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
