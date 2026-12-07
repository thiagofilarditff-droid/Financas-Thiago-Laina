// Small stroke icons for the panel (24×24, currentColor). Decorative: always next to a text label.
import type { ReactNode } from 'react';

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

export const WalletIcon = () => (
  <Icon><path d="M3 7a2 2 0 0 1 2-2h12v4" /><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M16 13.5h2" /></Icon>
);
export const TrendUpIcon = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></Icon>
);
export const TrendDownIcon = ({ size }: { size?: number }) => (
  <Icon size={size}><path d="M3 7l6 6 4-4 8 8" /><path d="M15 17h6v-6" /></Icon>
);
export const CardIcon = () => (
  <Icon><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 10h19M6.5 15h4" /></Icon>
);
export const BarsIcon = () => (
  <Icon><path d="M5 20v-6M10 20V8M15 20v-9M20 20V4" /></Icon>
);
export const ShapesIcon = () => (
  <Icon><circle cx="7" cy="7" r="3.2" /><circle cx="17" cy="7" r="3.2" /><circle cx="7" cy="17" r="3.2" /><circle cx="17" cy="17" r="3.2" /></Icon>
);
export const CalendarIcon = () => (
  <Icon size={16}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Icon>
);
export const PlusIcon = () => (
  <Icon size={16}><path d="M12 5v14M5 12h14" /></Icon>
);
export const ChevronIcon = ({ open }: { open: boolean }) => (
  <Icon size={16}><path d={open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} /></Icon>
);
export const CheckListIcon = () => (
  <Icon><path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9" /></Icon>
);
export const PayslipIcon = () => (
  <Icon><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></Icon>
);
