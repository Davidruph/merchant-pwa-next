import {test,expect} from '@playwright/test';
import {fixture} from './state';
test.beforeEach(async({page})=>{await page.route('**/api/paystack/order?*',route=>route.fulfill({json:{ready:false,unavailableReason:'server_setup',manualAvailable:true,checkout:null}}));});
test('vendor adds an old debt from a quick action and records an instalment',async({page})=>{
 await page.goto('/dashboard');const quick=page.getByRole('navigation',{name:'Quick actions'});
 await expect(quick.getByRole('link',{name:'Add a debt',exact:true})).toBeInViewport();await page.screenshot({path:test.info().outputPath('dashboard-quick-actions.png')});await quick.getByRole('link',{name:'Add a debt',exact:true}).click();
 await page.getByRole('button',{name:'Add a new customer',exact:true}).click();await page.getByLabel('Customer name',{exact:true}).fill('Ada');await page.getByLabel('Phone number',{exact:true}).fill('+2348012345678');await page.getByLabel('What is the debt for?').fill('Rice bought last month');await page.getByLabel('Amount still owed (₦)').fill('35000');await page.getByLabel('Payment due date (optional)').fill('2020-01-01');
 await page.getByRole('button',{name:'Add debt',exact:true}).click();await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);await expect(page.getByText('Existing debt',{exact:true}).first()).toBeVisible();
 await page.goto('/money-owed');await expect(page.getByRole('heading',{name:'Money owed',exact:true})).toBeVisible();await page.screenshot({path:test.info().outputPath('money-owed.png')});await page.getByRole('link').filter({hasText:'View debts & payments'}).click();
 await expect(page.getByText('Rice bought last month',{exact:true})).toBeVisible();await page.getByRole('link',{name:'Record a payment',exact:true}).click();
 await expect(page.getByRole('button',{name:'Record money received',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByText(/Online payments have not been enabled/)).toHaveCount(0);
 await page.getByLabel('Amount received (₦)').fill('10000');await page.getByRole('radio',{name:'Cash',exact:true}).check();await page.getByRole('checkbox',{name:/I have received/}).check();await page.getByRole('button',{name:'Confirm payment received'}).click();
 await expect(page.getByText('₦10,000 received. Ada still owes ₦25,000 on this debt.')).toBeVisible();
 await page.goto('/money-owed');await expect(page.getByRole('link').filter({hasText:'View debts & payments'})).toContainText('₦25,000');
 await page.getByRole('link').filter({hasText:'View debts & payments'}).click();await page.getByRole('link',{name:'Record a payment',exact:true}).click();await page.getByRole('checkbox',{name:/I have received/}).check();await page.getByRole('button',{name:'Confirm payment received'}).click();await expect(page.getByText('₦25,000 received. This balance is fully paid.')).toBeVisible();
 await page.goto('/money-owed');await expect(page.getByRole('heading',{name:'Nobody owes you money here yet'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('staff can see balances but cannot add an opening debt',async({page})=>{
 await page.addInitScript(data=>localStorage.setItem('test-business',JSON.stringify(data)),{...fixture,role:'staff'});await page.goto('/dashboard');await expect(page.getByRole('navigation',{name:'Quick actions'}).getByRole('link',{name:'Add a debt'})).toHaveCount(0);await page.goto('/money-owed/new');await expect(page.getByText('Only the owner or an admin can add existing debts.')).toBeVisible();await expect(page.getByRole('button',{name:'Add debt',exact:true})).toHaveCount(0);
});

test('money owed routes require sign-in',async({request})=>{
 for(const path of ['/money-owed','/money-owed/new','/money-owed/00000000-0000-4000-8000-000000000020']){
  const response=await request.get(`http://127.0.0.1:3211${path}`,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toContain('/login');expect(response.headers()['cache-control']).toBe('private, no-store');
 }
});
