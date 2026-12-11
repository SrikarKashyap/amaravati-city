export function buildFeedbackDraft({type='Other',message='',includeView=true,context={}}={}){
 const text=message.trim();if(!text)throw Error('Enter your feedback.');
 const lines=[text];if(includeView){const url=new URL(context.url||'https://amaravati-city.onrender.com/');for(const key of ['verify','check'])url.searchParams.delete(key);lines.push('','Map: '+url.href);if(context.project)lines.push('Project: '+context.project);if(context.view)lines.push('View: '+context.view.join(', '));lines.push('Device: '+(context.mobile?'Mobile':'Desktop'));}
 const body=lines.join('\n'),subject='Amaravati feedback · '+type;
 return {body,subject,href:'mailto:srikar.kashyap@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)};
}
export async function sendFeedback(draft,{fetchImpl=fetch,signal,honey=''}={}){
 const response=await fetchImpl('https://formsubmit.co/ajax/660593d9ea7519d6df8cd3bcdea5c4e9',{
  method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},signal,
  body:JSON.stringify({_subject:draft.subject,message:draft.body,_url:'https://amaravati-city.onrender.com/',_template:'table',_honey:honey})
 });
 if(!response.ok)throw Error('Feedback delivery failed.');
 const result=await response.json();if(result.success!==true&&result.success!=='true')throw Error('Feedback delivery failed.');
}
export function installFeedback({showPanel,getContext,stop}){
 const $=s=>document.querySelector(s);let context={},sending=false;const draft=()=>buildFeedbackDraft({type:$('#feedback-type').value,message:$('#feedback-message').value,includeView:$('#feedback-context').checked,context});
 $('#open-feedback').onclick=()=>{context=getContext();stop();showPanel('feedback');if(!sending)$('#feedback-status').textContent='';$('#feedback-message').focus({preventScroll:true});};
 $('#close-feedback').onclick=()=>{showPanel();$('#open-feedback').focus({preventScroll:true});};
 $('#feedback-form').onsubmit=async event=>{
  event.preventDefault();const form=$('#feedback-form'),status=$('#feedback-status'),button=form.querySelector('[type=submit]');if(sending||!form.reportValidity())return;
  if(!$('#feedback-message').value.trim()){status.textContent='Enter your feedback.';$('#feedback-message').focus();return;}
  const content=draft(),message=$('#feedback-message').value,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  sending=true;button.disabled=true;button.textContent='Sending…';form.setAttribute('aria-busy','true');status.textContent='';
  try{await sendFeedback(content,{signal:controller.signal,honey:$('#feedback-website').value});if($('#feedback-message').value===message)$('#feedback-message').value='';status.textContent='Feedback sent. Thank you.';}
  catch{status.textContent='Couldn’t send. Try again or copy your feedback.';}
  finally{clearTimeout(timer);sending=false;button.disabled=false;button.textContent='Send feedback';form.setAttribute('aria-busy','false');}
 };
 $('#copy-feedback').onclick=async()=>{try{if(!$('#feedback-form').reportValidity())return;await navigator.clipboard.writeText(draft().body);$('#feedback-status').textContent='Copied';}catch{$('#feedback-status').textContent='Copy unavailable';}};
}
