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
function App(){useSyncExternalStore(subscribe,()=>sessionStorage.getItem('test-support'),()=>null);const pathname=usePathname();const search=useSearchParams();useSyncExternalStore(subscribe,()=>localStorage.getItem('test-business'),()=>null);if(pathname==='/support'||pathname==='/admin/support'){const thread=supportData().find(d=>d.ticket.id===search.get('ticket'));return <SupportView admin={pathname.startsWith('/admin')} inbox={supportInbox()} thread={thread} page={1} status='' orders={[{id:'10000000-0000-4000-8000-000000000001',number:1}]}/>;}if(pathname==='/admin/subaccounts')return <SubaccountVerification mode='live'/>;if(pathname==='/admin'){const tab=(search.get('tab')??'businesses') as AdminTab;return <AdminDashboard data={adminFixture(tab,Number(search.get('page')??1))} tab={tab} term={search.get('q')??''} page={Number(search.get('page')??1)} mode='live'/>;}if(pathname==='/harness/direct')return <DirectPaymentInstructions options={{manual_available:true,bank:{bank_name:'Merchant Bank',account_name:'Test Shop',account_number:'0012345678'},paystack_test:false,paystack_live:false}} reference='ORD-0001' amount='₦3,000.00'/>;if(pathname==='/harness/checkout')return <Checkout token='00000000-0000-4000-8000-000000000001' mode='test'/>;if(pathname==='/harness/return')return <PaymentReturn reference='kanti-00000000-0000-4000-8000-000000000001'/>;const route=workspaceRoute(pathname.slice(1).split('/'))??{view:'home'};const data=read();data.view=route.view;data.query=search.get('q')??'';data.order=data.orders.find(order=>order.id===route.id)??null;data.customer=data.customers.find(customer=>customer.id===route.id)??null;return <><MerchantApp data={data}/><PwaSupport/><ThemeSupport/></>;}
createRoot(document.getElementById('app')!).render(<App/>);
