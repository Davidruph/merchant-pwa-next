export type OrderStatus =
  | "awaiting_payment"
  | "processing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed";

export interface OrderItem {
  description: string;
  quantity: number;
  unitPrice: number;
}
export interface Customer {
  id: string;
  name: string;
  phone: string;
  orderCount: number;
  totalSpent: number;
}
export interface Order {
  id: string;
  number: string;
  customer: Customer;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  fulfilment: "delivery" | "pickup";
  address?: string;
  createdAt: string;
  updatedAt: string;
  simulated: boolean;
  history: { status: string; created_at: string }[];
}


export interface Business { id: string; name: string; phone: string; sells: string; }
export interface Expense { id: string; description: string; category: string; amount_kobo: number; spent_on: string; }
export interface Payment { id: string; order_id: string; amount_kobo: number; status: string; created_at: string; }
export interface Notification { id: string; message: string; created_at: string; }
export interface Member { user_id: string; role: string; }
export interface Invitation { id: string; email: string; role: string; expires_at: string; }
export interface Preferences { notifications: boolean; payment_alerts: boolean; order_updates: boolean; timezone: 'Africa/Lagos' | 'UTC'; }
export interface MerchantData {
 businesses: {id:string;name:string}[]; pendingInvitations: {id:string;business_name:string;role:string}[];
 business: Business; email: string; userId: string; role: string; view: string; page: number; count: number; query: string; status: string;
 attentionOrders: Order[]; orders: Order[]; customers: Customer[]; order: Order | null; customer: Customer | null; expenses: Expense[];
 paymentHistory: {event:string;created_at:string}[];
 payments: Payment[]; notifications: Notification[]; members: Member[]; invitations: Invitation[];
 preferences: Preferences; stats: { revenue: number; paid_count: number; order_count: number; simulated_total: number };
}
