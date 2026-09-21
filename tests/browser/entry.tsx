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
function App(){const pathname=usePathname();const search=useSearchParams();useSyncExternalStore(subscribe,()=>localStorage.getItem('test-business'),()=>null);if(pathname==='/harness/checkout')return <Checkout token='00000000-0000-4000-8000-000000000001' mode='test'/>;if(pathname==='/harness/return')return <PaymentReturn reference='kanti-00000000-0000-4000-8000-000000000001'/>;const route=workspaceRoute(pathname.slice(1).split('/'))??{view:'home'};const data=read();data.view=route.view;data.query=search.get('q')??'';data.order=data.orders.find(order=>order.id===route.id)??null;data.customer=data.customers.find(customer=>customer.id===route.id)??null;return <><MerchantApp data={data}/><PwaSupport/><ThemeSupport/></>;}
createRoot(document.getElementById('app')!).render(<App/>);
