export function buildFeedbackDraft({type='Other',message='',includeView=true,context={}}={}){
 const text=message.trim();if(!text)throw Error('Enter your feedback.');
 const lines=[text];if(includeView){const url=new URL(context.url||'https://amaravati-city.onrender.com/');for(const key of ['verify','check'])url.searchParams.delete(key);lines.push('','Map: '+url.href);if(context.project)lines.push('Project: '+context.project);if(context.view)lines.push('View: '+context.view.join(', '));lines.push('Device: '+(context.mobile?'Mobile':'Desktop'));}
 const body=lines.join('\n'),subject='Amaravati feedback · '+type;
 return {body,href:'mailto:srikar.kashyap@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)};
}
export function installFeedback({showPanel,getContext,stop}){
 const $=s=>document.querySelector(s);let context={};const draft=()=>buildFeedbackDraft({type:$('#feedback-type').value,message:$('#feedback-message').value,includeView:$('#feedback-context').checked,context});
 $('#open-feedback').onclick=()=>{context=getContext();stop();showPanel('feedback');$('#feedback-status').textContent='';$('#feedback-message').focus({preventScroll:true});};
 $('#close-feedback').onclick=()=>{showPanel();$('#open-feedback').focus({preventScroll:true});};
 $('#feedback-form').onsubmit=event=>{event.preventDefault();if(!$('#feedback-form').reportValidity())return;location.href=draft().href;};
 $('#copy-feedback').onclick=async()=>{try{if(!$('#feedback-form').reportValidity())return;await navigator.clipboard.writeText(draft().body);$('#feedback-status').textContent='Copied';}catch{$('#feedback-status').textContent='Copy unavailable';}};
}
