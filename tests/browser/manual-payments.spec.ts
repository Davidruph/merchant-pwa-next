import {test,expect,type Page} from '@playwright/test';
import {fixture} from './state';
test.beforeEach(async({page})=>{await page.route('**/api/payments/fee-policy',route=>route.fulfill({json:{policy:'merchant'}}));});
const order={id:'00000000-0000-4000-8000-000000000010',revision:1,number:'ORD-0001',customer:{id:'00000000-0000-4000-8000-000000000020',name:'Ada',phone:'+2348012345678',orderCount:1,totalSpent:0},status:'awaiting_payment',paymentStatus:'unpaid',items:[{description:'Product',quantity:1,unitPrice:300000}],subtotal:300000,deliveryFee:0,total:300000,fulfilment:'pickup',createdAt:'2026-09-23T10:00:00Z',updatedAt:'2026-09-23T10:00:00Z',simulated:false,history:[]};
async function seed(page:Page,role='owner',locked=false){
 await page.addInitScript(data=>localStorage.setItem('test-business',JSON.stringify(data)),{...fixture,role,orders:[order]});
 await page.route('**/api/paystack/order?*',route=>route.fulfill({json:{ready:false,legacy:false,manualAvailable:!locked,checkout:null}}));
 await page.goto(`/orders/${order.id}/payment`);
}
test('cash confirmation requires explicit receipt and produces a cash receipt',async({page})=>{
 await seed(page);await expect(page.getByRole('button',{name:'Record money received',exact:true})).toHaveAttribute('aria-pressed','true');
 const confirm=page.getByRole('button',{name:'Confirm payment received'});await expect(confirm).toBeDisabled();
 await page.getByRole('radio',{name:'Cash',exact:true}).check();await page.getByRole('checkbox',{name:/I have received the full/}).check();await confirm.click();
 await expect(page.getByText('Payment received and recorded by your team.')).toBeVisible();
 await page.getByRole('button',{name:'Back',exact:true}).click();await page.getByRole('link',{name:'Business receipt',exact:true}).click();await expect(page.getByText('Method: Cash', {exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('staff cannot confirm and online payment requests block manual collection',async({page})=>{
 await seed(page,'staff');await expect(page.getByText('Ask an owner or admin to confirm payment after funds arrive.')).toBeVisible();await expect(page.getByRole('button',{name:'Confirm payment received'})).toHaveCount(0);
 await page.route('**/api/paystack/order?*',route=>route.fulfill({json:{ready:true,legacy:false,manualAvailable:false,checkout:null}}));await page.reload();await expect(page.getByText(/Another payment request exists/)).toBeVisible();await expect(page.getByRole('button',{name:'Confirm payment received'})).toHaveCount(0);
});
test('owner publishes a receiving account separately from Paystack',async({page})=>{
 await page.route('**/api/payments/receiving-account',route=>route.fulfill({json:{account:null}}));
 await page.route('**/api/paystack/setup',route=>route.fulfill({json:{banks:[],account:null,mode:'test'}}));
 await page.goto('/settings/business');await page.getByLabel('Receiving bank name').fill('Merchant Bank');await page.getByLabel('Receiving account name').fill('Test Shop');await page.getByLabel('Receiving account number').fill('0012345678');await page.getByRole('button',{name:'Save receiving account'}).click();await expect(page.getByText('Receiving account published.')).toBeVisible();
});
test('customer sees merchant bank details and reference without a self-confirmation control',async({page})=>{
 await page.goto('/harness/direct');await expect(page.getByText('0012345678',{exact:true})).toBeVisible();await expect(page.getByText('ORD-0001',{exact:true})).toBeVisible();await expect(page.getByText(/does not automatically verify/)).toBeVisible();await expect(page.getByRole('button')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('a deposit stays outstanding, credit allows fulfilment, and final payment preserves delivery',async({page})=>{
 await seed(page);
 const amount=page.getByLabel('Amount received (₦)');
 await amount.fill('3001');await page.getByRole('checkbox',{name:/I have received/}).check();await expect(page.getByRole('button',{name:'Confirm payment received'})).toBeDisabled();
 await amount.fill('1000');await page.getByRole('checkbox',{name:/I have received/}).check();await page.getByRole('button',{name:'Confirm payment received'}).click();
 await expect(page.getByText('Outstanding: ₦2,000',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(page.getByText('Partially paid',{exact:true}).first()).toBeVisible();
 await page.getByRole('button',{name:'More order actions'}).click();await page.getByRole('button',{name:'Sell on credit',exact:true}).click();
 await page.getByLabel('Payment due date (optional)').fill('2020-01-01');await page.getByRole('button',{name:'Approve fulfilment on credit'}).click();
 await expect(page.getByText('Overdue: 2020-01-01')).toBeVisible();
 await page.getByRole('button',{name:'Mark Ready',exact:true}).click();await page.getByRole('button',{name:'Mark Picked Up',exact:true}).click();
 await page.getByRole('button',{name:'Payments',exact:true}).click();
 await expect(page.getByLabel('Amount received (₦)')).toHaveValue('2000');
 await page.getByRole('checkbox',{name:/I have received the full/}).check();await page.getByRole('button',{name:'Confirm payment received'}).click();
 await expect(page.getByText('Payment received and recorded by your team.')).toBeVisible();
 await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.getByText('Delivered',{exact:true}).first()).toBeVisible();
 await page.getByRole('link',{name:'Business receipt',exact:true}).click();await expect(page.getByText('Outstanding',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('checkout notices distinguish server setup from a missing settlement account',async({page})=>{
 await seed(page);
 await page.route('**/api/paystack/order?*',route=>route.fulfill({json:{ready:false,unavailableReason:'server_setup',manualAvailable:true,checkout:null}}));await page.reload();await page.getByRole('button',{name:'Send payment link',exact:true}).click();await page.getByText('Accept payment online',{exact:true}).click();
 await expect(page.getByText('Online payments have not been enabled for this app. Contact Kanti support to enable online payments.')).toBeVisible();
 await expect(page.getByRole('link',{name:'Connect an online payment settlement account →'})).toHaveCount(0);
 await page.route('**/api/paystack/order?*',route=>route.fulfill({json:{ready:false,unavailableReason:'settlement_account',mode:'live',manualAvailable:true,checkout:null}}));await page.reload();await page.getByRole('button',{name:'Send payment link',exact:true}).click();await page.getByText('Accept payment online',{exact:true}).click();
 await expect(page.getByText('Your business has no online payment settlement account connected for live payments.')).toBeVisible();await expect(page.getByRole('link',{name:'Connect an online payment settlement account →'})).toBeVisible();
});
