import {test,expect,type Page} from '@playwright/test';
import {fixture} from './state';
const order={id:'00000000-0000-4000-8000-000000000010',revision:1,number:'ORD-0001',customer:{id:'00000000-0000-4000-8000-000000000020',name:'Ada',phone:'+2348012345678',orderCount:1,totalSpent:0},status:'awaiting_payment',paymentStatus:'unpaid',items:Array.from({length:25},(_,i)=>({description:`Product ${i+1}`,quantity:1,unitPrice:10000})),subtotal:250000,deliveryFee:0,total:250000,fulfilment:'pickup',createdAt:'2026-09-23T10:00:00Z',updatedAt:'2026-09-23T10:00:00Z',simulated:false,history:[]};
async function seed(page:Page,role='owner',paid=false){
 await page.addInitScript(data=>localStorage.setItem('test-business',JSON.stringify(data)),{...fixture,role,orders:[{...order,...(paid?{paymentStatus:'paid',status:'processing',received:order.total}:{} )}]});
 await page.goto(`/orders/${order.id}`);
}
test('order shortcuts stay visible above long orders and activity is one tap away',async({page})=>{
 await seed(page);
 const actions=page.getByRole('navigation',{name:'Order actions'});
 await expect(actions).toBeInViewport();
 for(const element of await actions.locator('button,a').all()){
  await expect(element).toBeInViewport();const box=await element.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(44);
 }
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await expect(actions).toBeInViewport();
 await actions.getByRole('button',{name:'Activity',exact:true}).click();
 const heading=page.getByRole('heading',{name:'Order activity'});
 await expect(heading).toBeFocused();await expect(heading).toBeInViewport();
 expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual((await actions.boundingBox())!.y+(await actions.boundingBox())!.height);
 await actions.getByRole('link',{name:'Edit order',exact:true}).click();await expect(page).toHaveURL(/\/edit$/);
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.getByRole('link',{name:'Business receipt',exact:true}).click();await expect(page).toHaveURL(/\/receipt$/);
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await page.screenshot({path:test.info().outputPath('order-toolbar.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('more actions opens an accessible panel with sharing, credit and cancellation',async({page})=>{
 await seed(page);
 const more=page.getByRole('button',{name:'More order actions'});
 await more.click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.getByRole('button',{name:'Sell on credit',exact:true})).toBeInViewport();
 await expect(dialog.getByRole('button',{name:'Cancel Order',exact:true})).toBeInViewport();
 await dialog.getByRole('button',{name:'Create customer status link'}).click();await expect(dialog.getByLabel('Customer status link')).toHaveValue(/\/o\//);
 await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(more).toBeFocused();
 await more.click();await dialog.getByRole('button',{name:'Sell on credit',exact:true}).click();await expect(dialog.getByLabel('Payment due date (optional)')).toBeVisible();
 await dialog.getByRole('button',{name:'Close',exact:true}).click();await expect(more).toBeFocused();
 expect(await page.evaluate(()=>document.body.style.overflow)).not.toBe('hidden');
 await more.click();page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'Cancel Order',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Cancel Order',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();await expect(page.getByText('Cancelled',{exact:true})).toBeVisible();
});
test('staff and paid orders keep editing locked while fulfilment remains reachable',async({page})=>{
 await seed(page,'staff',true);
 await expect(page.getByRole('button',{name:'Edit',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Mark Ready',exact:true})).toBeInViewport();
 await page.getByRole('button',{name:'Mark Ready',exact:true}).click();await expect(page.getByRole('button',{name:'Mark Picked Up',exact:true})).toBeInViewport();
 await page.getByRole('button',{name:'More order actions'}).click();await expect(page.getByRole('button',{name:'Sell on credit',exact:true})).toHaveCount(0);
});
test('shortcuts fit a narrow mobile viewport and the action panel can close',async({page})=>{
 await page.setViewportSize({width:320,height:568});await seed(page);
 await expect(page.getByRole('link',{name:'Edit order',exact:true})).toBeInViewport();
 await page.getByRole('button',{name:'More order actions'}).click();await expect(page.getByRole('dialog').getByRole('button',{name:'Close',exact:true})).toBeInViewport();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 await page.screenshot({path:test.info().outputPath('order-actions-mobile.png')});
});
