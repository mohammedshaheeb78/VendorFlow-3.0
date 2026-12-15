let db=null,data={vendors:[],invoices:[],payments:[]},editing=null,channel=null;
const $=x=>document.getElementById(x),cash=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showApp(){ $('setup').hidden=true;$('app').hidden=false;$('logout').hidden=false; }
function showSetup(message=''){ $('setup').hidden=false;$('app').hidden=true;$('logout').hidden=true;if(message)$('msg').textContent=message; }
function tab(t){document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!==t);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t))}
window.tab=tab;
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function name(id){return data.vendors.find(v=>v.id===id)?.name||'Vendor'}
function bal(v){return +v.opening_balance+data.invoices.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)-data.payments.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)}
function localDateKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dateLabel(s){if(!s)return '';const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
function dayDifference(from,to){const [fy,fm,fd]=from.split('-').map(Number),[ty,tm,td]=to.split('-').map(Number);return Math.round((Date.UTC(ty,tm-1,td)-Date.UTC(fy,fm-1,fd))/86400000)}
const paymentModes=[['UPI','UPI','./assets/payment-upi-v2.svg'],['NEFT','NEFT','./assets/payment-neft.svg'],['CHEQUE','CHEQUE','./assets/payment-cheque.svg'],['CASH','CASH','./assets/payment-cash-v2.svg']];
function paymentModeMarkup(mode,compact=false){const item=paymentModes.find(x=>x[0]===String(mode||'').toUpperCase());if(!item)return esc(mode||'Choose payment mode');return '<img src="'+item[2]+'" alt="" class="payment-mode-logo'+(compact?' compact':'')+'"><span>'+item[1]+'</span>'}
function paymentModeBadge(mode){const key=String(mode||'').toUpperCase();const item=paymentModes.find(x=>x[0]===key);return '<span class="payment-mode-pill mode-'+(item?key.toLowerCase():'other')+'">'+(item?paymentModeMarkup(key,true):esc(mode||'Payment'))+'</span>'}
function creditPeriodLabel(x){if(!x.due_date)return 'Credit period not set';const invoiceDate=String(x.invoice_date||'').slice(0,10),dueDate=String(x.due_date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate))return 'Credit period unavailable';const days=dayDifference(invoiceDate,dueDate);return 'Credit period: '+days+' '+(Math.abs(days)===1?'day':'days')}
function renderVendorDues(){
 const host=$('vendorDuesList');if(!host)return;
 const today=localDateKey(),cutoff=new Date();cutoff.setDate(cutoff.getDate()+7);const limit=localDateKey(cutoff);
 const items=data.invoices.map(x=>({...x,_dueKey:String(x.due_date||'').slice(0,10),_vendor:data.vendors.find(v=>v.id===x.vendor_id)}))
  .filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x._dueKey)&&x._dueKey<=limit&&x._vendor&&bal(x._vendor)>0)
  .sort((a,b)=>a._dueKey.localeCompare(b._dueKey));
 if(!items.length){host.innerHTML='<p class="vendor-dues-empty">No outstanding invoices due in the next 7 days.</p>';return}
 host.innerHTML=items.map(x=>{const delta=dayDifference(today,x._dueKey);const overdue=delta<0;const dueToday=delta===0;const status=overdue?'Overdue':dueToday?'Due today':'Upcoming';const cls=overdue?'overdue':dueToday?'due-today':'due-soon';return '<article class="vendor-due-row"><div class="vendor-due-main"><strong>'+esc(x._vendor.name)+'</strong><span>'+esc(x.invoice_no||'Invoice')+' · Invoice '+esc(dateLabel(x.invoice_date))+' · Due '+esc(dateLabel(x._dueKey))+'</span><span class="credit-period-pill">'+esc(creditPeriodLabel(x))+'</span></div><div class="vendor-due-side"><b>'+cash(x.amount)+'</b><span class="vendor-due-status '+cls+'">'+status+'</span></div></article>'}).join('');
}
function render(){
 $('vc').textContent=data.vendors.length;$('ic').textContent=data.invoices.length;$('pc').textContent=data.payments.length;
 $('due').textContent=cash(data.vendors.reduce((a,v)=>a+bal(v),0));
 draw('vendors');draw('invoices');draw('payments');renderVendorDues();
 const old=$('lv').value;$('lv').innerHTML=data.vendors.map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join('');if(data.vendors.some(v=>v.id===old))$('lv').value=old;ledger();charts();
}
function charts(){
 const months=[];const now=new Date();
 for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({key:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),label:d.toLocaleDateString('en-IN',{month:'short'}),inv:0,pay:0})}
 data.invoices.forEach(x=>{const d=(x.invoice_date||'').slice(0,7),m=months.find(a=>a.key===d);if(m)m.inv+=+x.amount});
 data.payments.forEach(x=>{const d=(x.payment_date||'').slice(0,7),m=months.find(a=>a.key===d);if(m)m.pay+=+x.amount});
 const max=Math.max(1,...months.flatMap(m=>[m.inv,m.pay]));
 $('activityChart').innerHTML=months.map(m=>`<div class="month"><div class="bars"><div class="bar invoice" title="Invoices ${cash(m.inv)}" style="height:${Math.max(3,m.inv/max*100)}%"></div><div class="bar payment" title="Payments ${cash(m.pay)}" style="height:${Math.max(3,m.pay/max*100)}%"></div></div><small>${m.label}</small></div>`).join('');
 const ranked=data.vendors.map(v=>({name:v.name,balance:bal(v)})).filter(v=>v.balance>0).sort((a,b)=>b.balance-a.balance).slice(0,5),top=Math.max(1,...ranked.map(x=>x.balance));
 $('vendorChart').innerHTML=ranked.length?ranked.map(x=>`<div class="rank"><div class="rank-top"><span>${esc(x.name)}</span><b>${cash(x.balance)}</b></div><div class="rank-track"><div class="rank-fill" style="width:${Math.max(2,x.balance/top*100)}%"></div></div></div>`).join(''):'<p class="muted">No outstanding balances yet.</p>';
}
function draw(t){const html=data[t].map(x=>{let title=t==='vendors'?x.name:t==='invoices'?x.invoice_no+' · '+name(x.vendor_id):name(x.vendor_id)+' · '+cash(x.amount);let sub=t==='vendors'?'Opening '+cash(x.opening_balance)+' · Balance '+cash(bal(x)):t==='invoices'?(dateLabel(x.invoice_date)||'Invoice date not set')+' · Due '+(dateLabel(x.due_date)||'Not set')+' · '+cash(x.amount):(x.payment_date||'');const credit=t==='invoices'?'<div class="credit-period-wrap"><span class="credit-period-pill">'+esc(creditPeriodLabel(x))+'</span></div>':'';const mode=t==='payments'?paymentModeBadge(x.mode):'';const account=t==='payments'&&x.account_name?'<small>Account: '+esc(x.account_name)+'</small>':'';return `<article class="record"><b>${esc(title)}</b><small>${esc(sub)}</small>${account}${mode}${credit}<div class="rowactions"><button onclick="edit('${t}','${x.id}')" class="secondary">Edit</button><button class="danger" onclick="del('${t}','${x.id}')">Delete</button></div></article>`}).join('')||'<p class="muted">No records yet. Tap the Add button to create your first record.</p>';$ (t+'List').innerHTML=html}
function ledger(){let id=$('lv').value,v=data.vendors.find(x=>x.id===id);if(!v){$('ledgerList').innerHTML='<p class="muted">Add a vendor to begin.</p>';return}const invoices=data.invoices.filter(x=>x.vendor_id===id).reduce((a,x)=>a+ +x.amount,0),payments=data.payments.filter(x=>x.vendor_id===id).reduce((a,x)=>a+ +x.amount,0);$('ledgerList').innerHTML=`<div class="ledger-summary-head"><div><span class="ledger-eyebrow">ACCOUNT SUMMARY</span><h3>${esc(v.name)}</h3><p>Balance movement for this vendor</p></div><span class="ledger-summary-mark">₹</span></div><div class="ledger-balance-grid"><article class="ledger-balance-card ledger-opening"><span class="ledger-card-icon">◷</span><small>Opening balance</small><strong>${cash(v.opening_balance)}</strong><em>Starting amount</em></article><article class="ledger-balance-card ledger-invoices"><span class="ledger-card-icon">▤</span><small>Total invoices</small><strong>${cash(invoices)}</strong><em>Added to balance</em></article><article class="ledger-balance-card ledger-payments"><span class="ledger-card-icon">↗</span><small>Total payments</small><strong>${cash(payments)}</strong><em>Received / paid</em></article><article class="ledger-balance-card ledger-closing"><span class="ledger-card-icon">✓</span><small>Closing balance</small><strong>${cash(bal(v))}</strong><em>Current outstanding</em></article></div><p class="ledger-formula">Closing balance = Opening balance + Invoices − Payments</p>`}
$('lv').onchange=ledger;
const fields={vendors:[['name','Vendor name','text'],['code','Vendor code','text'],['phone','Phone','text'],['gstin','GSTIN','text'],['opening_balance','Opening balance','number']],invoices:[['vendor_id','Vendor','vendor'],['invoice_no','Invoice number','text'],['invoice_date','Invoice date','date'],['due_days','Due days','due_days'],['due_date','Due date','computed_date'],['amount','Amount','number']],payments:[['vendor_id','Vendor','vendor'],['payment_date','Payment date','date'],['amount','Amount','number'],['account_name','Account name (optional)','text'],['mode','Payment mode','payment_mode'],['reference','Reference','text']]};
function addDaysToDate(date,days){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||''))||!Number.isInteger(days)||days<1)return '';const [y,m,d]=date.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d+days));return dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0')+'-'+String(dt.getUTCDate()).padStart(2,'0')}
function invoiceDueDays(x){if(!x.invoice_date||!x.due_date)return '';const days=dayDifference(String(x.invoice_date).slice(0,10),String(x.due_date).slice(0,10));return days>=1?String(days):''}
window.add=t=>{if(t!=='vendors'&&!data.vendors.length)return alert('Please add a vendor first.');open(t)};
function open(t,id){editing={t,id};let x=id?data[t].find(a=>a.id===id):{};$('dt').textContent=(id?'Edit ':'Add ')+t.slice(0,-1);$('fields').innerHTML=fields[t].map(([k,l,kind])=>{if(kind==='vendor')return `<label>${l}<select name="${k}" required>${data.vendors.map(v=>`<option value="${v.id}" ${x[k]===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`;if(kind==='payment_mode'){const selected=String(x[k]||'').toUpperCase();return `<label>${l}<div class="payment-mode-select" id="paymentModeSelect"><input type="hidden" name="mode" id="paymentModeValue" value="${esc(selected)}"><button type="button" class="payment-mode-trigger" aria-haspopup="listbox" aria-expanded="false">${selected?paymentModeMarkup(selected):'<span class="payment-mode-placeholder">Choose payment mode</span>'}<span class="payment-mode-chevron">▾</span></button><div class="payment-mode-options" role="listbox" hidden>${paymentModes.map(([v,label])=>`<button type="button" class="payment-mode-option" role="option" aria-selected="${selected===v}" data-mode-option="${v}">${paymentModeMarkup(v)}<span class="payment-mode-check">${selected===v?'✓':''}</span></button>`).join('')}</div></div></label>`}if(kind==='due_days')return `<label>${l} (required)<input name="due_days" id="invoiceDueDays" type="number" min="1" step="1" inputmode="numeric" value="${esc(invoiceDueDays(x))}" required placeholder="e.g. 40"></label>`;if(kind==='computed_date')return `<label>${l} (calculated automatically)<input name="due_date" id="invoiceDueDate" type="date" value="${esc(x.due_date||'')}" readonly required></label>`;return `<label>${l}<input name="${k}" id="${k==='invoice_date'&&t==='invoices'?'invoiceDate':k}" type="${kind}" value="${esc(x[k]??'')}" ${kind==='number'?'step="0.01" min="0"':''} ${k==='account_name'?'':'required'}></label>`}).join('');if(t==='invoices'){const date=$('invoiceDate'),days=$('invoiceDueDays'),due=$('invoiceDueDate');const recalc=()=>{due.value=date.value&&days.value?addDaysToDate(date.value,Number(days.value)):''};date.addEventListener('change',recalc);days.addEventListener('input',recalc);recalc()}$('dlg').showModal()}
window.edit=open;
document.addEventListener('click',e=>{const wrap=$('paymentModeSelect');if(!wrap)return;const trigger=e.target.closest('.payment-mode-trigger');if(trigger&&wrap.contains(trigger)){const menu=wrap.querySelector('.payment-mode-options');menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));return}const option=e.target.closest('[data-mode-option]');if(option&&wrap.contains(option)){const value=option.dataset.modeOption;$('paymentModeValue').value=value;wrap.querySelector('.payment-mode-trigger').innerHTML=paymentModeMarkup(value)+'<span class="payment-mode-chevron">▾</span>';wrap.querySelector('.payment-mode-trigger').setAttribute('aria-expanded','false');wrap.querySelectorAll('[data-mode-option]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.modeOption===value));b.querySelector('.payment-mode-check').textContent=b.dataset.modeOption===value?'✓':''});wrap.querySelector('.payment-mode-options').hidden=true;return}if(!wrap.contains(e.target)){const menu=wrap.querySelector('.payment-mode-options');if(menu)menu.hidden=true;const btn=wrap.querySelector('.payment-mode-trigger');if(btn)btn.setAttribute('aria-expanded','false')}} ,true);
$('cancel').onclick=()=>$('dlg').close();
window.del=async(t,id)=>{if(!confirm('Delete this record?'))return;if(t==='vendors'&&(data.invoices.some(x=>x.vendor_id===id)||data.payments.some(x=>x.vendor_id===id)))return alert('Delete linked invoices and payments first.');let {error}=await db.from(t).delete().eq('id',id);if(error)alert(error.message);else await load()};
$('form').onsubmit=async e=>{e.preventDefault();let obj=Object.fromEntries(new FormData(e.target));for(let k of ['amount','opening_balance'])if(k in obj)obj[k]=Number(obj[k]||0);if(editing.t==='payments'&&!['UPI','NEFT','CHEQUE','CASH'].includes(String(obj.mode||'').toUpperCase()))return alert('Please choose a payment mode.');if(editing.t==='invoices'){const days=Number(obj.due_days);if(!obj.invoice_date||!obj.due_days||!Number.isInteger(days)||days<1)return alert('Please enter a valid Due days value of at least 1.');obj.due_date=addDaysToDate(obj.invoice_date,days);if(!obj.due_date)return alert('Please enter a valid invoice date and due days.');delete obj.due_days;}let q=editing.id?db.from(editing.t).update(obj).eq('id',editing.id):db.from(editing.t).insert(obj);let {error}=await q;if(error)alert(error.message);else{$('dlg').close();await load()}};
async function load(){ $('status').textContent='Syncing…';for(let t of Object.keys(data)){let r=await db.from(t).select('*').order('created_at');if(r.error){$('status').textContent='Sync issue';alert(r.error.message);return}data[t]=r.data||[]}render();renderVendorDues();if(window.loadStaffData)await window.loadStaffData();$('status').textContent='Connected · Synced'}

async function startClient(url,key){
 db=window.supabase.createClient(url,key,{auth:{experimental:{passkey:true}}});

 const {data:sessionData,error:sessionError}=await db.auth.getSession();
 if(sessionError)throw sessionError;

 if(!sessionData.session){
  window.location.replace('./login.html');
  return;
 }

 const {data:access,error:accessError}=await db.functions.invoke('unlock');

 if(errorAccess(accessError,access)){
  await db.auth.signOut();
  window.location.replace('./login.html');
  return;
 }

 const refreshed=await db.auth.refreshSession();
 if(refreshed.error)throw refreshed.error;

 const u=await db.auth.getUser();
 if(u.error)throw u.error;

 if(u.data.user?.app_metadata?.vendorflow_access!=='true'){
  await db.auth.signOut();
  window.location.replace('./login.html');
  return;
 }
 localStorage.setItem('vf_url',url);
 localStorage.setItem('vf_key',key);
 showApp();
 await load();

 if(channel)db.removeChannel(channel);
 channel=db.channel('vendorflow-live')
  .on('postgres_changes',{event:'*',schema:'public'},()=>load())
  .subscribe();
}
function errorAccess(error,access){
 return !!error || !access?.ok;
}
$('connect').onclick=()=>{
 const url=$('url').value.trim().replace(/\/+$/,'');
 const key=$('key').value.trim();
if(!url||!key){
  $('msg').textContent='Please enter your Supabase URL and publishable key.';
  return;
 }
 localStorage.setItem('vf_url',url);
 localStorage.setItem('vf_key',key);
 window.location.href='./login.html';
};
// Refresh button is not present in index.html; avoid binding a missing element.
$('logout').onclick=async()=>{
 if(!confirm('Sign out of VendorFlow on this phone?'))return;
 if(db)await db.auth.signOut();
window.location.replace('./login.html');
};
async function restore(){const config=window.VENDORFLOW_CONFIG||{};const url=config.supabaseUrl||localStorage.getItem('vf_url');const key=config.supabaseKey||localStorage.getItem('vf_key');if(url&&key){$('url').value=url;$('key').value=key;try{await startClient(url,key)}catch(e){showSetup('Could not connect to your workspace: '+e.message)}}else{showSetup('Workspace configuration is missing. Please contact the app owner.')}}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
restore();
