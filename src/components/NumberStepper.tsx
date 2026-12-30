import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  helper?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
}

export function NumberStepper({
  id,
  label,
  value,
  onChange,
  helper,
  disabled = false,
  min = 0,
  max = 99999,
}: NumberStepperProps) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.floor(n)));

  const handleInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits === '') {
      onChange(0);
      return;
    }
    onChange(clamp(parseInt(digits, 10)));
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={`block text-sm font-medium ${disabled ? 'text-slate-400' : 'text-slate-800'}`}
      >
        {label}
      </label>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          disabled={disabled || value <= min}
          aria-label={`Diminuir ${label}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          disabled={disabled}
          className="input-field tabular-nums text-center text-lg font-semibold"
        />
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          disabled={disabled || value >= max}
          aria-label={`Aumentar ${label}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {helper && (
        <p className={`text-xs leading-relaxed ${disabled ? 'text-slate-400' : 'text-slate-500'}`}>
          {helper}
        </p>
      )}
    </div>
  );
}
