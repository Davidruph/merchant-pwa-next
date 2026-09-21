import {test,expect} from '@playwright/test';
test('landing stories and order preview respond to touch and keyboard',async({page})=>{
 await page.goto('http://127.0.0.1:3211/');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const delivery=page.getByRole('button',{name:/Out for delivery/});await delivery.click();await expect(delivery).toHaveAttribute('aria-pressed','true');await expect(page.getByText('The order is on its way. Keep the delivery contact and status with the order.')).toBeVisible();
 const first=page.locator('.origin-answer').first();const control=first.locator('summary');await control.scrollIntoViewIfNeeded();await control.click();await expect(first).toHaveAttribute('open','');await expect(first.locator('p')).toBeVisible();await control.focus();await page.keyboard.press('Enter');await expect(first).not.toHaveAttribute('open','');
 await page.getByLabel('Appearance').selectOption('dark');await control.scrollIntoViewIfNeeded();await control.click();await expect(first.locator('p')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#our-story').screenshot({path:test.info().outputPath('interactive-stories.png'),animations:'disabled'});
});
test('reduced motion keeps landing content and controls available without animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:3211/');await page.getByRole('button',{name:'Essential only',exact:true}).click();
 await page.getByRole('button',{name:/Delivered/}).click();await expect(page.locator('.journey-detail')).toContainText('The order is complete.');
 const control=page.locator('.origin-answer summary').first();await control.scrollIntoViewIfNeeded();await control.click();await expect(page.locator('.origin-answer').first().locator('p')).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});
