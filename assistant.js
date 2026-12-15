/* VendorFlow read-only AI assistant with optional browser speech features. */
(()=>{
 const $=id=>document.getElementById(id);
 let client=null,busy=false,history=[],recognition=null;
 const root=$('vfAiRoot'),panel=$('vfAiPanel'),messages=$('vfAiMessages'),form=$('vfAiForm'),input=$('vfAiInput'),send=$('vfAiSend'),mic=$('vfAiMic'),voiceLang=$('vfAiVoiceLang');
 if(!root||!panel||!form)return;
 const addMessage=(role,text)=>{
  const item=document.createElement('div');item.className='vf-ai-message '+role;
  const label=document.createElement('span');label.className='vf-ai-message-label';label.textContent=role==='user'?'You':'VendorFlow AI';
  const body=document.createElement('p');body.textContent=text;
  item.append(label,body);messages.append(item);messages.scrollTop=messages.scrollHeight;return body;
 };
 const setBusy=value=>{busy=value;send.disabled=value;input.disabled=value;send.textContent=value?'Thinking…':'Send';};
 const say=text=>{
  if(!('speechSynthesis'in window))return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=/[\u0B80-\u0BFF]/.test(text)?'ta-IN':'en-IN';
  window.speechSynthesis.speak(utterance);
 };
 const ask=async question=>{
  const clean=String(question||'').trim();if(!clean||busy||!client)return;
  addMessage('user',clean);input.value='';setBusy(true);
  const placeholder=addMessage('assistant','Checking your permitted VendorFlow records…');
  try{
   const {data,error}=await client.functions.invoke('vendorflow-assistant',{body:{question:clean,history:history.slice(-6)}});
   if(error)throw error;
   if(!data?.answer)throw new Error(data?.error||'The assistant returned an empty response.');
   placeholder.textContent=data.answer;
   history.push({role:'user',content:clean},{role:'assistant',content:data.answer});
   history=history.slice(-8);
  }catch(error){
   placeholder.textContent='I could not answer that right now. '+(error?.message||'Please try again.');
  }finally{setBusy(false);input.focus();}
 };
 $('vfAiToggle').addEventListener('click',()=>{panel.hidden=!panel.hidden;if(!panel.hidden)input.focus();});
 $('vfAiClose').addEventListener('click',()=>{panel.hidden=true;if(recognition)recognition.stop();});
 form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
 document.querySelectorAll('[data-vf-ai-prompt]').forEach(button=>button.addEventListener('click',()=>ask(button.dataset.vfAiPrompt)));
 mic.addEventListener('click',()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){addMessage('assistant','Voice input is not supported in this browser. You can type your question instead.');return;}
  if(recognition){recognition.stop();recognition=null;mic.classList.remove('recording');return;}
  recognition=new SpeechRecognition();recognition.lang=voiceLang.value||'en-IN';recognition.interimResults=false;recognition.maxAlternatives=1;
  recognition.onresult=e=>{input.value=(input.value+' '+e.results[0][0].transcript).trim();input.focus();};
  recognition.onerror=()=>addMessage('assistant','I could not hear that clearly. Please try again or type your question.');
  recognition.onend=()=>{recognition=null;mic.classList.remove('recording');};
  mic.classList.add('recording');recognition.start();
 });
 $('vfAiSpeak').addEventListener('click',()=>{
  const last=messages.querySelector('.vf-ai-message.assistant:last-child p');
  if(last)say(last.textContent);
 });
 window.initVendorFlowAssistant=function(supabaseClient){
  client=supabaseClient;root.hidden=false;
 };
 window.stopVendorFlowAssistant=function(){
  if(recognition)recognition.stop();
  if('speechSynthesis'in window)window.speechSynthesis.cancel();
  client=null;root.hidden=true;panel.hidden=true;history=[];
 };
})();