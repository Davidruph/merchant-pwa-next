import type {Order} from './types';
export function receivedAmount(order:Order) {
 return order.received ?? (order.paymentStatus==='paid'&&!order.simulated?order.total:0);
}
export function balanceDue(order:Order) {
 return Math.max(0,order.total-receivedAmount(order));
}
