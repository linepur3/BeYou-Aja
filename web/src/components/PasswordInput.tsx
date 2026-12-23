import { useState, type InputHTMLAttributes } from 'react';
import Icon from './Icon';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export default function PasswordInput(props: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="password-input-control">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        className="password-visibility-toggle"
        type="button"
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon name={visible ? 'eye-off' : 'eye'} size={17} />
      </button>
    </span>
  );
}
