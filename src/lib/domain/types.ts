export type OrderStatus =
  | "awaiting_payment"
  | "processing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "pending" | "paid" | "failed";

export interface OrderItem {
  clientKey?:string;
  id?: string;
  imagePath?: string;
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
  outstanding?: number;
  overdue?: number;
}
export interface Order {
  openingDebt?: boolean;
  received?: number;
  creditAllowed?: boolean;
  dueOn?: string;
  receipts?: {id:string;amount_kobo:number;provider:string;paid_at:string|null;recorded_by:string|null;note:string|null}[];
  customerPaymentFee?:number;
  paymentMethod?: "cash"|"bank_transfer";
  revision: number;
  paidAt?: string;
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
export interface Payment { provider?:string; id: string; order_id: string; amount_kobo: number; status: string; created_at: string; }
export interface Notification { id: string; message: string; created_at: string; }
export interface Member { user_id: string; role: string; name: string | null; }
export interface Invitation { name: string | null; id: string; email: string; role: string; expires_at: string; }
export interface Preferences { notifications: boolean; payment_alerts: boolean; order_updates: boolean; timezone: 'Africa/Lagos' | 'UTC'; }
export interface BusinessAnalytics {
 days: number; from: string; to: string; timezone: string;
 summary: { order_count: number; order_value: number; average_order_value: number; delivered_count: number; cancelled_count: number; uncollected_value: number; customers_ordering: number; revenue: number; simulated_payments: number; expenses: number; new_customers: number };
 previous: { order_count: number; order_value: number; revenue: number; expenses: number };
 trend: { date: string; orders: number; order_value: number }[];
 products: { name: string; quantity: number; order_value: number }[];
 categories: { name: string; amount: number }[];
 statuses: { status: OrderStatus; count: number }[];
}
export interface AuditEvent { id:string; actor_id:string|null; actor_name:string; action:string; resource:string; resource_id:string; order_id:string|null; metadata:Record<string,unknown>; created_at:string; }
export interface MerchantData {
 receiptBank?: {bank_name:string;account_name:string;account_number:string}|null;
 debtSummary?: {outstanding:number;overdue:number;customers:number};
 paymentIntent?: "record"|"link";
  paymentMode?: "test"|"live"|"unconfigured";
 audit: AuditEvent[];
 analytics: BusinessAnalytics | null;
 businesses: {id:string;name:string}[]; pendingInvitations: {id:string;business_name:string;role:string}[];
 business: Business; email: string; userId: string; role: string; view: string; page: number; count: number; query: string; status: string;
 attentionOrders: Order[]; orders: Order[]; customers: Customer[]; order: Order | null; customer: Customer | null; expenses: Expense[];
 paymentHistory: {event:string;created_at:string}[];
 payments: Payment[]; notifications: Notification[]; members: Member[]; invitations: Invitation[];
 preferences: Preferences; stats: { revenue: number; paid_count: number; order_count: number; simulated_total: number };
}
