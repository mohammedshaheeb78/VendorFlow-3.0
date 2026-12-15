/* VendorFlow Staff Management UI. Uses the existing authenticated Supabase client and RLS. */
(()=>{
 const $=id=>document.getElementById(id), money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let staff=[],attendance=[],leaves=[],payroll=[],payments=[],activePane='directory';
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
 const notify=m=>alert(m);
 function pane(name){activePane=name;document.querySelectorAll('[data-staff-tab]').forEach(b=>b.classList.toggle('active',b.dataset.staffTab===name));document.querySelectorAll('.staff-pane').forEach(s=>s.hidden=s.id!=='staff-'+name);if(name==='attendance')renderAttendance();if(name==='leaves')renderLeaves();if(name==='payroll')renderPayroll();}
 document.querySelectorAll('[data-staff-tab]').forEach(b=>b.addEventListener('click',()=>pane(b.dataset.staffTab)));
 async function fetchRows(table,order='created_at'){const {data,error}=await db.from(table).select('*').order(order,{ascending:false});if(error)throw error;return data||[];}
 window.loadStaffData=async function(){if(!db)return;try{[staff,attendance,leaves,payroll,payments]=await Promise.all([fetchRows('staff','created_at'),fetchRows('attendance','attendance_date'),fetchRows('staff_leaves','start_date'),fetchRows('payroll','period_start'),fetchRows('salary_payments','payment_date')]);renderDirectory();renderStaffOverview();if(activePane==='attendance')renderAttendance();if(activePane==='leaves')renderLeaves();if(activePane==='payroll')renderPayroll();}catch(e){console.error('Staff data load:',e);notify('Could not load Staff Management: '+e.message);}};
 
 function renderStaffOverview(){
  const active=staff.filter(s=>s.is_active);
  const date=today();
  const todays=attendance.filter(a=>a.attendance_date===date&&active.some(s=>s.id===a.staff_id));
  const count=status=>todays.filter(a=>a.status===status).length;
  const onLeave=new Set(leaves.filter(l=>l.status==='approved'&&l.start_date<=date&&l.end_date>=date).map(l=>l.staff_id).filter(id=>active.some(s=>s.id===id)));
  const pending=leaves.filter(l=>l.status==='pending'&&active.some(s=>s.id===l.staff_id)).length;
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=String(value);};
  set('dashStaffActive',active.length);
  set('dashStaffPresent',count('present'));
  set('dashStaffAbsent',count('absent'));
  set('dashStaffLeave',onLeave.size);
  set('dashStaffPending',pending);
  set('dashStaffPresentNote',todays.length+' attendance entr'+(todays.length===1?'y':'ies')+' recorded');
  set('dashStaffAbsentNote',count('absent')+' marked absent');
  const note=$('dashStaffNote');
  if(note)note.textContent='Today: '+todays.length+' of '+active.length+' active staff have attendance entries. Staff without an entry are shown as not marked, not absent.';
 }
 window.openStaffOverview=function(section){
  if(typeof window.tab==='function')window.tab('staff');
  pane(section||'directory');
  const target=$('staff');
  if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
 };

 function staffName(id){return staff.find(s=>s.id===id)?.full_name||'Unknown staff';}
 function renderDirectory(){$('staffDirectoryList').innerHTML=staff.length?staff.map(s=>'<article class="record"><div class="staff-record-top"><b>'+esc(s.full_name)+'</b><span class="staff-state '+(s.is_active?'active':'inactive')+'">'+(s.is_active?'Active':'Inactive')+'</span></div><small>'+esc(s.staff_code)+' · '+(s.salary_type==='monthly'?'Monthly':'Daily')+' · '+money(s.salary_amount)+(s.phone?' · '+esc(s.phone):'')+'</small><div class="rowactions"><button class="secondary" data-edit-staff="'+s.id+'">Edit</button><button class="secondary" data-toggle-staff="'+s.id+'">'+(s.is_active?'Archive':'Reactivate')+'</button></div></article>').join(''):'<p class="muted">No staff added yet. Use Add staff to create the first profile.</p>';}
 function dialog(title,fields,onSave){const dlg=$('dlg'),form=$('form');$('dt').textContent=title;$('fields').innerHTML=fields;form.onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));try{await onSave(values);dlg.close();await window.loadStaffData();}catch(err){notify(err.message||String(err));}};dlg.showModal();}
 const input=(name,label,type='text',value='',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+' required></label>';
 const select=(name,label,opts,value='')=>'<label>'+label+'<select name="'+name+'" required>'+opts.map(o=>'<option value="'+o[0]+'" '+(o[0]===value?'selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select></label>';
 $('addStaff').onclick=()=>dialog('Add staff','<input type="hidden" name="staff_code" value="VF-'+Date.now().toString(36).toUpperCase()+'">'+input('full_name','Full name')+'<label>Phone (optional)<input name="phone" type="tel" value=""></label>'+input('joining_date','Joining date','date',today())+select('salary_type','Salary method',[['monthly','Monthly salary'],['daily','Daily wage']])+input('salary_amount','Salary amount','number','','min="0" step="0.01"')+select('is_active','Status',[['true','Active'],['false','Inactive']]),async v=>{const {error}=await db.from('staff').insert({...v,is_active:v.is_active==='true',salary_amount:Number(v.salary_amount)});if(error)throw error;});
 $('staffDirectoryList').addEventListener('click',async e=>{const edit=e.target.closest('[data-edit-staff]'),toggle=e.target.closest('[data-toggle-staff]');if(edit){const s=staff.find(x=>x.id===edit.dataset.editStaff);if(!s)return;dialog('Edit staff',input('staff_code','Staff ID', 'text',s.staff_code)+input('full_name','Full name','text',s.full_name)+'<label>Phone (optional)<input name="phone" type="tel" value="'+esc(s.phone||'')+'"></label>'+input('joining_date','Joining date','date',s.joining_date)+select('salary_type','Salary method',[['monthly','Monthly salary'],['daily','Daily wage']],s.salary_type)+input('salary_amount','Salary amount','number',s.salary_amount,'min="0" step="0.01"')+select('is_active','Status',[['true','Active'],['false','Inactive']],String(s.is_active)),async v=>{const {error}=await db.from('staff').update({...v,is_active:v.is_active==='true',salary_amount:Number(v.salary_amount)}).eq('id',s.id);if(error)throw error;});}if(toggle){const s=staff.find(x=>x.id===toggle.dataset.toggleStaff);if(!s)return;const {error}=await db.from('staff').update({is_active:!s.is_active}).eq('id',s.id);if(error)notify(error.message);else await window.loadStaffData();}});
 function renderAttendance(){const date=$('attendanceDate').value||today();$('attendanceDate').value=date;const rows=attendance.filter(a=>a.attendance_date===date);$('attendanceList').innerHTML=staff.filter(s=>s.is_active).map(s=>{const a=rows.find(x=>x.staff_id===s.id);return '<article class="record attendance-row"><div><b>'+esc(s.full_name)+'</b><small>'+esc(s.staff_code)+'</small></div><select data-attendance="'+s.id+'" aria-label="Attendance for '+esc(s.full_name)+'"><option value="">Not marked</option>'+[['present','Present'],['absent','Absent'],['half_day','Half-day'],['paid_leave','Paid leave'],['unpaid_leave','Unpaid leave'],['weekly_off','Weekly off'],['holiday','Holiday']].map(o=>'<option value="'+o[0]+'" '+(a?.status===o[0]?'selected':'')+'>'+o[1]+'</option>').join('')+'</select></article>';}).join('')||'<p class="muted">Add active staff to start attendance.</p>';}
 $('attendanceDate').value=today();$('attendanceDate').onchange=renderAttendance;
 $('markAttendance').onclick=async()=>{const date=$('attendanceDate').value;if(!date)return notify('Choose a date first.');for(const el of document.querySelectorAll('[data-attendance]')){if(!el.value)continue;const staff_id=el.dataset.attendance,existing=attendance.find(a=>a.staff_id===staff_id&&a.attendance_date===date);const q=existing?db.from('attendance').update({status:el.value}).eq('id',existing.id):db.from('attendance').insert({staff_id,attendance_date:date,status:el.value});const {error}=await q;if(error)return notify(error.message);}await window.loadStaffData();notify('Attendance saved.');};
 function renderLeaves(){$('leaveList').innerHTML=leaves.length?leaves.map(l=>'<article class="record"><b>'+esc(staffName(l.staff_id))+'</b><small>'+l.start_date+' to '+l.end_date+' · '+l.total_calendar_days+' calendar day(s) · '+esc(l.status)+'</small>'+(l.reason?'<small>'+esc(l.reason)+'</small>':'')+'<div class="rowactions">'+(l.status==='pending'?'<button class="secondary" data-leave-status="approved" data-id="'+l.id+'">Approve</button><button class="danger" data-leave-status="rejected" data-id="'+l.id+'">Reject</button>':'')+'</div></article>').join(''):'<p class="muted">No leave records yet.</p>';}
 $('addLeave').onclick=()=>{if(!staff.length)return notify('Add staff first.');dialog('Record leave',select('staff_id','Staff',staff.map(s=>[s.id,s.full_name]))+input('start_date','First leave date','date',today())+input('end_date','Last leave date','date',today())+'<label>Reason (optional)<textarea name="reason" rows="2"></textarea></label>',async v=>{if(v.end_date<v.start_date)throw Error('End date must be on or after start date.');const {error}=await db.from('staff_leaves').insert({...v,status:'pending'});if(error)throw error;});};
 $('leaveList').addEventListener('click',async e=>{const b=e.target.closest('[data-leave-status]');if(!b)return;const {error}=await db.from('staff_leaves').update({status:b.dataset.leaveStatus}).eq('id',b.dataset.id);if(error)notify(error.message);else await window.loadStaffData();});
 function renderPayroll(){$('payrollList').innerHTML=payroll.length?payroll.map(p=>'<article class="record"><b>'+esc(staffName(p.staff_id))+' · '+money(p.net_amount)+'</b><small>'+p.period_start+' to '+p.period_end+' · '+esc(p.status)+'</small><small>Saved payroll snapshot · payment entry is not enabled yet.</small></article>').join(''):'<p class="muted">No payroll prepared yet. Payroll remains disabled until the agreed salary rules are fully implemented and tested.</p>';}
 // Payroll creation, approval, and payment actions intentionally remain unavailable
 // until the date-specific paid-leave accrual and daily-wage rules are implemented.

})();
