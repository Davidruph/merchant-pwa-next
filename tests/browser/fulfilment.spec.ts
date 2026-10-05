import {test,expect} from '@playwright/test';
test('operations reviews imports, assigns selected orders and sees verified balances',async({page})=>{
 await page.goto('/fulfilment');await expect(page.getByRole('heading',{name:'Upload orders',exact:true})).toBeVisible();
 await expect(page.getByText('79 valid orders · 1 invalid · 79 with warnings')).toBeVisible();
 await page.getByRole('button',{name:'Approve valid orders for import'}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fulfilment-action')??'{}').input?.operation)).toBe('approve');
 await page.getByRole('button',{name:'Dispatch',exact:true}).click();await page.getByLabel('Select order 101', {exact:true}).check();await page.getByLabel('Assign to',{exact:true}).selectOption({label:'Tunde Rider'});await page.getByRole('button',{name:'Assign 1 selected'}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fulfilment-action')??'{}').kind)).toBe('assign');
 await page.getByRole('button',{name:'Reconciliation',exact:true}).click();await expect(page.getByRole('cell',{name:'₦600.00',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
test('rider enters actual COD including zero and confirms discrepancies',async({page})=>{
 await page.goto('/rider');await expect(page.getByRole('heading',{name:'My deliveries'})).toBeVisible();await expect(page.getByRole('link',{name:'Call +2348012345678'})).toHaveAttribute('href','tel:+2348012345678');
 await page.getByLabel('Delivery update').selectOption('delivered');await page.getByLabel('Cash you received (₦)').fill('0');page.once('dialog',dialog=>dialog.accept());await page.getByLabel('Delivery note (optional)').fill('Customer refused to pay');await page.getByRole('button',{name:'Mark delivered'}).click();
 await expect(page.getByRole('status')).toContainText('cash report is awaiting operations review');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('fulfilment-action')??'{}').input.collected)).toBe(0);
 await page.getByRole('button',{name:'Completed (1)'}).click();await expect(page.getByLabel('Completed deliveries').getByText('Delivered',{exact:true})).toBeVisible();await expect(page.getByLabel('Delivery update')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('refresh replaces rider assignments without reloading and failures use toast alerts',async({page})=>{
 await page.goto('/rider');await page.evaluate(()=>localStorage.setItem('rider-assignments','[]'));
 await page.getByRole('button',{name:'Refresh assignments'}).click();await expect(page.getByText('No active assignments.',{exact:false})).toBeVisible();await expect(page.getByRole('status')).toContainText('0 active deliveries');
 await page.evaluate(()=>localStorage.removeItem('rider-assignments'));await page.getByRole('button',{name:'Refresh assignments'}).click();
 await page.getByLabel('Delivery update').selectOption('failed');await page.getByLabel('Reason (required)').fill('Customer unavailable');await page.evaluate(()=>localStorage.setItem('fulfilment-error','yes'));await page.getByRole('button',{name:'Report failed delivery'}).click();await expect(page.getByRole('alert')).toContainText('Could not save');
});
test('history is reachable at the top and successful imports never offer retry',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('import-progress',JSON.stringify({status:'completed',stage:'import',successful_rows:80,failed_rows:0,retryable_rows:0})));
 await page.goto('/fulfilment');await expect(page.getByText('Your orders are ready for dispatch.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:/Import history/}).click();await expect(page.getByRole('heading',{name:'Import history',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Retry failed work'})).toHaveCount(0);
 await page.getByRole('button',{name:'Dispatch',exact:true}).click();await expect(page.getByLabel('Area',{exact:true})).toBeHidden();await page.getByText('Filters (0 applied)',{exact:true}).click();await expect(page.getByLabel('Area',{exact:true})).toBeVisible();
});
test('queued progress automatically reveals review and real failures can retry',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('import-progress'))localStorage.setItem('import-progress',JSON.stringify({status:'queued',stage:'validate'}));});await page.goto('/fulfilment');await expect(page.getByText('Waiting for the worker',{exact:false})).toBeVisible();
 await page.evaluate(()=>localStorage.removeItem('import-progress'));await expect(page.getByRole('button',{name:'Approve valid orders for import'})).toBeVisible({timeout:10000});
 await page.evaluate(()=>localStorage.setItem('import-progress',JSON.stringify({status:'completed_with_errors',stage:'import',retryable_rows:1})));await page.reload();await page.getByRole('button',{name:/Import history/}).click();await expect(page.getByRole('button',{name:'Retry failed work'})).toBeVisible();
});
