import type { HealthLevel } from '../lib/types';

interface HealthBadgeProps {
  level: HealthLevel;
  label: string;
  size?: 'sm' | 'md';
}

const STYLE_MAP: Record<HealthLevel, { wrap: string; dot: string }> = {
  green: {
    wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  yellow: {
    wrap: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  red: {
    wrap: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
  },
};

export function HealthBadge({ level, label, size = 'sm' }: HealthBadgeProps) {
  const styles = STYLE_MAP[level];
  const sizeClass =
    size === 'md' ? 'px-3 py-1.5 text-sm gap-2' : 'px-2.5 py-1 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium whitespace-nowrap ${styles.wrap} ${sizeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
