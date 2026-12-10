export type Stats = {
  revenue: number;
  currency: string;
  orderCount: number;
  activeMonths: number;
  averageOrderValue: number;
  bestMonth: { label: string; revenue: number };
  topProduct: { label: string; revenue: number };
  busiestDay: { label: string; orders: number };
  growthMoment: { label: string; changePct: number };
  pattern: string;
  personality: string;
  months: { label: string; revenue: number; orders: number }[];
  aiStory?: {
    personality: string;
    cards: { title: string; body: string }[];
    closing: string;
  };
  aiGenerated?: boolean | null;
};
