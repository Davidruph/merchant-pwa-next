import {test,expect} from '@playwright/test';
const baseQuote={mode:'test',fee_policy:'merchant',order_amount_kobo:300000,customer_fee_kobo:0,amount_kobo:300000,provider_fee_kobo:14500,kanti_fee_kobo:5000,merchant_net_kobo:280500,revision:1};
test.beforeEach(async({page})=>{
 await page.route('**/api/payments/fee-policy',route=>route.fulfill({json:{policy:'merchant'}}));
 await page.route('**/api/paystack/quote?*',route=>route.fulfill({json:{quote:baseQuote}}));
});
test('merchant verifies bank name before confirming settlement account',async({page})=>{
 await page.route('**/api/payments/receiving-account',route=>route.fulfill({json:{account:null}}));
 const submitted:Record<string,string>[]=[];
 await page.route('**/api/paystack/setup',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:{banks:[{name:'Test Bank',code:'058'}],account:null,mode:'test'}});
  const body=route.request().postDataJSON();submitted.push(body);return route.fulfill({json:body.confirm_name?{ok:true,account_name:'TEST MERCHANT'}:{account_name:'TEST MERCHANT'}});
 });
 await page.goto('/settings/business');await expect(page.getByLabel('Business account number (optional)')).toHaveCount(0);await page.getByRole('combobox',{name:'Settlement bank'}).click();await page.getByRole('option',{name:'Test Bank',exact:true}).click();
 await page.getByLabel('Settlement account number').fill('0012345678');await page.getByRole('button',{name:'Verify account name'}).click();
 await expect(page.getByText('TEST MERCHANT',{exact:true})).toBeVisible();expect(submitted[0].confirm_name).toBeUndefined();
 await page.clock.install();
 await page.getByRole('button',{name:'Confirm settlement account'}).click();await expect(page.getByText('Payments configured for TEST MERCHANT.')).toBeVisible();expect(submitted[1].confirm_name).toBe('TEST MERCHANT');
 const toast=page.locator('[aria-label=Notifications]').getByRole('status');await expect(toast).toContainText('Payments configured');
 await toast.hover();await page.clock.fastForward(10_000);await expect(toast).toBeVisible();
 await page.mouse.move(0,0);await page.clock.fastForward(8_100);await expect(toast).toHaveCount(0);
});
test('customer checkout requests email and handles provider errors without marking paid',async({page})=>{
 await page.route('**/api/paystack/checkout',async route=>{expect(route.request().postDataJSON().email).toBe('buyer@example.com');expect(route.request().postDataJSON().quote.accepted).toBe(true);return route.fulfill({status:400,json:{error:'Checkout unavailable. Please retry.'}});});
 await page.goto('/harness/checkout');await expect(page.getByText(/Test checkout/)).toBeVisible();await page.getByLabel('Email for your payment receipt').fill('buyer@example.com');await expect(page.getByRole('button',{name:'Open test checkout'})).toBeDisabled();await page.getByRole('checkbox',{name:/I agree to pay/}).check();await page.getByRole('button',{name:'Open test checkout'}).click();await expect(page.getByText('Checkout unavailable. Please retry.')).toBeVisible();await expect(page.getByRole('button',{name:'Open test checkout'})).toBeEnabled();
 const toast=page.locator('[aria-label=Notifications]').getByRole('alert');await expect(toast).toBeVisible();
 const bounds=await toast.boundingBox();expect(bounds!.y).toBeLessThan(100);
 await toast.getByRole('button',{name:'Dismiss error'}).click();await expect(toast).toHaveCount(0);
 await page.getByRole('button',{name:'Open test checkout'}).click();await expect(toast).toContainText('Checkout unavailable. Please retry.');
});
test('return page waits for verified success and supports retry',async({page})=>{
 let calls=0;await page.route('**/api/paystack/verify',route=>route.fulfill({json:{paid:++calls>1}}));await page.goto('/harness/return');await expect(page.getByText(/Payment has not been confirmed yet/)).toBeVisible();await page.getByRole('button',{name:'Check payment again'}).click();await expect(page.getByText('Payment confirmed. Your merchant can now prepare your order.')).toBeVisible();
});

test('customer must accept a changed quote again before checkout',async({page})=>{
 let requests=0;await page.route('**/api/paystack/quote?*',route=>route.fulfill({json:{quote:++requests===1?baseQuote:{...baseQuote,fee_policy:'shared',amount_kobo:309824,customer_fee_kobo:9824}}}));
 await page.route('**/api/paystack/checkout',route=>route.fulfill({status:409,json:{error:'Review the updated total.',refreshQuote:true}}));
 await page.goto('/harness/checkout');await page.getByLabel('Email for your payment receipt').fill('buyer@example.com');await page.getByRole('checkbox',{name:/I agree to pay/}).check();await page.getByRole('button',{name:'Open test checkout'}).click();
 await expect(page.getByRole('checkbox',{name:/3,098.24/})).not.toBeChecked();await expect(page.getByRole('button',{name:'Open test checkout'})).toBeDisabled();await expect(page.getByText(/You contribute half/)).toBeVisible();
});
test('owner chooses a fee policy with a settlement preview',async({page})=>{
 await page.route('**/api/payments/receiving-account',route=>route.fulfill({json:{account:null}}));await page.route('**/api/paystack/setup',route=>route.fulfill({json:{banks:[],account:null,mode:'test'}}));
 await page.goto('/settings/business');await expect(page.getByRole('radio',{name:'Merchant pays all fees (default)'})).toBeChecked();await page.getByRole('radio',{name:'Share estimated fees 50/50'}).check();await expect(page.getByText(/Estimated merchant settlement:/)).toContainText('2,901.77');await page.getByRole('button',{name:'Save fee policy'}).click();await expect(page.getByText('Fee policy saved. Existing checkouts keep their accepted total.')).toBeVisible();
});
