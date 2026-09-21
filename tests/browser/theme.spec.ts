import {test,expect} from '@playwright/test';
test('theme follows system, remembers overrides and stays readable',async({page})=>{
 const scriptErrors:string[]=[];page.on('console',message=>{if(message.type()==='error'&&/script tag|hydration|hydrated/i.test(message.text()))scriptErrors.push(message.text());});
 await page.emulateMedia({colorScheme:'dark'});
 await page.goto('http://127.0.0.1:3211/');
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const picker=page.getByLabel('Appearance');
 await expect(picker).toHaveValue('system');
 await picker.selectOption('light');await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.reload();await expect(picker).toHaveValue('light');await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await picker.selectOption('system');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.emulateMedia({colorScheme:'light'});await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await picker.selectOption('dark');await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:test.info().outputPath('landing-dark.png'),fullPage:true,animations:'disabled'});
 await page.getByRole('link',{name:'Sign in',exact:true}).click();await expect(page.getByLabel('Appearance')).toHaveValue('dark');
 await expect(page.getByLabel('Email address')).toBeVisible();
 await page.screenshot({path:test.info().outputPath('login-dark.png'),fullPage:true,animations:'disabled'});
 expect(scriptErrors).toEqual([]);
});
test('theme remains usable when storage is blocked',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error('Storage blocked');};Storage.prototype.getItem=()=>{throw new Error('Storage blocked');};});
 await page.emulateMedia({colorScheme:'dark'});await page.goto('http://127.0.0.1:3211/login');
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.getByLabel('Appearance').selectOption('light');await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});

test('workspace theme applies to forms and preserves paper receipt colours',async({page})=>{
 await page.goto('/more');await page.getByLabel('Appearance').selectOption('dark');
 await page.getByRole('link',{name:'Customers',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await expect(page.getByLabel('Customer name',{exact:true})).toHaveCSS('background-color','rgb(26, 39, 34)');
 await page.screenshot({path:test.info().outputPath('workspace-dark.png'),fullPage:true,animations:'disabled'});
 await page.getByLabel('Customer name',{exact:true}).fill('Theme Customer');await page.getByLabel('WhatsApp phone',{exact:true}).fill('+2348012345678');await page.getByRole('button',{name:'Add customer',exact:true}).click();
 await page.getByRole('link').filter({hasText:'Theme Customer'}).first().click();await page.getByRole('button',{name:'New order for this customer'}).click();
 await page.getByLabel('Item name',{exact:false}).first().fill('Test item');await page.getByLabel('Item 1 unit price in naira').fill('1500');await page.getByRole('button',{name:'Continue to delivery'}).click();await page.getByRole('button',{name:/^pickup$/i}).click();await page.getByRole('button',{name:'Create Order',exact:true}).last().click();
 await page.getByRole('link',{name:'Business receipt',exact:true}).click();
 await expect(page.locator('.receipt-paper')).toHaveCSS('color','rgb(22, 25, 29)');await expect(page.locator('.receipt-paper')).toHaveCSS('background-color','rgb(255, 255, 255)');
});
