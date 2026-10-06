import {test,expect} from '@playwright/test';
test('customer → image-only order → edit → receipt; navigation survives refresh',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/dashboard');await expect(page.getByText('Your first order, step by step →',{exact:true})).toBeVisible();
 await page.goto('/customers');
 await page.getByLabel('Customer name',{exact:true}).fill('Ada Customer');await page.getByLabel('WhatsApp phone',{exact:true}).fill('+2348012345678');await page.getByRole('button',{name:'Add customer',exact:true}).click();
 await page.getByRole('link').filter({hasText:'Ada Customer'}).first().click();
 await page.getByRole('button',{name:'New order for this customer'}).click();
 await expect(page).toHaveURL(/\/orders\/new\/items$/);
 await page.locator('input[type=file]').setInputFiles('public/icons/icon-192.png');
 await expect(page.getByRole('button',{name:'Continue to delivery'})).toBeEnabled();
 await page.getByLabel('Item 1 unit price in naira').fill('1500');
 await page.getByRole('button',{name:'+ Add item',exact:true}).click();await page.getByLabel('Item name',{exact:false}).nth(1).fill('Name-only item');await page.getByLabel('Item 2 unit price in naira').fill('250');
 await page.reload();await expect(page.getByLabel('Item name',{exact:false}).nth(1)).toHaveValue('Name-only item');
 await page.getByRole('button',{name:'Continue to delivery'}).click();
 await page.reload();await expect(page.getByText('Ada Customer').first()).toBeVisible();
 await page.getByRole('button',{name:/^pickup$/i}).click();
 await page.getByRole('button',{name:'Create Order',exact:true}).last().click();
 await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
 await expect(page.getByAltText('Order item photograph')).toBeVisible();
 await page.screenshot({path:test.info().outputPath('order-details.png'),fullPage:true});
 await page.getByRole('link',{name:'Edit order'}).click();await page.getByLabel('Item name',{exact:false}).first().fill('Blue bag');await page.getByLabel('Quantity',{exact:true}).first().fill('2');await page.getByRole('button',{name:'Remove item 2',exact:true}).click();
 await page.getByRole('button',{name:'Save changes'}).click();await expect(page.getByText('Blue bag',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Business receipt',exact:true}).click();await expect(page.getByRole('button',{name:'Download receipt'})).toBeVisible();await expect(page.getByRole('button',{name:'Share receipt',exact:true})).toHaveCount(0);
 await page.evaluate(()=>{const data=JSON.parse(localStorage.getItem('test-business')!);data.receiptBank={bank_name:'Merchant Bank',account_name:'Test Shop',account_number:'0012345678'};localStorage.setItem('test-business',JSON.stringify(data));});
 await page.reload();await expect(page.getByLabel('Bank transfer details')).toContainText('0012345678');await expect(page.locator('.receipt-paper')).toContainText('Order summary');await expect(page.locator('.receipt-paper')).not.toContainText('Fulfilment:');
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download receipt'}).click();expect((await downloadPromise).suggestedFilename()).toContain('receipt.png');
 await page.evaluate(()=>{window.print=()=>{sessionStorage.setItem('receipt-printed','yes');};});await page.getByRole('button',{name:'Print / save PDF'}).click();await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('receipt-printed'))).toBe('yes');
 // A missing photo and a legacy payment without a date must not prevent export.
 await page.evaluate(()=>{const data=JSON.parse(localStorage.getItem('test-business')!);data.orders[0].receipts=[{id:'legacy-payment',provider:'paystack',amount_kobo:300000,paid_at:null,recorded_by:null,note:null}];localStorage.setItem('test-business',JSON.stringify(data));});
 await page.route('**/api/item-images?*',route=>route.fulfill({status:404,body:'Unavailable'}));
 await page.reload();await expect(page.getByText('Method: Online payment',{exact:true})).toBeVisible();await expect(page.locator('.receipt-paper')).toContainText('Date unavailable');await expect(page.locator('.receipt-paper')).not.toContainText(/paystack|supabase/i);
 const fallbackDownload=page.waitForEvent('download');await page.getByRole('button',{name:'Download receipt'}).click();expect((await fallbackDownload).suggestedFilename()).toContain('receipt.png');
 await page.evaluate(()=>{const data=JSON.parse(localStorage.getItem('test-business')!);data.orders[0].received=data.orders[0].total;data.orders[0].paymentStatus='paid';localStorage.setItem('test-business',JSON.stringify(data));});
 await page.reload();await expect(page.getByLabel('Bank transfer details')).toHaveCount(0);await expect(page.locator('.receipt-paper')).toContainText('Paid in full');
 await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page).toHaveURL(/\/orders$/);
 await expect(page.getByRole('link',{name:'Customers',exact:true})).toBeVisible();expect(errors).toEqual([]);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);expect(overflow).toBe(false);
 // Existing orders still hide onboarding when today's order count is zero.
 await page.goto('/dashboard');await expect(page.getByText('Your first order, step by step →',{exact:true})).toHaveCount(0);
 await page.reload();await expect(page.getByText('Your first order, step by step →',{exact:true})).toHaveCount(0);
});
test('named invitation dropdown is anchored and uses readable options',async({page})=>{
 await page.goto('/settings/team');await page.getByLabel('Teammate name').fill('Sarah');await page.getByLabel('Email address').fill('sarah@example.com');
 const select=page.getByRole('combobox',{name:/Role/});await select.click();const menu=page.getByRole('listbox');await expect(menu).toBeVisible();await expect(page.getByRole('option',{name:'Rider — assigned deliveries only'})).toBeVisible();
 const field=await select.boundingBox();const popup=await menu.locator("..").boundingBox();expect(popup!.y).toBeGreaterThanOrEqual(field!.y+field!.height-1);expect(Math.abs(popup!.x-field!.x)).toBeLessThan(2);
 expect(await page.getByRole('option').first().evaluate(element=>parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
 await page.getByRole('option',{name:/Admin/}).click();await page.getByRole('button',{name:'Create invitation'}).click();await expect(page.getByText('Sarah',{exact:true})).toBeVisible();
});
test('contact picker asks only on click and inputs stay readable',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'contacts',{value:{select:async()=>{sessionStorage.setItem('contact-asked','yes');return [{name:['Phone Contact'],tel:['+2348012345678']}];}}});});
 await page.goto('/customers');expect(await page.evaluate(()=>sessionStorage.getItem('contact-asked'))).toBeNull();
 await page.getByRole('button',{name:'Choose from phone contacts'}).click();await expect(page.getByLabel('Customer name',{exact:true})).toHaveValue('Phone Contact');
 await expect(page.getByLabel('WhatsApp phone',{exact:true})).toHaveValue('+2348012345678');expect(await page.getByLabel('WhatsApp phone',{exact:true}).evaluate(element=>parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
});
test('PWA install suggestion remembers dismissal',async({page})=>{
 await page.goto('/dashboard');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.assign(event,{prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});window.dispatchEvent(event);});
 await page.getByRole('button',{name:'Install Kanti',exact:true}).click();await expect(page.getByRole('heading',{name:'Install Kanti'})).toHaveCount(0);
 await page.reload();await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.assign(event,{prompt:async()=>{},userChoice:Promise.resolve({outcome:'dismissed'})});window.dispatchEvent(event);});await expect(page.getByRole('heading',{name:'Install Kanti'})).toHaveCount(0);
});
test('public app keeps analytics optional and serves safe PWA offline fallback',async({page,context})=>{
 await page.goto('http://127.0.0.1:3211/');await expect(page.getByRole('heading',{name:'Your privacy, your choice'})).toBeVisible();
 expect(await page.locator('script[src*="insights/script"]').count()).toBe(0);
 await page.getByRole('button',{name:'Essential only',exact:true}).click();await expect(page.getByRole('heading',{name:'Your privacy, your choice'})).toHaveCount(0);
 await page.getByRole('button',{name:'Privacy choices',exact:true}).click();await expect(page.getByRole('button',{name:'Allow optional analytics'})).toBeVisible();await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const manifest=await page.request.get('http://127.0.0.1:3211/manifest.webmanifest');expect((await manifest.json()).name).toBe('Kanti');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.goto('http://127.0.0.1:3211/orders');await expect(page.getByRole('heading',{name:'You’re offline'})).toBeVisible();await context.setOffline(false);
});
test('iPhone install guide explains hidden Share and stays dismissible',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'}));
 await page.goto('/dashboard');
 const guide=page.getByText('Show me how to install',{exact:true});await expect(guide).toBeVisible();
 const box=await guide.boundingBox();expect(box!.y).toBeLessThan(400);
 await guide.click();await expect(page.getByText('More (…)',{exact:true})).toBeVisible();await expect(page.getByText('a square with an upward arrow.')).toBeVisible();
 await page.getByText('Still can’t find the browser buttons?').click();await expect(page.getByRole('button',{name:'Copy website address'})).toBeVisible();
 await page.getByRole('button',{name:'Dismiss install suggestion for seven days'}).click();await page.reload();await expect(guide).toHaveCount(0);
});
test('installed iPhone hides install invitation',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));await page.goto('/dashboard');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await expect(page.getByRole('heading',{name:'Install Kanti'})).toHaveCount(0);
});
