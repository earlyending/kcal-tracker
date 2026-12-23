import { Flag, Landmark, ReceiptText } from 'lucide-react';

export type Tab = 'spending' | 'budget' | 'capital';
export const TABS = [
  { value: 'spending', title: 'Траты', icon: ReceiptText },
  { value: 'budget', title: 'Бюджет', icon: Flag },
  { value: 'capital', title: 'Капитал', icon: Landmark },
] as const;
