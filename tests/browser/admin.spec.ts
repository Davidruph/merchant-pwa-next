import {test,expect} from '@playwright/test';
test('platform dashboard distinguishes unknown evidence and provider mismatches on small screens',async({page})=>{
 await page.route('**/api/admin/check',route=>route.fulfill({status:503,json:{error:'Provider check failed. No payment status was changed.'}}));
 await page.goto('/admin');await expect(page.getByRole('heading',{name:'Admin dashboard'})).toBeVisible();await page.getByRole('link',{name:'View business payments'}).click();await expect(page.getByText(/Payment provider reports success but Kanti has not confirmed/)).toBeVisible();await expect(page.getByText(/Completed refunds: unknown/)).toBeVisible();await page.getByRole('button',{name:'Compare with the payment provider'}).click();await expect(page.getByText('Provider check failed. No payment status was changed.')).toBeVisible();await expect(page.getByText('Online payment · pending',{exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('link',{name:'activity',exact:true}).click();await expect(page.getByRole('heading',{name:'checked provider'}).first()).toBeVisible();
});
test('production platform routes do not expose records to anonymous visitors',async({page,request})=>{
 await page.goto('http://127.0.0.1:3211/admin');await expect(page).toHaveURL(/\/login$/);await expect(page.getByRole('heading',{name:'Admin dashboard'})).toHaveCount(0);
 const response=await request.post('http://127.0.0.1:3211/api/admin/check',{headers:{Origin:'http://127.0.0.1:3211'},data:{reference:'kanti-00000000-0000-4000-8000-000000000003'},maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers()['location']).toContain('/login');
 const crossOrigin=await request.post('http://127.0.0.1:3211/api/admin/check',{headers:{Origin:'https://other.example'},data:{},maxRedirects:0});expect(crossOrigin.status()).toBe(403);
});

test('activity pages keep search and snapshot with controls above and below compact records',async({page})=>{
 await page.goto('/admin?tab=activity&q=checked');
 await expect(page.getByRole('heading',{name:'checked provider'})).toHaveCount(10);
 const top=page.getByRole('navigation',{name:'Results pages top'});const bottom=page.getByRole('navigation',{name:'Results pages bottom'});
 await expect(top).toContainText('Page 1 of 3');await expect(bottom.getByRole('link',{name:'Next'})).toBeVisible();
 const details=page.locator('article details').first();await expect(details).not.toHaveAttribute('open','');await details.locator('summary').click();await expect(details).toHaveAttribute('open','');
 await top.getByRole('link',{name:'Next'}).click();await expect(page).toHaveURL(/q=checked.*page=2.*snapshot=100/);await expect(top).toContainText('Page 2 of 3');
 await top.getByRole('link',{name:'Next'}).click();await expect(page.getByRole('heading',{name:'checked provider'})).toHaveCount(3);await expect(top.getByRole('link',{name:'Next'})).toHaveCount(0);
 await top.getByRole('link',{name:'Previous'}).click();await expect(top).toContainText('Page 2 of 3');
 await page.getByRole('link',{name:'Show latest activity'}).click();await expect(page).not.toHaveURL(/snapshot=/);await expect(top).toContainText('Page 1 of 3');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
