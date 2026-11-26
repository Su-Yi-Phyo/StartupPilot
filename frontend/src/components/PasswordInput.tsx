import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from './ui/input';

export function PasswordInput({ visibilityLabel = 'password', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { visibilityLabel?: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="password-input-wrapper">
    <Input {...props} type={visible ? 'text' : 'password'} />
    <button type="button" className="password-visibility" disabled={props.disabled} aria-label={`${visible ? 'Hide' : 'Show'} ${visibilityLabel}`} aria-pressed={visible} aria-controls={props.id} onClick={() => setVisible(value => !value)}>
      {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
    </button>
  </div>;
}
