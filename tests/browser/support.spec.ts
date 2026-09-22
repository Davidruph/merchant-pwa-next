import {test,expect} from '@playwright/test';
test('business reports and admin replies are usable on desktop and phone',async({page})=>{
 await page.goto('/more');await page.getByRole('link',{name:/Help & Support/}).click();await expect(page.getByRole('heading',{name:'Help & Support'})).toBeVisible();
 await page.getByText('Report a problem',{exact:true}).click();await page.getByLabel('Subject',{exact:true}).fill('Customer payment pending');await page.getByLabel('Related order (optional)').selectOption({label:'ORD-0001'});await page.getByLabel('Describe the problem').fill('My customer paid but their order is still pending.');await page.getByRole('button',{name:'Submit report'}).click();
 await expect(page.getByRole('heading',{name:'Customer payment pending'})).toBeVisible();await expect(page.getByRole('link',{name:'View ORD-0001'})).toBeVisible();const ticket=new URL(page.url()).searchParams.get('ticket');
 await page.goto('/admin');await page.getByRole('link',{name:'Support',exact:true}).click();await page.getByRole('link',{name:'Customer payment pending'}).click();await page.getByLabel('Your reply').fill('We checked the payment. Please refresh your order.');await page.getByRole('combobox',{name:'Status',exact:true}).selectOption('resolved');await page.getByRole('button',{name:'Send reply'}).click();await expect(page.getByText('Status: resolved',{exact:true})).toBeVisible();
 await page.goto(`/support?ticket=${ticket}`);await expect(page.getByText('We checked the payment. Please refresh your order.')).toBeVisible();await expect(page.getByText('Sending another reply will reopen this report.')).toBeVisible();await page.getByLabel('Your reply').fill('It is still pending after refreshing.');await page.getByRole('button',{name:'Send reply'}).click();await expect(page.getByText('Status: open',{exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('production support screens require authentication',async({page})=>{
 for(const path of ['/support','/admin/support']){await page.goto(`http://127.0.0.1:3211${path}`);await expect(page).toHaveURL(/\/login$/);}
});
