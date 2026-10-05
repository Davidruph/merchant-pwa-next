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
 await page.getByLabel('Amount collected if delivered (₦)').fill('0');page.once('dialog',dialog=>dialog.accept());await page.getByLabel('Reason / delivery note').fill('Customer refused to pay');await page.getByRole('button',{name:'Save outcome'}).click();
 await expect(page.getByRole('status')).toContainText('Collections await operations review');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('fulfilment-action')??'{}').input.collected)).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
