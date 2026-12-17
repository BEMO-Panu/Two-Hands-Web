import {fail,string} from './security.js';

// Legacy orders and old clients may have no proposal. Never accept a partial one.
export function pickupInput(body,now){
 if(body.pickup===undefined)return undefined;
 const p=body.pickup;
 if(body.delivery==='shipping'||!p||typeof p!=='object'||Object.keys(p).some(k=>!['at','place','contact'].includes(k)))fail(400,'ข้อมูลนัดรับไม่ถูกต้อง');
 const at=string(p.at,'วันและเวลานัดรับ',{min:16,max:16});
 const wall=Date.parse(at+'Z');
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)||!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==at)fail(400,'วันและเวลานัดรับไม่ถูกต้อง');
 if(Date.parse(at+':00+07:00')<=now)fail(400,'กรุณาเลือกเวลานัดรับในอนาคตตามเวลาประเทศไทย');
 return {place:string(p.place,'จุดนัดรับ',{min:3,max:180}),at,contact:string(p.contact,'ช่องทางติดต่อ',{min:2,max:100})};
}
