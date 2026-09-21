import {test,expect} from '@playwright/test';
test('merchant verifies bank name before confirming settlement account',async({page})=>{
 const submitted:Record<string,string>[]=[];
 await page.route('**/api/paystack/setup',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:{banks:[{name:'Test Bank',code:'058'}],account:null,mode:'test'}});
  const body=route.request().postDataJSON();submitted.push(body);return route.fulfill({json:body.confirm_name?{ok:true,account_name:'TEST MERCHANT'}:{account_name:'TEST MERCHANT'}});
 });
 await page.goto('/settings/business');await expect(page.getByLabel('Business account number (optional)')).toHaveCount(0);await page.getByRole('combobox',{name:'Settlement bank'}).click();await page.getByRole('option',{name:'Test Bank',exact:true}).click();
 await page.getByLabel('Settlement account number').fill('0012345678');await page.getByRole('button',{name:'Verify account name'}).click();
 await expect(page.getByText('TEST MERCHANT',{exact:true})).toBeVisible();expect(submitted[0].confirm_name).toBeUndefined();
 await page.getByRole('button',{name:'Confirm settlement account'}).click();await expect(page.getByText('Payments configured for TEST MERCHANT.')).toBeVisible();expect(submitted[1].confirm_name).toBe('TEST MERCHANT');
});
test('customer checkout requests email and handles provider errors without marking paid',async({page})=>{
 await page.route('**/api/paystack/checkout',async route=>{expect(route.request().postDataJSON().email).toBe('buyer@example.com');return route.fulfill({status:400,json:{error:'Checkout unavailable. Please retry.'}});});
 await page.goto('/harness/checkout');await expect(page.getByText(/Test checkout/)).toBeVisible();await page.getByLabel('Email for your payment receipt').fill('buyer@example.com');await page.getByRole('button',{name:'Open test checkout'}).click();await expect(page.getByText('Checkout unavailable. Please retry.')).toBeVisible();await expect(page.getByRole('button',{name:'Open test checkout'})).toBeEnabled();
});
test('return page waits for verified success and supports retry',async({page})=>{
 let calls=0;await page.route('**/api/paystack/verify',route=>route.fulfill({json:{paid:++calls>1}}));await page.goto('/harness/return');await expect(page.getByText(/Payment has not been confirmed yet/)).toBeVisible();await page.getByRole('button',{name:'Check payment again'}).click();await expect(page.getByText('Payment confirmed. Your merchant can now prepare your order.')).toBeVisible();
});
