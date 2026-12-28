import LineIcon from './LineIcon';

export default function PasswordVisibilityIcon({ hidden }: { hidden: boolean }) {
  return <LineIcon name={hidden ? 'eye-slash' : 'eye'} size={23} color="#245c50" />;
}
