import { Sun, Sunset, Moon } from 'lucide-react';

export const SHIFT_META = {
  morning: { id: 'morning', label: 'Morning', icon: Sun, color: 'text-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/5' },
  evening: { id: 'evening', label: 'Evening', icon: Sunset, color: 'text-orange-400', border: 'border-orange-500/30', bg: 'bg-orange-500/5' },
  night: { id: 'night', label: 'Night', icon: Moon, color: 'text-indigo-400', border: 'border-indigo-500/30', bg: 'bg-indigo-500/5' },
};

export const SHIFT_ORDER = ['morning', 'evening', 'night'];

export const STATUS_OPTIONS = ['scheduled', 'in_progress', 'completed', 'missed', 'cancelled'];

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const utcFmt = (opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts });

export function fmtDate(d) {
  return utcFmt({ month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${d}T00:00:00Z`));
}

export function fmtDateShort(d) {
  return utcFmt({ weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${d}T00:00:00Z`));
}

export function fmtMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return utcFmt({ month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, 1)));
}
