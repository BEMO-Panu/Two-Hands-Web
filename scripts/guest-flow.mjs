import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
for(const width of [1440,390,320]){
 const p=await browser.newPage({viewport:{width,height:900}});
 p.setDefaultTimeout(10000);
 p.on('pageerror',e=>console.log(e.message));
 await p.goto(process.argv[2]||'http://localhost:4173/',{waitUntil:'domcontentloaded'});
 const click=async action=>{
  await p.locator('[data-teach="'+action+'"]').first().click();
 };
 const submit=()=>p.locator('#work-form [type=submit]').click();
 const check=async()=>{
  const size=await p.locator('#modal').evaluate(m=>[m.scrollWidth,m.clientWidth]);
  assert(size[0]<=size[1]+1,JSON.stringify(size));
 };
 try{
 await p.locator('#try-market').click();
 await p.locator('[data-teach=sell]').waitFor();
 await check();

 await click('sell');
 await p.fill('[name=title]','เก้าอี้ไม้มือสอง');
 await p.fill('textarea[name=description]','สภาพดี มีรอยเล็กน้อยที่ขาเก้าอี้');
 await p.fill('[name=price]','450');
 await submit();
 await p.locator('.trial-card').filter({hasText:'เก้าอี้ไม้มือสอง'}).click();
 await click('add');await click('checkout');await submit();
 await click('decline');await p.getByText(/จำลองชำระไม่ผ่าน ยัง/).waitFor();
 await click('paid');await click('sales');await click('prepare');await click('ready');await click('orders');
 await click('receive');await p.locator('#work-form [type=checkbox]').check();await submit();
 await click('review');await p.locator('label[for=review-star-4]').click();
 await p.fill('[name=comment]','ตรงตามรายละเอียด นัดรับสะดวก');
 await p.mouse.move(0,0);
 await p.waitForFunction(()=>document.querySelectorAll('.review-stars label').length===5 &&
  [...document.querySelectorAll('.review-stars label')].filter(el=>getComputedStyle(el).color==='rgb(229, 161, 62)').length===4);
 await check();

 await submit();await p.getByText(/รีวิวแล้ว/).waitFor();
 await check();assert.equal(await p.locator('[data-teach=review]').count(),0);
 await p.reload({waitUntil:'domcontentloaded'});await p.click('#try-market');await click('orders');
 await p.getByText('ตรงตามรายละเอียด นัดรับสะดวก').waitFor();
 console.log('PASS',width);await p.close();
 }catch(e){console.log((await p.locator('#modal').innerText()).slice(-450));throw e}
}
}finally{await browser.close()}
