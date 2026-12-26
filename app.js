let db=null,data={vendors:[],invoices:[],payments:[]},editing=null,channel=null;
const $=x=>document.getElementById(x),cash=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showApp(){ $('setup').hidden=true;$('app').hidden=false;$('logout').hidden=false; }
function showSetup(message=''){ $('setup').hidden=false;$('app').hidden=true;$('logout').hidden=true;if(message)$('msg').textContent=message; }
function tab(t){document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!==t);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));if(t==='viewerApprovals')loadViewerApprovals();}
window.tab=tab;
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function name(id){return data.vendors.find(v=>v.id===id)?.name||'Vendor'}
function bal(v){return +v.opening_balance+data.invoices.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)-data.payments.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)}
function localDateKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dateLabel(s){if(!s)return '';const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
function dayDifference(from,to){const [fy,fm,fd]=from.split('-').map(Number),[ty,tm,td]=to.split('-').map(Number);return Math.round((Date.UTC(ty,tm-1,td)-Date.UTC(fy,fm-1,fd))/86400000)}
function invoiceAgeLabel(invoiceDate){const key=String(invoiceDate||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return 'Not available';const days=dayDifference(key,localDateKey());return days<0?'In '+Math.abs(days)+' '+(Math.abs(days)===1?'day':'days'):days+' '+(days===1?'day':'days');}
const paymentModes=[['UPI','UPI','./assets/payment-upi-v2.svg'],['NEFT','NEFT','./assets/payment-neft.svg'],['CHEQUE','CHEQUE','./assets/payment-cheque.svg'],['CASH','CASH','./assets/payment-cash-v2.svg']];
function paymentModeMarkup(mode,compact=false){const item=paymentModes.find(x=>x[0]===String(mode||'').toUpperCase());if(!item)return esc(mode||'Choose payment mode');return '<img src="'+item[2]+'" alt="" class="payment-mode-logo'+(compact?' compact':'')+'"><span>'+item[1]+'</span>'}
function paymentModeBadge(mode){const key=String(mode||'').toUpperCase();const item=paymentModes.find(x=>x[0]===key);return '<span class="payment-mode-pill mode-'+(item?key.toLowerCase():'other')+'">'+(item?paymentModeMarkup(key,true):esc(mode||'Payment'))+'</span>'}
function creditPeriodLabel(x){if(!x.due_date)return 'Credit period not set';const invoiceDate=String(x.invoice_date||'').slice(0,10),dueDate=String(x.due_date||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)||!/^\d{4}-\d{2}-\d{2}$/.test(dueDate))return 'Credit period unavailable';const days=dayDifference(invoiceDate,dueDate);return 'Credit period: '+days+' '+(Math.abs(days)===1?'day':'days')}
function renderVendorDues(){
 const host=$('vendorDuesList');if(!host)return;
 const today=localDateKey(),cutoff=new Date();cutoff.setDate(cutoff.getDate()+7);const limit=localDateKey(cutoff);
 const items=data.invoices.map(x=>({...x,_dueKey:String(x.due_date||'').slice(0,10),_vendor:data.vendors.find(v=>v.id===x.vendor_id)}))
  .filter(x=>!x.is_paid&&/^\d{4}-\d{2}-\d{2}$/.test(x._dueKey)&&x._dueKey<=limit&&x._vendor&&bal(x._vendor)>0)
  .sort((a,b)=>a._dueKey.localeCompare(b._dueKey));
 if(!items.length){host.innerHTML='<p class="vendor-dues-empty">No outstanding invoices due in the next 7 days.</p>';return}
 host.innerHTML=items.map(x=>{const delta=dayDifference(today,x._dueKey);const overdue=delta<0;const dueToday=delta===0;const status=overdue?'Overdue':dueToday?'Due today':'Upcoming';const cls=overdue?'overdue':dueToday?'due-today':'due-soon';return '<article class="vendor-due-row"><div class="vendor-due-main"><strong>'+esc(x._vendor.name)+'</strong><span>'+esc(x.invoice_no||'Invoice')+' · Invoice '+esc(dateLabel(x.invoice_date))+' · Due '+esc(dateLabel(x._dueKey))+'</span><div class="vendor-due-meta"><span class="credit-period-pill">'+esc(creditPeriodLabel(x))+'</span><span class="vendor-due-status '+cls+'">'+status+'</span></div></div><div class="vendor-due-side"><b>'+cash(x.amount)+'</b><button type="button" class="secondary" data-invoice-paid="'+esc(x.id)+'">Invoice Paid</button></div></article>'}).join('');
}
function overviewAmount(id,value){
 const amount=$(id);
 amount.textContent=cash(value);
 // Scale long Indian currency values to keep the paise on the same line.
 amount.style.setProperty('--amount-length',Math.max(11,amount.textContent.length));
}
function render(){
 $('vc').textContent=data.vendors.length;$('ic').textContent=data.invoices.length;$('pc').textContent=data.payments.length;
 overviewAmount('due',data.vendors.reduce((a,v)=>a+bal(v),0));
 draw('vendors');draw('invoices');draw('payments');renderVendorDues();
 const old=$('lv').value;$('lv').innerHTML=data.vendors.map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join('');if(data.vendors.some(v=>v.id===old))$('lv').value=old;ledger();charts();
}
function formatPaymentMonth(){
 const period=$('paymentMonth');
 if(!period.dateTime)return;
 const [year,month]=period.dateTime.split('-').map(Number);
 period.textContent=new Date(year,month-1,1).toLocaleDateString(document.documentElement.lang==='ta'?'ta-IN':'en-IN',{month:'long',year:'numeric'});
}

// Keep an open or resumed dashboard in the device's current calendar month.
function checkOverviewMonth(){
 const key=$('paymentMonth').dateTime;
 if(key && key!==localDateKey().slice(0,7))charts();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkOverviewMonth()});
let monthTimer;
function charts(){
 const months=[];const now=new Date();
 for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({key:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),label:d.toLocaleDateString('en-IN',{month:'short'}),inv:0,pay:0})}
 data.invoices.forEach(x=>{const d=(x.invoice_date||'').slice(0,7),m=months.find(a=>a.key===d);if(m)m.inv+=+x.amount});
 data.payments.forEach(x=>{const d=(x.payment_date||'').slice(0,7),m=months.find(a=>a.key===d);if(m)m.pay+=+x.amount});
 // Use the same signed payment-date totals as the monthly activity chart.
 const current=months[months.length-1];
 overviewAmount('paidThisMonth',Math.round(current.pay*100)/100);
 $('paymentMonth').dateTime=current.key;
 formatPaymentMonth();
 clearTimeout(monthTimer);
 const nextMonth=new Date(now.getFullYear(),now.getMonth()+1,1);
 monthTimer=setTimeout(charts,Math.min(nextMonth-now,2147483647));
 const max=Math.max(1,...months.flatMap(m=>[m.inv,m.pay]));
 $('activityChart').innerHTML=months.map(m=>`<div class="month"><div class="bars"><div class="bar invoice" title="Invoices ${cash(m.inv)}" style="height:${Math.max(3,m.inv/max*100)}%"></div><div class="bar payment" title="Payments ${cash(m.pay)}" style="height:${Math.max(3,m.pay/max*100)}%"></div></div><small>${m.label}</small></div>`).join('');
 const ranked=data.vendors.map(v=>({name:v.name,balance:bal(v)})).filter(v=>v.balance>0).sort((a,b)=>b.balance-a.balance).slice(0,5),top=Math.max(1,...ranked.map(x=>x.balance));
 $('vendorChart').innerHTML=ranked.length?ranked.map(x=>`<div class="rank"><div class="rank-top"><span>${esc(x.name)}</span><b>${cash(x.balance)}</b></div><div class="rank-track"><div class="rank-fill" style="width:${Math.max(2,x.balance/top*100)}%"></div></div></div>`).join(''):'<p class="muted">No outstanding balances yet.</p>';
}
function draw(t){const html=data[t].map(x=>{let title=t==='vendors'?x.name:t==='invoices'?(x.invoice_no||'Invoice')+' · '+name(x.vendor_id):name(x.vendor_id)+' · '+cash(x.amount);let sub=t==='vendors'?'Opening '+cash(x.opening_balance)+' · Balance '+cash(bal(x)):t==='invoices'?(dateLabel(x.invoice_date)||'Invoice date not set')+' · Age: '+invoiceAgeLabel(x.invoice_date)+' · Due '+(dateLabel(x.due_date)||'Not set')+' · '+cash(x.amount):(x.payment_date||'');const credit=t==='invoices'?'<div class="credit-period-wrap"><span class="credit-period-pill">'+esc(creditPeriodLabel(x))+'</span></div>':'';const mode=t==='payments'?paymentModeBadge(x.mode):'';const account=t==='payments'&&x.account_name?'<small>Account: '+esc(x.account_name)+'</small>':'';return `<article class="record"><b>${esc(title)}</b><small>${esc(sub)}</small>${account}${mode}${credit}<div class="rowactions"><button onclick="edit('${t}','${x.id}')" class="secondary">Edit</button><button class="danger" onclick="del('${t}','${x.id}')">Delete</button></div></article>`}).join('')||'<p class="muted">No records yet. Tap the Add button to create your first record.</p>';$ (t+'List').innerHTML=html}
function ledger(){
 const id=$('lv').value,v=data.vendors.find(x=>x.id===id);
 if(!v){$('ledgerList').innerHTML='<p class="muted">Add a vendor to begin.</p>';return}
 const vendorInvoices=data.invoices.filter(x=>x.vendor_id===id),vendorPayments=data.payments.filter(x=>x.vendor_id===id);
 const invoices=vendorInvoices.reduce((a,x)=>a+ +x.amount,0),payments=vendorPayments.reduce((a,x)=>a+ +x.amount,0);
 const transactions=[
  ...vendorInvoices.map(x=>({date:String(x.invoice_date||'').slice(0,10),kind:'invoice',label:'Invoice '+(x.invoice_no||'—'),detail:'Age: '+invoiceAgeLabel(x.invoice_date)+(x.due_date?' · Due '+dateLabel(x.due_date):''),amount:+x.amount||0,id:x.id})),
  ...vendorPayments.map(x=>({date:String(x.payment_date||'').slice(0,10),kind:'payment',label:'Payment',detail:[x.mode,x.reference?'Ref '+x.reference:'',x.account_name||''].filter(Boolean).join(' · ')||'Vendor payment',amount:-(+x.amount||0),id:x.id}))
 ].sort((a,b)=>{const byDate=(a.date||'').localeCompare(b.date||'');if(byDate)return byDate;if(a.kind!==b.kind)return a.kind==='invoice'?-1:1;return String(a.id).localeCompare(String(b.id));});
 let running=+v.opening_balance||0;
 const rows=transactions.map(x=>{running+=x.amount;const inv=x.kind==='invoice';return '<article class="ledger-transaction-row '+(inv?'is-invoice':'is-payment')+'"><div class="ledger-transaction-date">'+esc(x.date?dateLabel(x.date):'Date not set')+'</div><div class="ledger-transaction-info"><strong>'+esc(x.label)+'</strong><small>'+esc(x.detail)+'</small></div><div class="ledger-transaction-amount '+(inv?'credit':'debit')+'">'+(inv?'+':'−')+cash(Math.abs(x.amount))+'</div><div class="ledger-transaction-balance">'+cash(running)+'</div></article>'}).join('');
 const openingRow='<article class="ledger-transaction-row opening-row"><div class="ledger-transaction-date">—</div><div class="ledger-transaction-info"><strong>Opening balance</strong><small>Starting amount</small></div><div class="ledger-transaction-amount">'+cash(v.opening_balance)+'</div><div class="ledger-transaction-balance">'+cash(v.opening_balance)+'</div></article>';
 const history=transactions.length?openingRow+rows:'<p class="ledger-history-empty">No invoices or payments recorded for this vendor yet.</p>';
 $('ledgerList').innerHTML='<div class="ledger-summary-head"><div><span class="ledger-eyebrow">ACCOUNT SUMMARY</span><h3>'+esc(v.name)+'</h3><p>Balance movement for this vendor</p></div><span class="ledger-summary-mark">₹</span></div><div class="ledger-balance-grid"><article class="ledger-balance-card ledger-opening"><span class="ledger-card-icon">◷</span><small>Opening balance</small><strong>'+cash(v.opening_balance)+'</strong><em>Starting amount</em></article><article class="ledger-balance-card ledger-invoices"><span class="ledger-card-icon">▤</span><small>Total invoices</small><strong>'+cash(invoices)+'</strong><em>Added to balance</em></article><article class="ledger-balance-card ledger-payments"><span class="ledger-card-icon">↗</span><small>Total payments</small><strong>'+cash(payments)+'</strong><em>Received / paid</em></article><article class="ledger-balance-card ledger-closing"><span class="ledger-card-icon">✓</span><small>Closing balance</small><strong>'+cash(bal(v))+'</strong><em>Current outstanding</em></article></div><p class="ledger-formula">Closing balance = Opening balance + Invoices − Payments</p><section class="ledger-history"><div class="ledger-history-heading"><div><span class="ledger-eyebrow">TRANSACTION HISTORY</span><h3>All transactions</h3></div><span class="ledger-history-count">'+transactions.length+' records</span></div><div class="ledger-transaction-table"><div class="ledger-transaction-head"><span>Date</span><span>Description</span><span>Amount</span><span>Balance</span></div>'+history+'</div></section>';
}
$('lv').onchange=ledger;
const fields={vendors:[['name','Vendor name','text'],['code','Vendor code','text'],['phone','Phone','text'],['gstin','GSTIN','text'],['opening_balance','Opening balance','number']],invoices:[['vendor_id','Vendor','vendor'],['invoice_no','Invoice number','text'],['invoice_date','Invoice date','date'],['due_days','Due days','due_days'],['due_date','Due date','computed_date'],['amount','Amount','number']],payments:[['vendor_id','Vendor','vendor'],['payment_date','Payment date','date'],['amount','Amount','number'],['account_name','Account name (optional)','text'],['mode','Payment mode','payment_mode'],['reference','Reference','text']]};
function addDaysToDate(date,days){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||''))||!Number.isInteger(days)||days<1)return '';const [y,m,d]=date.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d+days));return dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0')+'-'+String(dt.getUTCDate()).padStart(2,'0')}
function invoiceDueDays(x){if(!x.invoice_date||!x.due_date)return '';const days=dayDifference(String(x.invoice_date).slice(0,10),String(x.due_date).slice(0,10));return days>=1?String(days):''}
window.add=t=>{if(t!=='vendors'&&!data.vendors.length)return alert('Please add a vendor first.');open(t)};
function open(t,id){editing={t,id};let x=id?data[t].find(a=>a.id===id):{};$('dt').textContent=(id?'Edit ':'Add ')+t.slice(0,-1);$('fields').innerHTML=fields[t].map(([k,l,kind])=>{if(kind==='vendor')return `<label>${l}<select name="${k}" required>${data.vendors.map(v=>`<option value="${v.id}" ${x[k]===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`;if(kind==='payment_mode'){const selected=String(x[k]||'').toUpperCase();return `<label>${l}<div class="payment-mode-select" id="paymentModeSelect"><input type="hidden" name="mode" id="paymentModeValue" value="${esc(selected)}"><button type="button" class="payment-mode-trigger" aria-haspopup="listbox" aria-expanded="false">${selected?paymentModeMarkup(selected):'<span class="payment-mode-placeholder">Choose payment mode</span>'}<span class="payment-mode-chevron">▾</span></button><div class="payment-mode-options" role="listbox" hidden>${paymentModes.map(([v,label])=>`<button type="button" class="payment-mode-option" role="option" aria-selected="${selected===v}" data-mode-option="${v}">${paymentModeMarkup(v)}<span class="payment-mode-check">${selected===v?'✓':''}</span></button>`).join('')}</div></div></label>`}if(kind==='due_days')return `<label>${l} (required)<input name="due_days" id="invoiceDueDays" type="number" min="1" step="1" inputmode="numeric" value="${esc(invoiceDueDays(x))}" required placeholder="e.g. 40"></label>`;if(kind==='computed_date')return `<label>${l} (calculated automatically)<input name="due_date" id="invoiceDueDate" type="date" value="${esc(x.due_date||'')}" readonly required></label>`;const optional=['account_name','phone','gstin','invoice_no'].includes(k);const label=optional?`${l} (optional)`:l;return `<label>${label}<input name="${k}" id="${k==='invoice_date'&&t==='invoices'?'invoiceDate':k}" type="${kind==='number'?'text':kind}" value="${esc(x[k]??'')}" ${kind==='number'?'inputmode="text" autocomplete="off" placeholder="e.g. -1200"':''} ${optional?'':'required'}></label>`}).join('');if(t==='invoices'){const date=$('invoiceDate'),days=$('invoiceDueDays'),due=$('invoiceDueDate');const recalc=()=>{due.value=date.value&&days.value?addDaysToDate(date.value,Number(days.value)):''};date.addEventListener('change',recalc);days.addEventListener('input',recalc);recalc()}$('dlg').showModal()}
window.edit=open;
document.addEventListener('click',e=>{const wrap=$('paymentModeSelect');if(!wrap)return;const trigger=e.target.closest('.payment-mode-trigger');if(trigger&&wrap.contains(trigger)){const menu=wrap.querySelector('.payment-mode-options');menu.hidden=!menu.hidden;trigger.setAttribute('aria-expanded',String(!menu.hidden));return}const option=e.target.closest('[data-mode-option]');if(option&&wrap.contains(option)){const value=option.dataset.modeOption;$('paymentModeValue').value=value;wrap.querySelector('.payment-mode-trigger').innerHTML=paymentModeMarkup(value)+'<span class="payment-mode-chevron">▾</span>';wrap.querySelector('.payment-mode-trigger').setAttribute('aria-expanded','false');wrap.querySelectorAll('[data-mode-option]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.modeOption===value));b.querySelector('.payment-mode-check').textContent=b.dataset.modeOption===value?'✓':''});wrap.querySelector('.payment-mode-options').hidden=true;return}if(!wrap.contains(e.target)){const menu=wrap.querySelector('.payment-mode-options');if(menu)menu.hidden=true;const btn=wrap.querySelector('.payment-mode-trigger');if(btn)btn.setAttribute('aria-expanded','false')}} ,true);
async function markInvoicePaid(id,button){
 if(!id||!button)return;
 if(!confirm('Mark this invoice as paid? It will be removed from payment reminders. This does not create a payment entry or change the vendor balance.'))return;
 button.disabled=true;button.textContent='Saving…';
 try{
  const {data:updated,error}=await db.from('invoices').update({is_paid:true}).eq('id',id).select('id');
  if(error)throw error;
  if(!updated||!updated.length)throw new Error('The invoice was not updated. Please check your access and try again.');
  const invoice=data.invoices.find(x=>x.id===id);if(invoice)invoice.is_paid=true;
  renderVendorDues();
 }catch(error){alert('Could not mark invoice as paid: '+(error.message||String(error)));button.disabled=false;button.textContent='Invoice Paid';}
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-invoice-paid]');if(button)markInvoicePaid(button.dataset.invoicePaid,button);});
$('cancel').onclick=()=>$('dlg').close();
window.del=async(t,id)=>{
 if(!['vendors','invoices','payments'].includes(t)||!id)return;
 if(!confirm('Delete this record?'))return;
 if(t==='vendors'&&(data.invoices.some(x=>x.vendor_id===id)||data.payments.some(x=>x.vendor_id===id)))return alert('Delete linked invoices and payments first.');
 try{
  const {data:deleted,error}=await db.from(t).delete().eq('id',id).select('id');
  if(error){alert('Could not delete '+(t==='payments'?'payment':t.slice(0,-1))+': '+error.message);return}
  if(!deleted||deleted.length===0){
   alert('No record was deleted. Supabase may be blocking DELETE for this account. Check the DELETE permission / RLS policy for the '+t+' table.');
   await load();
   return;
  }
  await load();
 }catch(error){
  alert('Delete failed: '+(error?.message||String(error)));
 }
};
$('form').onsubmit=async e=>{e.preventDefault();let obj=Object.fromEntries(new FormData(e.target));if(editing.t==='invoices'&&!String(obj.invoice_no||'').trim())obj.invoice_no=null;for(let k of ['amount','opening_balance'])if(k in obj)obj[k]=Number(obj[k]||0);if(editing.t==='payments'&&!['UPI','NEFT','CHEQUE','CASH'].includes(String(obj.mode||'').toUpperCase()))return alert('Please choose a payment mode.');if(editing.t==='invoices'){const days=Number(obj.due_days);if(!obj.invoice_date||!obj.due_days||!Number.isInteger(days)||days<1)return alert('Please enter a valid Due days value of at least 1.');obj.due_date=addDaysToDate(obj.invoice_date,days);if(!obj.due_date)return alert('Please enter a valid invoice date and due days.');delete obj.due_days;}let q=editing.id?db.from(editing.t).update(obj).eq('id',editing.id):db.from(editing.t).insert(obj);let {error}=await q;if(error)alert(error.message);else{$('dlg').close();await load()}};
async function load(){ $('status').textContent='Syncing…';for(let t of Object.keys(data)){let r=await db.from(t).select('*').order('created_at');if(r.error){$('status').textContent='Sync issue';alert(r.error.message);return}data[t]=r.data||[]}render();renderVendorDues();if(window.loadStaffData)await window.loadStaffData();$('status').textContent='Connected · Synced'}

$('refreshViewerApprovals').onclick=loadViewerApprovals;
$('viewerApprovalsList').onclick=e=>{
 const approve=e.target.closest('[data-viewer-approve]'),reject=e.target.closest('[data-viewer-reject]'),payroll=e.target.closest('[data-payroll-access]');
 if(approve)updateViewerApproval('approve',approve.dataset.viewerApprove);
 if(reject)updateViewerApproval('reject',reject.dataset.viewerReject);
 if(payroll)updateViewerApproval('set_payroll_access',payroll.dataset.payrollAccess,payroll.checked);
};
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
 $('viewerApprovalsNav').hidden=false;
 localStorage.setItem('vf_url',url);
 localStorage.setItem('vf_key',key);
 showApp();
 await load();

 if(channel)db.removeChannel(channel);
 channel=db.channel('vendorflow-live')
  .on('postgres_changes',{event:'*',schema:'public'},()=>load())
  .subscribe();
}
async function loadViewerApprovals(){
 const host=$('viewerApprovalsList');if(!host)return;
 host.innerHTML='<p class="muted">Loading registrations…</p>';
 try{
  const {data,error}=await db.functions.invoke('viewer-admin',{body:{action:'list'}});
  if(error)throw error;if(!data?.ok)throw new Error(data?.error||'Could not load viewer registrations.');
  const viewers=data.viewers||[];
  host.innerHTML=viewers.map(v=>{
   const pending=v.status==='pending';
   const actions=pending
    ? '<button class="primary" type="button" data-viewer-approve="'+esc(v.user_id)+'">Approve Viewer</button><button class="secondary" type="button" data-viewer-reject="'+esc(v.user_id)+'">Reject</button>'
    : '<label style="display:flex;align-items:center;gap:8px;font-weight:700"><input type="checkbox" data-payroll-access="'+esc(v.user_id)+'" '+(v.payroll_access?'checked':'')+' style="width:auto"> Payroll access</label>';
   return '<article style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:14px;margin:10px 0;border:1px solid #dbe5f0;border-radius:13px;background:var(--card,#fff)"><div><strong>'+esc(v.display_name||'Viewer account')+'</strong><div class="muted">'+esc(v.email||'')+' · '+esc(v.status)+'</div></div><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">'+actions+'</div></article>';
  }).join('')||'<p class="muted">No Viewer registrations yet.</p>';
 }catch(error){host.innerHTML='<p class="message">'+esc(error.message||String(error))+'</p>';}
}
async function updateViewerApproval(action,userId,enabled){
 const promptText=action==='approve'?'Approve this Viewer account?':action==='reject'?'Reject this Viewer account?':(enabled?'Grant read-only Payroll access?':'Revoke Payroll access?');
 if(!confirm(promptText)){if(action==='set_payroll_access')await loadViewerApprovals();return;}
 try{
  const body={action,user_id:userId};if(action==='set_payroll_access')body.enabled=enabled;
  const {data,error}=await db.functions.invoke('viewer-admin',{body});
  if(error)throw error;if(!data?.ok)throw new Error(data?.error||'Could not update Viewer access.');
  await loadViewerApprovals();
 }catch(error){alert(error.message||String(error));await loadViewerApprovals();}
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


// VendorFlow bilingual interface (English / Tamil). Business data is never translated.
(()=>{
 const translations={
 "Vendor balance manager":"விற்பனையாளர் இருப்பு மேலாளர்",
 "Not connected":"இணைக்கப்படவில்லை","Lock":"பூட்டு","Overview":"மேலோட்டம்","Ledger":"கணக்கேடு","Invoices":"விலைப்பட்டியல்கள்","Payments":"கொடுப்பனவுகள்","Vendors":"விற்பனையாளர்கள்","Staff":"பணியாளர்கள்",
 "Your business, in flow.":"உங்கள் வணிகம் ஒரே பார்வையில்.","A clear view of vendors, payments and what needs your attention.":"விற்பனையாளர்கள், கொடுப்பனவுகள் மற்றும் கவனிக்க வேண்டியவற்றைத் தெளிவாகப் பாருங்கள்.","Workspace overview":"பணியிட மேலோட்டம்",
 "Total vendors":"மொத்த விற்பனையாளர்கள்","In your workspace":"உங்கள் பணியிடத்தில்","Recorded invoices":"பதிவுசெய்த விலைப்பட்டியல்கள்","Recorded payments":"பதிவுசெய்த கொடுப்பனவுகள்","Total outstanding":"மொத்த நிலுவை","Paid this month":"இந்த மாதம் செலுத்தியது",
 "PAYMENT REMINDERS":"கொடுப்பனவு நினைவூட்டல்கள்","Invoice due reminders":"விலைப்பட்டியல் நிலுவை நினைவூட்டல்கள்","Highlights each invoice credit period, calculated from invoice date to due date.":"ஒவ்வொரு விலைப்பட்டியலின் தேதியிலிருந்து செலுத்த வேண்டிய தேதி வரையிலான கடன் காலத்தைக் காட்டுகிறது.",
 "Loading vendor due dates…":"நிலுவைத் தேதிகள் ஏற்றப்படுகின்றன…","No outstanding invoices due in the next 7 days.":"அடுத்த 7 நாட்களில் செலுத்த வேண்டிய நிலுவை விலைப்பட்டியல்கள் இல்லை.",
 "Monthly activity":"மாதாந்திர செயல்பாடு","Invoice and payment totals for recent months":"சமீபத்திய மாதங்களின் விலைப்பட்டியல் மற்றும் கொடுப்பனவு மொத்தங்கள்","Top outstanding vendors":"அதிக நிலுவை கொண்ட விற்பனையாளர்கள்","Vendors with the largest balances":"அதிக இருப்புத் தொகை கொண்ட விற்பனையாளர்கள்","Invoices":"விலைப்பட்டியல்கள்","Payments":"கொடுப்பனவுகள்",
 "YOUR TEAM":"உங்கள் குழு","Staff overview":"பணியாளர் மேலோட்டம்","A quick look at your team's day.":"உங்கள் குழுவின் இன்றைய நிலை.","View all staff":"அனைத்து பணியாளர்களையும் காண்க","Active staff":"செயலில் உள்ள பணியாளர்கள்","In your directory":"உங்கள் பட்டியலில்","Present today":"இன்று வருகை","Attendance entries":"வருகைப் பதிவுகள்","Absent today":"இன்று வரவில்லை","Recorded as absent":"வரவில்லை எனப் பதிவு","On approved leave":"அங்கீகரிக்கப்பட்ட விடுப்பில்","Today":"இன்று","pending leave approvals":"நிலுவையில் உள்ள விடுப்பு ஒப்புதல்கள்","Review leaves":"விடுப்புகளைப் பரிசீலிக்கவும்","Live summary from your private Staff records. Staff without an attendance entry are not counted as absent.":"உங்கள் தனிப்பட்ட பணியாளர் பதிவுகளின் நேரடி சுருக்கம். வருகைப் பதிவு இல்லாதவர்கள் வரவில்லை எனக் கணக்கிடப்படமாட்டார்கள்.",
 "Changes sync through the cloud when this phone is online.":"இந்தத் தொலைபேசி இணையத்தில் இருக்கும்போது மாற்றங்கள் மேகத்தில் ஒத்திசைக்கப்படும்.",
 "Add vendor":"விற்பனையாளரைச் சேர்க்க","Add invoice":"விலைப்பட்டியலைச் சேர்க்க","Add payment":"கொடுப்பனவைச் சேர்க்க","Add staff":"பணியாளரைச் சேர்க்க",
 "Vendor balance":"விற்பனையாளர் இருப்பு","Select vendor":"விற்பனையாளரைத் தேர்ந்தெடுக்கவும்","Staff Management":"பணியாளர் மேலாண்மை","Private staff records · owner access only":"தனிப்பட்ட பணியாளர் பதிவுகள் · உரிமையாளர் அணுகல் மட்டும்",
 "Directory":"பட்டியல்","Attendance":"வருகைப் பதிவு","Leave tracker":"விடுப்பு கண்காணிப்பு","Payroll":"ஊதியப் பட்டியல்","Manual attendance":"கைமுறை வருகைப் பதிவு","Attendance date":"வருகைத் தேதி","Mark attendance":"வருகையைப் பதிவு செய்க","Leave requests and records":"விடுப்பு கோரிக்கைகள் மற்றும் பதிவுகள்","Record leave":"விடுப்பைப் பதிவு செய்க","Salary & payroll":"சம்பளம் மற்றும் ஊதியம்","Payroll setup in progress":"ஊதிய அமைப்பு நடைபெறுகிறது","Prepare payroll":"ஊதியத்தைத் தயாரிக்கவும்","Completed payroll month":"முடிந்த ஊதிய மாதம்","Prepare drafts only after the month ends. Check each staff calculation, adjust allowances or deductions, then approve to lock the snapshot. Record full or partial payments after approval.":"மாதம் முடிந்த பிறகு மட்டும் வரைவு கணக்கைத் தயாரிக்கவும். ஒவ்வொரு பணியாளரின் கணக்கையும் சரிபார்த்து, படிகள் அல்லது கழிவுகளைச் சரிசெய்து, பின்னர் ஒப்புதல் அளித்து பதிவை உறுதிசெய்யவும். ஒப்புதலுக்குப் பிறகு முழு அல்லது பகுதி கொடுப்பனவைப் பதிவு செய்யலாம்.","Adjust":"சரிசெய்","Review & approve":"சரிபார்த்து ஒப்புதல் அளி","Record payment":"கொடுப்பனவைப் பதிவு செய்","Payable days":"சம்பளம் பெறும் நாட்கள்","Paid":"செலுத்தியது","Balance":"மீதம்","Allowances":"படிகள்","Advance recovery":"முன்பணம் மீட்பு","Other deductions":"பிற கழிவுகள்","Payment method":"கொடுப்பனவு முறை","Bank transfer":"வங்கி பரிமாற்றம்","Cash":"ரொக்கம்","Cheque":"காசோலை","Reference (optional)":"குறிப்பு (விருப்பம்)","Note (optional)":"குறிப்பு (விருப்பம்)",
 "Payroll calculations are being completed against your paid-leave carry-forward and daily-wage rules. This section is read-only for now, so no incorrect salary totals can be created.":"ஊதியத்துடன் கூடிய விடுப்பு மீதம் மற்றும் தினக்கூலி விதிகளின்படி கணக்கீடுகள் தயாராகின்றன. தவறான சம்பளத் தொகைகள் உருவாகாமல் இருக்க இப்பகுதி தற்போது பார்வைக்கு மட்டும்.",
 "Connect your workspace":"உங்கள் பணியிடத்தை இணைக்கவும்","Enter these details once on this phone. VendorFlow will remember the connection.":"இந்த விவரங்களை இந்தத் தொலைபேசியில் ஒருமுறை உள்ளிடவும். VendorFlow இணைப்பை நினைவில் வைத்திருக்கும்.",
 "Supabase Project URL":"Supabase திட்ட URL","Supabase publishable key":"Supabase வெளியிடத்தக்க விசை","Continue to Email Login":"மின்னஞ்சல் உள்நுழைவுக்குத் தொடரவும்",
 "Vendor name":"விற்பனையாளர் பெயர்","Vendor code":"விற்பனையாளர் குறியீடு","Phone":"தொலைபேசி","GSTIN":"GSTIN","Opening balance":"தொடக்க இருப்பு","Invoice number":"விலைப்பட்டியல் எண்","Invoice date":"விலைப்பட்டியல் தேதி","Due days":"செலுத்த வேண்டிய நாட்கள்","Due date":"செலுத்த வேண்டிய தேதி","Amount":"தொகை","Payment date":"கொடுப்பனவு தேதி","Account name (optional)":"கணக்கு பெயர் (விருப்பம்)","Payment mode":"கொடுப்பனவு முறை","Reference":"குறிப்பு",
 "Choose payment mode":"கொடுப்பனவு முறையைத் தேர்ந்தெடுக்கவும்","Credit period not set":"கடன் காலம் அமைக்கப்படவில்லை","Credit period unavailable":"கடன் காலம் கிடைக்கவில்லை","Credit period:":"கடன் காலம்:",
 "Opening balance":"தொடக்க இருப்பு","Total invoices":"மொத்த விலைப்பட்டியல்கள்","Total payments":"மொத்த கொடுப்பனவுகள்","Closing balance":"இறுதி இருப்பு","Starting amount":"தொடக்கத் தொகை","Added to balance":"இருப்பில் சேர்க்கப்பட்டது","Received / paid":"பெறப்பட்டது / செலுத்தப்பட்டது","Current outstanding":"தற்போதைய நிலுவை","ACCOUNT SUMMARY":"கணக்கு சுருக்கம்","Balance movement for this vendor":"இந்த விற்பனையாளரின் இருப்பு மாற்றம்","Closing balance = Opening balance + Invoices − Payments":"இறுதி இருப்பு = தொடக்க இருப்பு + விலைப்பட்டியல்கள் − கொடுப்பனவுகள்",
 "TRANSACTION HISTORY":"பரிவர்த்தனை வரலாறு","All transactions":"அனைத்து பரிவர்த்தனைகள்","records":"பதிவுகள்","Date":"தேதி","Description":"விவரம்","Amount":"தொகை","Balance":"இருப்பு","No invoices or payments recorded for this vendor yet.":"இந்த விற்பனையாளருக்கு இன்னும் விலைப்பட்டியல் அல்லது கொடுப்பனவு பதிவுகள் இல்லை.","Date not set":"தேதி குறிப்பிடப்படவில்லை",
 "Edit":"திருத்து","Delete":"நீக்கு","Save record":"பதிவைச் சேமி","Cancel":"ரத்து செய்","No records yet. Tap the Add button to create your first record.":"இதுவரை பதிவுகள் இல்லை. முதல் பதிவை உருவாக்க சேர் பொத்தானைத் தட்டவும்.",
 "Please add a vendor first.":"முதலில் ஒரு விற்பனையாளரைச் சேர்க்கவும்.","Delete this record?":"இந்தப் பதிவை நீக்கவா?","Delete linked invoices and payments first.":"முதலில் தொடர்புடைய விலைப்பட்டியல்கள் மற்றும் கொடுப்பனவுகளை நீக்கவும்.","Please choose a payment mode.":"கொடுப்பனவு முறையைத் தேர்ந்தெடுக்கவும்.",
 "Active":"செயலில்","Inactive":"செயலற்றது","Full name":"முழுப் பெயர்","Joining date":"சேர்ந்த தேதி","Salary method":"சம்பள முறை","Monthly salary":"மாதச் சம்பளம்","Daily wage":"தினக்கூலி","Salary amount":"சம்பளத் தொகை","Status":"நிலை","Edit staff":"பணியாளர் விவரங்களைத் திருத்து","Archive":"காப்பகப்படுத்து","Reactivate":"மீண்டும் செயல்படுத்து",
 "Present":"வருகை","Absent":"வரவில்லை","Half-day":"அரை நாள்","Paid leave":"சம்பளத்துடன் விடுப்பு","Unpaid leave":"சம்பளமில்லா விடுப்பு","Weekly off":"வார விடுமுறை","Holiday":"பொது விடுமுறை","Not marked":"குறிக்கப்படவில்லை","Save attendance":"வருகையைச் சேமி","Attendance saved.":"வருகைச் சேமிக்கப்பட்டது.","Choose a date first.":"முதலில் தேதியைத் தேர்ந்தெடுக்கவும்.",
 "Record leave":"விடுப்பைப் பதிவு செய்க","Staff":"பணியாளர்","First leave date":"விடுப்பின் முதல் நாள்","Last leave date":"விடுப்பின் கடைசி நாள்","Reason (optional)":"காரணம் (விருப்பம்)","Approve":"ஒப்புதல் அளி","Reject":"நிராகரி","pending":"நிலுவையில்","approved":"அங்கீகரிக்கப்பட்டது","rejected":"நிராகரிக்கப்பட்டது","No leave records yet.":"விடுப்புப் பதிவுகள் இன்னும் இல்லை.","Add staff first.":"முதலில் பணியாளரைச் சேர்க்கவும்.","End date must be on or after start date.":"முடிவு தேதி தொடக்கத் தேதிக்கு சமமாகவோ அதற்குப் பிறகோ இருக்க வேண்டும்.",
 "No staff added yet. Use Add staff to create the first profile.":"பணியாளர்கள் இன்னும் சேர்க்கப்படவில்லை. முதல் விவரத்தை உருவாக்க பணியாளரைச் சேர் என்பதைப் பயன்படுத்தவும்.",
 "No outstanding balances yet.":"நிலுவை இருப்புகள் எதுவும் இல்லை.","Connected · Synced":"இணைக்கப்பட்டது · ஒத்திசைக்கப்பட்டது","Syncing…":"ஒத்திசைக்கிறது…","Sync issue":"ஒத்திசைவு சிக்கல்","Lock":"பூட்டு",
 "Overdue":"காலக்கெடு கடந்தது","Due today":"இன்றே செலுத்த வேண்டும்","Upcoming":"விரைவில் செலுத்த வேண்டும்","Invoice":"விலைப்பட்டியல்","Credit period":"கடன் காலம்","Account:":"கணக்கு:"
 };
 const attrTranslations={"placeholder":{"e.g. 40":"உதா. 40"},"aria-label":{"Main navigation":"முதன்மை வழிசெலுத்தல்","Staff sections":"பணியாளர் பிரிவுகள்"}};
 const originals=new WeakMap();
 let language=localStorage.getItem("vf_language")==="ta"?"ta":"en";
 function translateNode(node){
  if(node.nodeType===Node.TEXT_NODE){
   const current=node.nodeValue,record=originals.get(node);
   const original=record&&current===record.translated?record.original:current;
   const trimmed=original.trim();
   const translated=language==="ta"?(translations[trimmed]||trimmed):original;
   if(language==="ta"&&translations[trimmed]){const nextText=original.replace(trimmed,translated);originals.set(node,{original,translated:nextText});if(current!==nextText)node.nodeValue=nextText;}
   else if(language==="en"&&record&&current===record.translated){node.nodeValue=record.original;originals.delete(node);}
  }else if(node.nodeType===Node.ELEMENT_NODE){
   for(const attr of ["placeholder","aria-label","title"]){const value=node.getAttribute(attr);if(!value)continue;const map=attrTranslations[attr]||{};if(language==="ta"&&map[value]){if(!node.hasAttribute("data-en-"+attr))node.setAttribute("data-en-"+attr,value);node.setAttribute(attr,map[value]);}else if(language==="en"&&node.hasAttribute("data-en-"+attr)){node.setAttribute(attr,node.getAttribute("data-en-"+attr));node.removeAttribute("data-en-"+attr);}}
   node.childNodes.forEach(translateNode);
  }
 }
 function apply(){
  document.documentElement.lang=language==="ta"?"ta":"en";
  formatPaymentMonth();
  document.querySelectorAll("[data-language-toggle]").forEach(b=>{b.textContent=language==="ta"?"English":"தமிழ்";b.setAttribute("aria-label",language==="ta"?"Switch to English":"தமிழுக்கு மாற்றவும்");});
  document.body.childNodes.forEach(translateNode);
 }
 document.addEventListener("click",e=>{if(e.target.closest("[data-language-toggle]")){language=language==="en"?"ta":"en";localStorage.setItem("vf_language",language);apply();}});
 const observer=new MutationObserver(records=>{for(const record of records){if(record.type==="childList")record.addedNodes.forEach(translateNode);else if(record.type==="characterData")translateNode(record.target);}});
 observer.observe(document.body,{subtree:true,childList:true,characterData:true});
 window.VendorFlowI18n={apply};
 apply();
})();

// Global workspace search: vendors, invoices, payments and their transaction details.
(()=>{
 const input=$('globalSearch'),results=$('globalSearchResults');if(!input||!results)return;
 const textOf=o=>Object.entries(o||{}).filter(([k,v])=>!['id','vendor_id','created_at','updated_at'].includes(k)&&v!=null&&typeof v!=='object').map(([k,v])=>String(v)).join(' ');
 function search(q){
  const needle=q.trim().toLowerCase();if(needle.length<2){results.hidden=true;results.innerHTML='';return;}
  const hits=[];
  data.vendors.forEach(v=>{const hay=(v.name+' '+(v.code||'')+' '+(v.phone||'')+' '+textOf(v)).toLowerCase();if(hay.includes(needle))hits.push({kind:'Vendor',id:v.id,vendorId:v.id,title:v.name,detail:[v.code,v.phone].filter(Boolean).join(' · ')||'Vendor account'});});
  data.invoices.forEach(x=>{const v=data.vendors.find(z=>z.id===x.vendor_id),hay=(textOf(x)+' '+(v?.name||'')).toLowerCase();if(hay.includes(needle))hits.push({kind:'Invoice',id:x.id,vendorId:x.vendor_id,title:(x.invoice_no||'Invoice')+' · '+(v?.name||'Vendor'),detail:[x.invoice_date?'Invoice '+x.invoice_date:'',x.due_date?'Due '+x.due_date:'','Amount '+cash(x.amount)].filter(Boolean).join(' · ')});});
  data.payments.forEach(x=>{const v=data.vendors.find(z=>z.id===x.vendor_id),hay=(textOf(x)+' '+(v?.name||'')).toLowerCase();if(hay.includes(needle))hits.push({kind:'Payment',id:x.id,vendorId:x.vendor_id,title:'Payment · '+(v?.name||'Vendor'),detail:[x.payment_date,x.mode,x.reference?'Ref '+x.reference:'','Amount '+cash(x.amount)].filter(Boolean).join(' · ')});});
  results.innerHTML=hits.length?hits.slice(0,30).map((x,i)=>'<button type="button" class="global-search-result" data-search-vendor="'+String(x.vendorId||'')+'"><span class="global-search-kind">'+x.kind+'</span><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+'</small></button>').join(''):'<p class="global-search-empty">No matching vendors, invoices or payments.</p>';
  results.hidden=false;
 }
 input.addEventListener('input',()=>search(input.value));
 results.addEventListener('click',e=>{const b=e.target.closest('[data-search-vendor]');if(!b)return;const id=b.dataset.searchVendor;if(id){tab('ledger');$('lv').value=id;ledger();}results.hidden=true;input.blur();});
 document.addEventListener('click',e=>{if(!e.target.closest('.global-search-wrap'))results.hidden=true;});
 input.addEventListener('focus',()=>{if(input.value.trim().length>=2)search(input.value);});
})();
