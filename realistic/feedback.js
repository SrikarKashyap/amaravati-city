export function buildFeedbackDraft({type='Other',message='',includeView=true,context={}}={}){
 const text=message.trim();if(!text)throw Error('Enter your feedback.');
 const lines=[text];if(includeView){const url=new URL(context.url||'https://amaravati-city.onrender.com/');for(const key of ['verify','check'])url.searchParams.delete(key);lines.push('','Map: '+url.href);if(context.project)lines.push('Project: '+context.project);if(context.view)lines.push('View: '+context.view.join(', '));lines.push('Device: '+(context.mobile?'Mobile':'Desktop'));}
 const body=lines.join('\n'),subject='Amaravati feedback · '+type;
 return {body,subject,href:'mailto:srikar.kashyap@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)};
}
export const FEEDBACK_SLOW_MS=8000;
export const FEEDBACK_TIMEOUT_MS=60000;
export const FEEDBACK_DRAFT_KEY='amaravati.feedback.draft.v1';
export class FeedbackError extends Error{
 constructor(code,status=0){super(code);this.name='FeedbackError';this.code=code;this.status=status;}
}
export async function sendFeedback(draft,{fetchImpl=fetch,signal,honey='',timeoutMs=FEEDBACK_TIMEOUT_MS,slowMs=FEEDBACK_SLOW_MS,onSlow=()=>{}}={}){
 const controller=new AbortController();let timer,slowTimer,abort;
 const cancel=new Promise((_,reject)=>{
  abort=()=>{controller.abort();reject(new FeedbackError('cancelled'));};
  if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{controller.abort();reject(new FeedbackError('timeout'));},timeoutMs);
 });
 const request=async()=>{
  if(signal?.aborted)throw new FeedbackError('cancelled');
  let response;
  const payload={url:'https://formsubmit.co/ajax/660593d9ea7519d6df8cd3bcdea5c4e9',body:new URLSearchParams({_subject:draft.subject,message:draft.body,_url:'https://amaravati-city.onrender.com/',_template:'table',_honey:honey,...(draft.reference?{Reference:draft.reference}:{})})};
  try{response=await fetchImpl(payload.url,{
   method:'POST',headers:{Accept:'application/json'},signal:controller.signal,credentials:'omit',keepalive:true,
   body:payload.body
  });}catch(error){if(error instanceof FeedbackError)throw error;throw new FeedbackError('network');}
  if(!response.ok)throw new FeedbackError(response.status===429?'rate-limit':'service',response.status);
  let result;try{result=await response.json();}catch{throw new FeedbackError('response');}
  if(result.success!==true&&result.success!=='true')throw new FeedbackError('rejected');
 };
 slowTimer=setTimeout(()=>onSlow(),slowMs);
 try{await Promise.race([cancel,request()]);}finally{clearTimeout(timer);clearTimeout(slowTimer);signal?.removeEventListener('abort',abort);}
}
export function saveFeedbackDraft(storage,draft){try{storage?.setItem(FEEDBACK_DRAFT_KEY,JSON.stringify(draft));return true;}catch{return false;}}
export function loadFeedbackDraft(storage){try{const d=JSON.parse(storage?.getItem(FEEDBACK_DRAFT_KEY)||'null');return d&&typeof d.message==='string'?d:null;}catch{return null;}}
export const FEEDBACK_OUTBOX_KEY='amaravati.feedback.outbox.v1';
export function createFeedbackOutbox({storage,deliver=sendFeedback,now=Date.now,makeId=()=>crypto.randomUUID(),setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let running=false,timer=null;
 const read=()=>{const items=JSON.parse(storage.getItem(FEEDBACK_OUTBOX_KEY)||'[]');if(!Array.isArray(items))throw Error('Invalid outbox');return items;};
 const write=items=>{storage.setItem(FEEDBACK_OUTBOX_KEY,JSON.stringify(items));};
 const schedule=()=>{clearTimer(timer);timer=null;try{const items=read();if(items.length)timer=setTimer(()=>{void flush();},Math.max(1000,Math.min(...items.map(i=>Math.max(i.nextAttempt||0,i.leaseUntil||0)))-now()));}catch{}};
 async function flushUnlocked(){
  if(running)return;running=true;clearTimer(timer);timer=null;
  try{
   let item;while((item=read().find(i=>Math.max(i.nextAttempt||0,i.leaseUntil||0)<=now()))){
    const items=read(),stored=items.find(i=>i.id===item.id);if(!stored)continue;stored.leaseUntil=now()+FEEDBACK_TIMEOUT_MS+10000;write(items);
    try{await deliver({...item.draft,reference:item.id});write(read().filter(i=>i.id!==item.id));}
    catch{const latest=read(),retry=latest.find(i=>i.id===item.id);if(retry){retry.attempts=(retry.attempts||0)+1;retry.nextAttempt=now()+Math.min(86400000,120000*4**Math.min(retry.attempts-1,5));retry.leaseUntil=0;write(latest);}}
   }
  }catch{}finally{running=false;schedule();}
 }
 async function flush(){const locks=globalThis.navigator?.locks;if(locks)return locks.request('amaravati-feedback-outbox',{ifAvailable:true},lock=>lock?flushUnlocked():schedule());return flushUnlocked();}
 return {
  enqueue(draft){const items=read(),existing=items.find(i=>i.draft.body===draft.body&&i.draft.subject===draft.subject);if(existing)return existing.id;if(items.length>=100)throw Error('Outbox full');const id=makeId();items.push({id,draft:{subject:draft.subject,body:draft.body},createdAt:now(),attempts:0,nextAttempt:now(),leaseUntil:0});write(items);return id;},
  flush,
  wake(){clearTimer(timer);timer=setTimer(()=>{void flush();},0);},
  stop(){clearTimer(timer);timer=null;}
 };
}
export function installFeedback({showPanel,getContext,stop}){
 const $=s=>document.querySelector(s),form=$('#feedback-form'),status=$('#feedback-status'),button=form.querySelector('[type=submit]');let context={},submitting=false,storage;try{storage=localStorage;}catch{}
 const outbox=createFeedbackOutbox({storage});
 const fields=()=>({type:$('#feedback-type').value,message:$('#feedback-message').value,includeView:$('#feedback-context').checked});
 const save=()=>saveFeedbackDraft(storage,fields());
 const restore=()=>{const saved=loadFeedbackDraft(storage);if(saved&&!$('#feedback-message').value){$('#feedback-message').value=saved.message;if([...$('#feedback-type').options].some(o=>o.value===saved.type))$('#feedback-type').value=saved.type;$('#feedback-context').checked=saved.includeView!==false;}};
 const close=()=>{save();showPanel();$('#open-feedback').focus({preventScroll:true});};
 for(const id of ['feedback-message','feedback-type','feedback-context'])$('#'+id).addEventListener('input',()=>{save();status.textContent='';});
 $('#open-feedback').onclick=()=>{restore();context=getContext();stop();form.hidden=false;$('#feedback-confirmation').hidden=true;status.textContent='';showPanel('feedback');$('#feedback-message').focus({preventScroll:true});};
 $('#close-feedback').onclick=close;$('#feedback-done').onclick=close;
 form.onsubmit=event=>{
  event.preventDefault();if(submitting||!form.reportValidity())return;
  if(!$('#feedback-message').value.trim()){status.textContent='Enter your feedback.';$('#feedback-message').focus();return;}
  submitting=true;button.disabled=true;
  try{
   if(!$('#feedback-website').value)outbox.enqueue(buildFeedbackDraft({...fields(),context}));
   $('#feedback-message').value='';try{storage?.removeItem(FEEDBACK_DRAFT_KEY);}catch{}
   form.hidden=true;$('#feedback-confirmation').hidden=false;$('#feedback-done').focus({preventScroll:true});outbox.wake();
  }catch{status.textContent='Couldn’t save your feedback. Please try again.';}
  finally{submitting=false;button.disabled=false;}
 };
 addEventListener('online',()=>outbox.wake());addEventListener('storage',event=>{if(event.key===FEEDBACK_OUTBOX_KEY)outbox.wake();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)outbox.wake();});outbox.wake();
}
