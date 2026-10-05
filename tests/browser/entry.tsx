import Operations from '../../src/components/fulfilment/Operations';
import RiderView from '../../src/components/fulfilment/RiderView';
import {batch,summary,dispatch,delivery,riderId} from './fulfilment-fixture';
import {ToastProvider} from "../../src/components/ui/ToastProvider";
import SubaccountVerification from '../../src/components/admin/SubaccountVerification';
import SupportView from '../../src/components/support/SupportView';
import {supportData,supportInbox} from './support-actions';
import AdminDashboard from '../../src/components/admin/AdminDashboard';
import type {AdminTab} from '../../src/lib/admin/types';
import {adminFixture} from './admin-fixture';
import DirectPaymentInstructions from '../../src/components/payments/DirectPaymentInstructions';
import Checkout from '../../src/components/payments/Checkout';
import PaymentReturn from '../../src/components/payments/PaymentReturn';
import {createRoot} from 'react-dom/client';
import {useSyncExternalStore} from 'react';
import {PwaSupport} from '../../src/components/pwa/Install';
import {ThemeSupport} from '../../src/components/theme/Theme';
import MerchantApp from '../../src/components/MerchantApp';
import {workspaceRoute} from '../../src/lib/navigation';
import {usePathname,useSearchParams} from './navigation';
import {read} from './state';
function subscribe(callback:()=>void){window.addEventListener('test-data',callback);return()=>window.removeEventListener('test-data',callback);}
function App(){useSyncExternalStore(subscribe,()=>sessionStorage.getItem('test-support'),()=>null);const pathname=usePathname();const search=useSearchParams();useSyncExternalStore(subscribe,()=>localStorage.getItem('test-business'),()=>null);if(pathname==='/rider')return <RiderView deliveries={[delivery]}/>;if(pathname==='/fulfilment')return <main className='p-4'><Operations batches={[batch]} riders={[{user_id:riderId,name:'Tunde Rider',delivery_phone:'08012345678',delivery_states:['Lagos']}]} orders={[dispatch]} summary={summary} collections={[]} remittances={[]} rows={[]} rowCount={0} rowPage={1} orderCount={1} page={1} review={batch.id}/></main>;if(pathname==='/support'||pathname==='/admin/support'){const thread=supportData().find(d=>d.ticket.id===search.get('ticket'));return <SupportView admin={pathname.startsWith('/admin')} inbox={supportInbox()} thread={thread} page={1} status='' orders={[{id:'10000000-0000-4000-8000-000000000001',number:1}]}/>;}if(pathname==='/admin/subaccounts')return <SubaccountVerification mode='live'/>;if(pathname==='/admin'){const tab=(search.get('tab')??'businesses') as AdminTab;return <AdminDashboard data={adminFixture(tab,Number(search.get('page')??1))} tab={tab} term={search.get('q')??''} page={Number(search.get('page')??1)} mode='live'/>;}if(pathname==='/harness/direct')return <DirectPaymentInstructions options={{manual_available:true,bank:{bank_name:'Merchant Bank',account_name:'Test Shop',account_number:'0012345678'},paystack_test:false,paystack_live:false}} reference='ORD-0001' amount='₦3,000.00'/>;if(pathname==='/harness/checkout')return <Checkout token='00000000-0000-4000-8000-000000000001' mode='test'/>;if(pathname==='/harness/return')return <PaymentReturn reference='kanti-00000000-0000-4000-8000-000000000001'/>;const route=workspaceRoute(pathname.slice(1).split('/'))??{view:'home'};const data=read();data.view=route.view;data.query=search.get('q')??'';data.order=data.orders.find(order=>order.id===route.id)??null;data.customer=data.customers.find(customer=>customer.id===(route.id??search.get('customer')))??null;
 data.status=search.get('status')??'all';data.paymentIntent=search.get('mode')==='link'?'link':'record';
 for(const customer of data.customers){const orders=data.orders.filter(o=>o.customer.id===customer.id&&o.status!=='cancelled'&&!o.simulated);customer.outstanding=orders.reduce((sum,o)=>sum+Math.max(0,o.total-(o.received??0)),0);customer.overdue=orders.filter(o=>o.dueOn&&o.dueOn<'2026-09-29').reduce((sum,o)=>sum+Math.max(0,o.total-(o.received??0)),0);}
 data.debtSummary={outstanding:data.customers.reduce((s,c)=>s+(c.outstanding??0),0),overdue:data.customers.reduce((s,c)=>s+(c.overdue??0),0),customers:data.customers.filter(c=>(c.outstanding??0)>0).length};
 if(route.view==='debts')data.customers=data.customers.filter(c=>(data.status==='overdue'?(c.overdue??0):(c.outstanding??0))>0&&(!data.query||c.name.toLowerCase().startsWith(data.query.toLowerCase())||c.phone.startsWith(data.query)));
 if(route.view==='customer-debts')data.orders=data.orders.filter(o=>o.customer.id===route.id&&o.status!=='cancelled'&&!o.simulated&&o.paymentStatus!=='paid');
 return <><MerchantApp data={data}/><PwaSupport/><ThemeSupport/></>;}
createRoot(document.getElementById('app')!).render(<ToastProvider><App/></ToastProvider>);
