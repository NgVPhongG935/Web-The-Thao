export interface CustomerPromo {
  id: string;
  email: string;
  userId: string;
  code: string;
  percent: number;
  title: string;
  body: string;
  used: boolean;
  sentAt: string;
  usedAt: string;
}
