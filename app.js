let db=null,data={vendors:[],invoices:[],payments:[]},editing=null,channel=null;
const $=x=>document.getElementById(x),cash=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showApp(){ $('setup').hidden=true;$('app').hidden=false;$('logout').hidden=false; }
function showSetup(message=''){ $('setup').hidden=false;$('app').hidden=true;$('logout').hidden=true;if(message)$('msg').textContent=message; }
function tab(t){document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!==t);document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t))}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function name(id){return data.vendors.find(v=>v.id===id)?.name||'Vendor'}
function bal(v){return +v.opening_balance+data.invoices.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)-data.payments.filter(x=>x.vendor_id===v.id).reduce((a,x)=>a+ +x.amount,0)}
function render(){
 $('vc').textContent=data.vendors.length;$('ic').textContent=data.invoices.length;$('pc').textContent=data.payments.length;
 $('due').textContent=cash(data.vendors.reduce((a,v)=>a+bal(v),0));
 draw('vendors');draw('invoices');draw('payments');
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
function draw(t){const html=data[t].map(x=>{let title=t==='vendors'?x.name:t==='invoices'?x.invoice_no+' · '+name(x.vendor_id):name(x.vendor_id)+' · '+cash(x.amount);let sub=t==='vendors'?'Opening '+cash(x.opening_balance)+' · Balance '+cash(bal(x)):t==='invoices'?(x.invoice_date||'')+' · Due '+(x.due_date||'')+' · '+cash(x.amount):(x.payment_date||'')+' · '+(x.mode||'Payment');return `<article class="record"><b>${esc(title)}</b><small>${esc(sub)}</small><div class="rowactions"><button onclick="edit('${t}','${x.id}')" class="secondary">Edit</button><button class="danger" onclick="del('${t}','${x.id}')">Delete</button></div></article>`}).join('')||'<p class="muted">No records yet. Tap the Add button to create your first record.</p>';$ (t+'List').innerHTML=html}
function ledger(){let id=$('lv').value,v=data.vendors.find(x=>x.id===id);$('ledgerList').innerHTML=v?`<article class="record"><b>${esc(v.name)}</b><p>Opening balance: ${cash(v.opening_balance)}</p><p>Invoices: ${cash(data.invoices.filter(x=>x.vendor_id===id).reduce((a,x)=>a+ +x.amount,0))}</p><p>Payments: ${cash(data.payments.filter(x=>x.vendor_id===id).reduce((a,x)=>a+ +x.amount,0))}</p><h3>Current balance: ${cash(bal(v))}</h3></article>`:'<p class="muted">Add a vendor to begin.</p>'}
$('lv').onchange=ledger;
const fields={vendors:[['name','Vendor name','text'],['code','Vendor code','text'],['phone','Phone','text'],['gstin','GSTIN','text'],['opening_balance','Opening balance','number']],invoices:[['vendor_id','Vendor','vendor'],['invoice_no','Invoice number','text'],['invoice_date','Invoice date','date'],['due_date','Due date','date'],['amount','Amount','number']],payments:[['vendor_id','Vendor','vendor'],['payment_date','Payment date','date'],['amount','Amount','number'],['mode','Payment mode','text'],['reference','Reference','text']]};
window.add=t=>{if(t!=='vendors'&&!data.vendors.length)return alert('Please add a vendor first.');open(t)};
function open(t,id){editing={t,id};let x=id?data[t].find(a=>a.id===id):{};$('dt').textContent=(id?'Edit ':'Add ')+t.slice(0,-1);$('fields').innerHTML=fields[t].map(([k,l,kind])=>`<label>${l}${kind==='vendor'?`<select name="${k}" required>${data.vendors.map(v=>`<option value="${v.id}" ${x[k]===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select>`:`<input name="${k}" type="${kind}" value="${esc(x[k]??'')}" ${kind==='number'?'step="0.01" min="0"':''} required>`}</label>`).join('');$('dlg').showModal()}
window.edit=open;$('cancel').onclick=()=>$('dlg').close();
window.del=async(t,id)=>{if(!confirm('Delete this record?'))return;if(t==='vendors'&&(data.invoices.some(x=>x.vendor_id===id)||data.payments.some(x=>x.vendor_id===id)))return alert('Delete linked invoices and payments first.');let {error}=await db.from(t).delete().eq('id',id);if(error)alert(error.message);else await load()};
$('form').onsubmit=async e=>{e.preventDefault();let obj=Object.fromEntries(new FormData(e.target));for(let k of ['amount','opening_balance'])if(k in obj)obj[k]=Number(obj[k]||0);let q=editing.id?db.from(editing.t).update(obj).eq('id',editing.id):db.from(editing.t).insert(obj);let {error}=await q;if(error)alert(error.message);else{$('dlg').close();await load()}};
async function load(){ $('status').textContent='Syncing…';for(let t of Object.keys(data)){let r=await db.from(t).select('*').order('created_at');if(r.error){$('status').textContent='Sync issue';alert(r.error.message);return}data[t]=r.data||[]}render();$('status').textContent='Connected · Synced'}
async function startClient(url,key,unlockCode){db=window.supabase.createClient(url,key);let sess=await db.auth.getSession();if(!sess.data.session){let a=await db.auth.signInAnonymously();if(a.error)throw a.error}
 if(unlockCode){let r=await db.functions.invoke('unlock',{body:{code:unlockCode}});if(r.error||!r.data?.ok)throw Error(r.data?.error||r.error?.message||'Access denied');let refreshed=await db.auth.refreshSession();if(refreshed.error)throw refreshed.error}
 const u=await db.auth.getUser();if(u.error)throw u.error;if(u.data.user?.app_metadata?.vendorflow_access!=='true')throw Error('This phone needs the shared access code again.');
 localStorage.setItem('vf_url',url);localStorage.setItem('vf_key',key);showApp();await load();
 if(channel)db.removeChannel(channel);channel=db.channel('vendorflow-live').on('postgres_changes',{event:'*',schema:'public'},()=>load()).subscribe();
}
$('connect').onclick=async()=>{const url=$('url').value.trim().replace(/\/+$/,''),key=$('key').value.trim(),code=$('code').value;if(!url||!key||!code){$('msg').textContent='Please fill in all three fields.';return}try{$('connect').disabled=true;$('connect').textContent='Connecting…';await startClient(url,key,code);$('code').value='';$('msg').textContent='Connected successfully.'}catch(e){$('msg').textContent='Connection failed: '+e.message; $('status').textContent='Not connected'}finally{$('connect').disabled=false;$('connect').textContent='Connect to VendorFlow'}};
$('refresh').onclick=()=>load();
$('logout').onclick=async()=>{if(!confirm('Lock VendorFlow on this phone? Your saved connection details will remain, but you may need the shared code to unlock again.'))return; if(db)await db.auth.signOut();showSetup('Workspace locked. Enter the shared access code to reconnect.');};
async function restore(){const url=localStorage.getItem('vf_url'),key=localStorage.getItem('vf_key');if(url&&key){$('url').value=url;$('key').value=key;try{await startClient(url,key,null)}catch(e){showSetup('Please unlock this phone again: '+e.message)}}}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
restore();
