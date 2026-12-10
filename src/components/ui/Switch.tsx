interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}

/** 32 switch row; the whole row is the hit target. Track 32×20, thumb 12. */
export function Switch({ label, checked, onChange, hint, disabled }: SwitchProps) {
  return (
    <label className="switch-row" title={hint ?? label}>
      <span className="switch-label">{label}</span>
      <input
        type="checkbox"
        role="switch"
        className="switch-input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
    </label>
  );
}
