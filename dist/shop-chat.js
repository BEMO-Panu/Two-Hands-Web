export function animateCart(button, image, target) {
  if (!button?.isConnected || !target) return;
  button.textContent = '✓ เพิ่มแล้ว';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = (image || button).getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const badge = document.createElement('div');
  badge.className = 'cart-flight';
  badge.setAttribute('aria-hidden','true');
  if (image?.naturalWidth) badge.append(image.cloneNode());
  else badge.textContent = '+1';
  badge.setAttribute('popover','manual');document.body.append(badge);
  try { badge.showPopover?.(); } catch { badge.remove();return; }
  const x = from.left + from.width / 2 - 28;
  const y = from.top + from.height / 2 - 28;
  const endX = to.left + to.width / 2 - 28;
  const endY = to.top + to.height / 2 - 28;
  const flight = badge.animate([
    {transform:'translate('+x+'px,'+y+'px) scale(1.25)'},
    {transform:'translate('+((x+endX)/2)+'px,'+(Math.min(y,endY)-12)+'px) scale(.9)'},
    {transform:'translate('+endX+'px,'+endY+'px) scale(.25)',opacity:.4}
  ],{duration:520,easing:'ease-in-out'});
  return flight.finished.catch(()=>{}).finally(()=>{
    badge.remove();
    target.animate([{transform:'scale(1)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:260});
  });
}

export function createShopChat({api,openModal,esc,requireUser}) {
  const when = at => new Date(at).toLocaleString('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  function inbox(){
    if(!requireUser())return;
    openModal('กล่องข้อความ','<button class="button primary" data-action="chat-new"><span data-icon="chat"></span>เริ่มแชทใหม่</button><div id="chat-list">กำลังโหลด…</div>');
    const list=document.querySelector('#chat-list');
    async function refresh(){
      try{
        const {threads}=await api('/chats');
        if(!list.isConnected)return;
        const html=threads.map(t=>`<button class="chat-thread" type="button">
          <strong>${esc(t.name)} · ${esc(t.title)}</strong><time>${when(t.at)}</time>
          <span>${t.mine?'คุณ · ':''}${esc(t.last)}</span></button>`).join('')||'<p>ยังไม่มีข้อความ กด “เริ่มแชทใหม่” แล้วเลือกสินค้าที่สนใจ</p>';
        if(list.innerHTML!==html)list.innerHTML=html;
        list.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>room(threads[i]));
      }catch(err){list.textContent=err.message;}
      if(list.isConnected)setTimeout(()=>{if(list.isConnected)refresh()},10000);
    }
    refresh();
  }
  function room({name,title,productId,buyerId,trial}){
    if(!trial&&!requireUser())return;
    const path='/chats/'+productId+(buyerId?'/'+buyerId:'');
    openModal(name,`<section class="chat-room">
      <button class="text-button" id="chat-back">← ${trial?(trial.backLabel||'เมนูทดลอง'):'กล่องข้อความ'}</button>

      ${trial?'<button class="button outline" id="chat-switch">สลับบทบาท</button>':''}
      <strong>${esc(title)}${trial?.backLabel?'<small class="sample-chat-note">ร้านจำลอง · สลับบทบาทเพื่อตอบเอง ข้อความหายเมื่อโหลดหน้าใหม่</small>':''}</strong>
      <div class="chat-log" role="log" aria-live="polite">กำลังโหลด…</div>
      <form class="chat-compose"><textarea rows="2" maxlength="2000" required aria-label="ข้อความ" placeholder="พิมพ์ข้อความ…"></textarea><button class="button primary">ส่ง</button></form>
      <small role="alert"></small></section>`,trial?'บทสนทนาจำลอง':'TWO-HANDS · แชทส่วนตัว');
    const panel=document.querySelector('.chat-room');
    const log=panel.querySelector('.chat-log'),form=panel.querySelector('form'),input=form.querySelector('textarea'),error=panel.querySelector('small');
    panel.querySelector('#chat-back').onclick=trial?trial.back:inbox;
    if(trial)panel.querySelector('#chat-switch').onclick=trial.swap;
    let version=0,last='',pending;
    async function update(body){
      const current=++version;
      const {messages}=trial?trial.request(body):await api(path,body?'POST':'GET',body);
      if(!panel.isConnected||current!==version)return;
      if(body||!pending)error.textContent='';
      const html=messages.map(m=>`<div class="chat-bubble ${m.mine?'mine':''}"><span>${esc(m.text)}</span><time>${when(m.at)}</time></div>`).join('')||'<p>เริ่มสนทนาเกี่ยวกับสินค้าชิ้นนี้</p>';
      if(last===html)return;
      const follow=!last||body||log.scrollHeight-log.clientHeight-log.scrollTop<50;
      log.innerHTML=last=html;
      if(follow)log.scrollTop=log.scrollHeight;
    }
    async function poll(){
      if(!panel.isConnected)return;
      try{if(!document.hidden&&!input.disabled)await update();}
      catch(e){error.textContent=e.message;if(!last)log.textContent='โหลดข้อความไม่ได้';}
      if(!trial&&panel.isConnected)setTimeout(poll,5000);
    }
    form.onsubmit=async e=>{
      e.preventDefault();
      const text=input.value.trim();
      if(!text||input.disabled)return;
      if(pending?.text!==text)pending={text,requestId:crypto.randomUUID()};
      input.disabled=form.querySelector('button').disabled=true;
      try{await update(pending);pending=null;input.value='';}
      catch(err){error.textContent=err.message;}
      finally{input.disabled=form.querySelector('button').disabled=false;if(panel.isConnected)input.focus();}
    };
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}
    };
    poll();
  }
  return {inbox,room};
}
