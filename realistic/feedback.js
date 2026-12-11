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
  const payload={url:'https://formsubmit.co/ajax/660593d9ea7519d6df8cd3bcdea5c4e9',body:new URLSearchParams({_subject:draft.subject,message:draft.body,_url:'https://amaravati-city.onrender.com/',_template:'table',_honey:honey})};
  try{response=await fetchImpl(payload.url,{
   method:'POST',headers:{Accept:'application/json'},signal:controller.signal,credentials:'omit',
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
export function installFeedback({showPanel,getContext,stop}){
 const $=s=>document.querySelector(s),form=$('#feedback-form'),status=$('#feedback-status'),button=form.querySelector('[type=submit]'),copy=$('#copy-feedback');let context={},sending=false,attempt=null,storage;try{storage=localStorage;}catch{}
 const fields=()=>({type:$('#feedback-type').value,message:$('#feedback-message').value,includeView:$('#feedback-context').checked});
 const draft=()=>buildFeedbackDraft({...fields(),context});
 const save=()=>saveFeedbackDraft(storage,{...fields(),attempt});
 const showPending=()=>{status.textContent='Awaiting delivery confirmation…';status.dataset.state='pending';button.textContent='Awaiting confirmation';copy.disabled=false;};
 const restore=()=>{const saved=loadFeedbackDraft(storage);if(saved&&!$('#feedback-message').value){attempt=saved.attempt||null;$('#feedback-message').value=saved.message;if([...$('#feedback-type').options].some(o=>o.value===saved.type))$('#feedback-type').value=saved.type;$('#feedback-context').checked=saved.includeView!==false;}};
 for(const id of ['feedback-message','feedback-type','feedback-context'])$('#'+id).addEventListener('input',()=>{if(!sending){attempt=null;status.textContent='';button.textContent='Send feedback';}save();});
 $('#open-feedback').onclick=()=>{restore();context=getContext();stop();showPanel('feedback');if(sending&&status.dataset.state==='pending')showPending();else if(!sending){if(attempt?.message===$('#feedback-message').value&&attempt.state!=='error'){status.textContent='Confirmation unavailable. Your feedback may already have been delivered.';status.dataset.state='unconfirmed';button.textContent='Send again';}else{status.textContent='';button.textContent='Send feedback';}}$('#feedback-message').focus({preventScroll:true});};
 $('#close-feedback').onclick=()=>{save();showPanel();$('#open-feedback').focus({preventScroll:true});};
 form.onsubmit=async event=>{
  event.preventDefault();if(sending||!form.reportValidity())return;
  if(!$('#feedback-message').value.trim()){status.textContent='Enter your feedback.';$('#feedback-message').focus();return;}
  const content=draft(),message=$('#feedback-message').value,started=performance.now();attempt={message,state:'pending',at:Date.now()};const saved=save();
  sending=true;button.disabled=copy.disabled=true;button.textContent='Sending…';form.setAttribute('aria-busy','true');status.textContent='';status.dataset.state='sending';
  try{await sendFeedback(content,{honey:$('#feedback-website').value,onSlow:showPending});attempt=null;if($('#feedback-message').value===message){$('#feedback-message').value='';try{storage?.removeItem(FEEDBACK_DRAFT_KEY);}catch{}}else save();status.textContent='Feedback sent. Thank you.';status.dataset.state='sent';}
  catch(error){const retained=saved?'Your draft is saved.':'Your message is still here.';const uncertain=!['rejected','rate-limit'].includes(error.code);status.textContent=(uncertain?'Confirmation unavailable. Your feedback may already have been delivered.':error.code==='rate-limit'?'Too many attempts. Try again shortly.':'The feedback service did not accept this message.')+' '+retained;status.dataset.state=uncertain?'unconfirmed':'error';attempt={message,state:status.dataset.state,at:Date.now()};save();console.warn('Feedback delivery:',error.code||'error',error.status||0);}
  finally{sending=false;button.disabled=copy.disabled=false;button.textContent=status.dataset.state==='unconfirmed'?'Send again':'Send feedback';form.setAttribute('aria-busy','false');status.dataset.durationMs=String(Math.round(performance.now()-started));}
 };
 copy.onclick=async()=>{try{if(!form.reportValidity())return;await navigator.clipboard.writeText(draft().body);status.textContent='Copied';}catch{status.textContent='Copy unavailable';}};
}
