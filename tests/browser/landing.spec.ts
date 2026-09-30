import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
test('landing order preview and FAQs respond to touch and keyboard',async({page})=>{
 await page.goto('http://127.0.0.1:3211/');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 await page.screenshot({path:test.info().outputPath('landing-hero.png'),animations:'disabled'});
 const delivery=page.getByRole('button',{name:/Out for delivery/});await delivery.click();await expect(delivery).toHaveAttribute('aria-pressed','true');await expect(page.getByText('The order is on its way. Keep the delivery contact and status with the order.')).toBeVisible();
 const first=page.locator('.landing-questions details').first();const control=first.locator('summary');await control.scrollIntoViewIfNeeded();await control.click();await expect(first).toHaveAttribute('open','');await expect(first.locator('p')).toBeVisible();await control.focus();await page.keyboard.press('Enter');await expect(first).not.toHaveAttribute('open','');
 await page.getByLabel('Appearance').selectOption('dark');await control.scrollIntoViewIfNeeded();await control.click();await expect(first.locator('p')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#questions').screenshot({path:test.info().outputPath('landing-faq.png'),animations:'disabled'});
});
test('reduced motion keeps landing content and controls available without animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:3211/');await page.getByRole('button',{name:'Essential only',exact:true}).click();
 await page.getByRole('button',{name:/Delivered/}).click();await expect(page.locator('.journey-detail')).toContainText('The order is complete.');
 const control=page.locator('.landing-questions summary').first();await control.scrollIntoViewIfNeeded();await control.click();await expect(page.locator('.landing-questions details').first().locator('p')).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});

test('setup demo supports step selection, next, replay and keyboard',async({page})=>{
 await page.goto('http://127.0.0.1:3211/');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const setup=page.locator('#how-it-works');
 await setup.scrollIntoViewIfNeeded();
 await expect(setup.getByRole('heading',{name:'Your email. Your shop.'})).toBeVisible();
 await setup.getByRole('button',{name:'Next step',exact:true}).click();
 await expect(setup.getByRole('button',{name:'Set up your business',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(setup.getByText('Ada’s Wardrobe',{exact:true})).toBeVisible();
 await setup.getByRole('button',{name:'Add an order',exact:true}).focus();
 await page.keyboard.press('Enter');
 await expect(setup.getByRole('heading',{name:'Your first order.',exact:true})).toBeVisible();
 await setup.getByRole('button',{name:'Next step',exact:true}).click();
 await expect(setup.getByText('Order link ready to share',{exact:false})).toBeVisible();
 await expect(setup.getByRole('link',{name:/Set up my business/})).toHaveAttribute('href','/login');
 await setup.screenshot({path:test.info().outputPath('setup-demo.png'),animations:'disabled'});
 await setup.getByRole('button',{name:'Replay demo',exact:true}).click();
 await expect(setup.getByRole('heading',{name:'Your email. Your shop.'})).toBeVisible();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByLabel('Appearance').selectOption('dark');
 await setup.getByRole('button',{name:'Share & track',exact:true}).click();
 await expect(setup.getByRole('heading',{name:'Ready for your customer.'})).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await setup.screenshot({path:test.info().outputPath('setup-demo-dark.png'),animations:'disabled'});
});

test('shared links use the new social image',async({page,request})=>{
 await page.goto('http://127.0.0.1:3211/');
 const og=page.locator('meta[property="og:image"]');
 await expect(og).toHaveAttribute('content',/\/og-image\.png\?v=678ccd2cf1bb$/);
 const original=await readFile('public/og-image.png');
 await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content',String(original.readUInt32BE(16)));
 await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content',String(original.readUInt32BE(20)));
 await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content',await og.getAttribute('content') as string);
 for(const path of ['/og-image.png?v=678ccd2cf1bb','/social-image?v=orders-2']){
  const response=await request.get(`http://127.0.0.1:3211${path}`);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/png');
  expect((await response.body()).equals(original)).toBe(true);
 }
 await test.info().attach('social-preview',{body:original,contentType:'image/png'});
});

test('daily workflow explains payment choices and shows the receipt',async({page})=>{
 await page.goto('http://127.0.0.1:3211/');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const payments=page.locator('#payments');
 await payments.scrollIntoViewIfNeeded();
 await expect(payments.getByText('You confirm funds received',{exact:true})).toBeVisible();
 await payments.getByRole('button',{name:'Online checkout',exact:true}).click();
 await expect(payments.getByRole('button',{name:'Online checkout',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(payments.getByText('Confirmed through our payment provider',{exact:true})).toBeVisible();
 await payments.getByRole('button',{name:'Cash',exact:true}).focus();
 await page.keyboard.press('Enter');
 await expect(payments.getByText('You or an admin record the cash',{exact:true})).toBeVisible();
 await payments.screenshot({path:test.info().outputPath('payment-tour.png'),animations:'disabled'});
 const fulfilment=page.locator('#fulfilment');
 await fulfilment.getByRole('button',{name:'View receipt',exact:true}).click();
 await expect(fulfilment.getByRole('heading',{name:'Thank you, Ada.',exact:true})).toBeVisible();
 await expect(fulfilment.getByText('Total paid',{exact:true})).toBeVisible();
 await fulfilment.screenshot({path:test.info().outputPath('receipt-tour.png'),animations:'disabled'});
 await page.locator('#business-tools').screenshot({path:test.info().outputPath('business-tools.png'),animations:'disabled'});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByLabel('Appearance').selectOption('dark');
 await fulfilment.getByRole('button',{name:'Order progress',exact:true}).click();
 await expect(fulfilment.getByText('Rider details saved',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await fulfilment.screenshot({path:test.info().outputPath('fulfilment-dark.png'),animations:'disabled'});
});

test('balance demo explains deposits, existing debts and repeat payments', async ({page}) => {
 await page.goto('http://127.0.0.1:3211/');
 await page.getByRole('button',{name:'Essential only',exact:true}).click();
 const story=page.locator('#money-owed');
 const amount=story.locator('.balance-number > strong');
 await story.scrollIntoViewIfNeeded();
 await expect(amount).toHaveText('₦30,000');
 await story.getByRole('button',{name:'Record ₦10,000 deposit',exact:true}).click();
 await expect(amount).toHaveText('₦20,000');
 await expect(story.locator('.balance-ring strong')).toHaveText('33%');
 await expect(story.locator('.sample-toast')).toContainText('₦10,000 recorded');
 await story.getByRole('button',{name:'Close sample notification'}).click();
 await expect(story.locator('.sample-toast')).toHaveCount(0);
 await story.screenshot({path:test.info().outputPath('customer-balance-demo.png'),animations:'disabled'});
 await story.getByRole('button',{name:'Record ₦20,000 payment',exact:true}).click();
 await expect(amount).toHaveText('₦0');
 await expect(story.locator('.balance-badge')).toHaveText('Paid up');
 await expect(story.locator('.balance-history li')).toHaveCount(2);
 await expect(story.locator('.sample-toast')).toContainText('Balance cleared.');
 await story.getByRole('button',{name:'Replay example',exact:true}).click();
 await expect(amount).toHaveText('₦30,000');
 await expect(story.locator('.balance-history li')).toHaveCount(0);
 await story.getByRole('button',{name:'An existing debt',exact:true}).focus();
 await page.keyboard.press('Enter');
 await expect(amount).toHaveText('₦18,000');
 await expect(story.locator('.money-rule')).toContainText('separate from new sales');
 await story.getByRole('button',{name:'Record ₦6,000 payment',exact:true}).click();
 await expect(amount).toHaveText('₦12,000');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByLabel('Appearance').selectOption('dark');
 await story.getByRole('button',{name:'Record ₦12,000 payment',exact:true}).click();
 await expect(amount).toHaveText('₦0');
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await story.screenshot({path:test.info().outputPath('customer-balance-dark.png'),animations:'disabled'});
 await expect(page.locator('body')).not.toContainText(/paystack|supabase/i);
});
