const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
const page=await browser.newPage({viewport:{width:1360,height:920},timezoneId:'Asia/Kolkata',reducedMotion:'reduce',serviceWorkers:'block'});
const errors=[];
page.on("pageerror",e=>{console.log(e.message);errors.push(e.message)});
await page.route('**/*',route=>{
const file=new URL(route.request().url()).pathname.split('/').pop();
if(['app.js','staff.js','style.css','index.html','brand.css','vendorflow-icon.svg'].includes(file))return route.fulfill({path:file});
if(file.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
return route.fulfill({status:204});
});
await page.clock.install({time:new Date('2026-12-31T18:28:30.000Z')});
await page.clock.pauseAt(new Date('2026-12-31T18:29:30Z'));
await page.goto('https://example.test/index.html');
await page.evaluate(()=>{
 window.loadStaffData=null;
 showApp();
 data.vendors=[{id:'1',name:'Sample A',opening_balance:342500},{id:'2',name:'Sample B',opening_balance:200}];
 data.invoices=[{id:'inv',vendor_id:'1',amount:340560.50,invoice_date:'2026-11-03'}];
 const dates=[['2026-12-01','45326.55'],['2026-12-31','80000.00'],['2026-12-11','-1200.00'],['2025-12-01','320'],['2026-11-30','920.25'],['2027-01-01','52.75'],[null,'14']];
 data.payments=dates.map(([payment_date,amount],i)=>({id:'p'+i,vendor_id:i%2?'2':'1',amount,payment_date,created_at:'2026-12-01',mode:'CASH'}));
 render();
});
const get=id=>page.locator('#'+id).textContent();
assert.equal(await get('pc'),'7');
assert.equal(await get('paymentMonth'),'December 2026');
assert.equal(await get('paidThisMonth'),'₹1,24,126.55');
assert.equal(await get('due'),'₹5,57,826.95');
assert.equal(await page.locator('.month:last-child .payment').getAttribute('title'),'Payments ₹1,24,126.55');
console.log('Signed payments, dates, count, chart and outstanding verified');
const stats=page.locator('.stats');
for(const [width,theme] of [[1360,'light'],[1000,'dark'],[820,'light'],[600,'light'],[412,'light'],[390,'dark'],[360,'light'],[320,'dark']]){
 await page.setViewportSize({width,height:960});
 await page.evaluate(theme=>{document.documentElement.dataset.theme=theme},theme);
 const rects=await stats.locator('article').evaluateAll(nodes=>nodes.map(a=>{const r=a.getBoundingClientRect(),b=a.querySelector("b");return [r.x,r.y,r.width,r.height,b.clientHeight,Math.round(parseFloat(getComputedStyle(b).lineHeight)),a.scrollWidth-a.clientWidth]}));
 console.log(width,JSON.stringify(rects.slice(3)));
 assert.equal(rects[3][1],rects[4][1]);
 assert(rects[4][0]>rects[3][0]);assert(rects[4][0]+rects[4][2]<=width);
 await stats.screenshot({path:'stats'+width+'.png',animations:'disabled'});
}
const tamil=fs.readFileSync('node_modules/@fontsource/noto-sans-tamil/files/noto-sans-tamil-tamil-400-normal.woff2').toString('base64');
await page.addStyleTag({content:"@font-face{font-family:Tamil;src:url(data:font/woff2;base64,"+tamil+") format('woff2');unicode-range:U+0B80-0BFF}html:lang(ta) .stats{font-family:Tamil,system-ui,sans-serif}"});
await page.evaluate(()=>document.querySelector('[data-language-toggle]').click());
console.log('Tamil:',await page.locator('.paid-month').innerText());
assert.equal(await page.locator('.paid-month span').textContent(),'இந்த மாதம் செலுத்தியது');
assert.match(await get('paymentMonth'),/டிசம்பர்/);
await stats.screenshot({path:'tamil.png',animations:'disabled'});
await page.evaluate(()=>document.querySelector('[data-language-toggle]').click());
assert.equal(await get('paymentMonth'),'December 2026');
await page.clock.fastForward(31000);
assert.equal(await get('paidThisMonth'),'₹52.75');
assert.equal(await get('paymentMonth'),'January 2027');
await page.evaluate(()=>{data.payments=[];render()});
assert.equal(await get('paidThisMonth'),'₹0.00');
await page.evaluate(()=>{data.payments.push({payment_date:'2027-01-01',amount:-1200, vendor_id:'1'});render()});
assert.equal(await get('paidThisMonth'),'₹-1,200.00');
await page.evaluate(()=>{data.payments[0].amount=10000000.25;render()});
await stats.screenshot({path:'large.png',animations:'disabled'});
assert(await page.locator('.stat-amount b').evaluateAll(els=>els.every(el=>el.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))),'Large totals should fit on a single line at 320px');
assert.deepEqual(errors,[]);
console.log('EN/TA, month rollover in India, empty month, negative net payments and rerender passed.');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
