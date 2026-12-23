import { View } from 'react-native';

export default function PasswordVisibilityIcon({ hidden }: { hidden: boolean }) {
  return (
    <View style={{ width: 21, height: 16, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{
        width: 18,
        height: 12,
        borderWidth: 1.6,
        borderColor: '#245c50',
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <View style={{
          width: 5,
          height: 5,
          borderWidth: 1.4,
          borderColor: '#245c50',
          borderRadius: 3,
          backgroundColor: '#245c50',
        }} />
      </View>
      {hidden && <View style={{
        position: 'absolute',
        width: 23,
        height: 1.6,
        backgroundColor: '#245c50',
        transform: [{ rotate: '45deg' }],
      }} />}
    </View>
  );
}
