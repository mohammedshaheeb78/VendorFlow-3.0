/* VendorFlow Staff Management UI. Uses the existing authenticated Supabase client and RLS. */
(()=>{
 const $=id=>document.getElementById(id), money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let staff=[],attendance=[],leaves=[],payroll=[],payments=[],activePane='directory';
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
 const notify=m=>alert(m);
 function pane(name){activePane=name;document.querySelectorAll('[data-staff-tab]').forEach(b=>b.classList.toggle('active',b.dataset.staffTab===name));document.querySelectorAll('.staff-pane').forEach(s=>s.hidden=s.id!=='staff-'+name);if(name==='attendance')renderAttendance();if(name==='leaves')renderLeaves();if(name==='payroll'){renderPayroll();renderExtraCompensation();}}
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
 $('attendanceList').addEventListener('change',async e=>{
  const el=e.target.closest('[data-attendance]');if(!el||!el.value)return;
  const date=$('attendanceDate').value,staff_id=el.dataset.attendance,status=el.value;
  if(!date)return notify('Choose a date first.');
  if(el.dataset.saving==='true')return;
  el.dataset.saving='true';el.disabled=true;
  try{
   const existing=attendance.find(a=>a.staff_id===staff_id&&a.attendance_date===date);
   const q=existing?db.from('attendance').update({status}).eq('id',existing.id):db.from('attendance').insert({staff_id,attendance_date:date,status});
   const {error}=await q;if(error)throw error;
   await window.loadStaffData();
  }catch(err){
   console.error('Save attendance failed:',err);notify('Could not save attendance: '+err.message);
   renderAttendance();
  }finally{
   const current=document.querySelector('[data-attendance="'+staff_id+'"]');
   if(current){delete current.dataset.saving;current.disabled=false;}
  }
 });
 function renderLeaves(){$('leaveList').innerHTML=leaves.length?leaves.map(l=>'<article class="record"><b>'+esc(staffName(l.staff_id))+'</b><small>'+l.start_date+' to '+l.end_date+' · '+l.total_calendar_days+' calendar day(s) · '+esc(l.status)+'</small>'+(l.reason?'<small>'+esc(l.reason)+'</small>':'')+'<div class="rowactions">'+(l.status==='pending'?'<button class="secondary" data-leave-status="approved" data-id="'+l.id+'">Approve</button><button class="danger" data-leave-status="rejected" data-id="'+l.id+'">Reject</button>':'')+'</div></article>').join(''):'<p class="muted">No leave records yet.</p>';}
 $('addLeave').onclick=()=>{if(!staff.length)return notify('Add staff first.');dialog('Record leave',select('staff_id','Staff',staff.map(s=>[s.id,s.full_name]))+input('start_date','First leave date','date',today())+input('end_date','Last leave date','date',today())+'<label>Reason (optional)<textarea name="reason" rows="2"></textarea></label>',async v=>{if(v.end_date<v.start_date)throw Error('End date must be on or after start date.');const {error}=await db.from('staff_leaves').insert({...v,status:'pending'});if(error)throw error;});};
 $('leaveList').addEventListener('click',async e=>{const b=e.target.closest('[data-leave-status]');if(!b)return;const {error}=await db.from('staff_leaves').update({status:b.dataset.leaveStatus}).eq('id',b.dataset.id);if(error)notify(error.message);else await window.loadStaffData();});
 function previousMonth(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
 function monthDates(ym){const [y,m]=ym.split('-').map(Number);const start=ym+'-01',end=new Date(y,m,0).getDate();return {start,end:ym+'-'+String(end).padStart(2,'0'),days:end,year:y,month:m};}
 function addDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 function earnedLeave(joinDate,throughDate){let total=0;let cursor=joinDate.slice(0,7);const last=throughDate.slice(0,7);while(cursor<=last){const [y,m]=cursor.split('-').map(Number),days=new Date(y,m,0).getDate(),from=cursor===joinDate.slice(0,7)?Number(joinDate.slice(8,10)):1,to=cursor===last?Number(throughDate.slice(8,10)):days;total+=Math.max(0,to-from+1)*2/days;const next=new Date(y,m,1);cursor=next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0');}return total;}
 function leaveAllocation(person,throughDate){
  const days=new Set();leaves.filter(l=>l.staff_id===person.id&&l.status==='approved').forEach(l=>{let d=l.start_date<person.joining_date?person.joining_date:l.start_date;const end=l.end_date>throughDate?throughDate:l.end_date;for(;d<=end;d=addDays(d,1))days.add(d);});
  const result=new Map();let used=0;
  [...days].sort().forEach(d=>{const available=Math.max(0,earnedLeave(person.joining_date,d)-used);const paid=Math.min(1,available);used+=paid;result.set(d,{paid,unpaid:1-paid});});
  return result;
 }
 const round2=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
 async function preparePayroll(){
  const ym=$('payrollMonth').value;if(!/^\d{4}-\d{2}$/.test(ym))return notify('Choose a valid payroll month.');
  const period=monthDates(ym);if(period.end>=ymNow())return notify('Payroll can be prepared only after the selected month has ended, so all attendance can be reviewed.');
  const people=staff.filter(s=>s.is_active&&s.joining_date<=period.end);if(!people.length)return notify('No active staff joined by the end of this month.');
  const saved=[];
  for(const person of people){
   const existing=payroll.find(p=>p.staff_id===person.id&&p.period_start===period.start&&p.period_end===period.end);
   if(existing&&existing.status!=='draft')continue;
   const attendanceByDate=new Map(attendance.filter(a=>a.staff_id===person.id&&a.attendance_date>=period.start&&a.attendance_date<=period.end).map(a=>[a.attendance_date,a.status]));
   const leaveByDate=leaveAllocation(person,period.end);
   const first=person.joining_date>period.start?person.joining_date:period.start;
   const eligibleDays=Math.max(0,Math.round((new Date(period.end+'T12:00:00')-new Date(first+'T12:00:00'))/86400000)+1);
   let absentDays=0,halfDays=0,unpaidStatusDays=0,paidLeaveDays=0,unpaidLeaveDays=0,payableDays=0;
   for(let d=first;d<=period.end;d=addDays(d,1)){
    const leave=leaveByDate.get(d),status=attendanceByDate.get(d);
    if(leave){paidLeaveDays+=leave.paid;unpaidLeaveDays+=leave.unpaid;payableDays+=leave.paid;continue;}
    if(status==='present')payableDays+=1;
    else if(status==='half_day'){halfDays+=.5;payableDays+=.5;}
    else if(status==='absent'){absentDays+=1;}
    else if(status==='unpaid_leave'||status==='paid_leave'){unpaidStatusDays+=1;unpaidLeaveDays+=1;}
   }
   const rate=Number(person.salary_amount),monthlyBase=person.salary_type==='monthly'?rate*eligibleDays/period.days:0;
   const deductionDays=absentDays+halfDays+unpaidStatusDays+unpaidLeaveDays;
   const gross=person.salary_type==='monthly'?Math.max(0,monthlyBase-(rate/period.days)*deductionDays):rate*payableDays;
   const snapshot={version:1,method:person.salary_type,month_days:period.days,eligible_days:eligibleDays,base_amount:round2(monthlyBase),absent_days:absentDays,half_day_deduction_days:halfDays,unpaid_attendance_days:unpaidStatusDays,paid_leave_days:round2(paidLeaveDays),unpaid_leave_days:round2(unpaidLeaveDays),payable_days:round2(payableDays),allowances:0,advance_recovery:0,other_deductions:0,paid_leave_policy:'2 days per calendar month, accrued daily from joining date; unlimited carry-forward',rounding:'Amounts rounded to 2 decimal places'};
   const row={staff_id:person.id,period_start:period.start,period_end:period.end,salary_type_snapshot:person.salary_type,salary_amount_snapshot:rate,paid_leave_days:round2(paidLeaveDays),unpaid_leave_days:round2(unpaidLeaveDays),payable_days:round2(payableDays),gross_amount:round2(gross),other_deductions:0,net_amount:round2(gross),calculation_snapshot:snapshot,status:'draft'};
   const q=existing?db.from('payroll').update(row).eq('id',existing.id):db.from('payroll').insert(row);
   const {error}=await q;if(error)throw error;saved.push(person.full_name);
  }
  await window.loadStaffData();
  notify(saved.length?'Draft payroll prepared for '+saved.length+' staff member(s). Review each calculation before approval.':'No new drafts created; this month may already be approved.');
 }
 function ymNow(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
 function renderPayroll(){
  if(!$('payrollMonth').value)$('payrollMonth').value=previousMonth();
  $('payrollList').innerHTML=payroll.length?payroll.slice().sort((a,b)=>b.period_start.localeCompare(a.period_start)).map(p=>{
   const snap=p.calculation_snapshot||{},paid=payments.filter(x=>x.payroll_id===p.id).reduce((n,x)=>n+Number(x.amount),0)+salaryPayouts.filter(x=>x.staff_id===p.staff_id&&x.salary_month===p.period_start).reduce((n,x)=>n+Number(x.amount),0),balance=Math.max(0,Number(p.net_amount)-paid);
   return '<article class="record payroll-record"><div class="staff-record-top"><b>'+esc(staffName(p.staff_id))+' · '+money(p.net_amount)+'</b><span class="staff-state '+(p.status==='approved'?'active':'inactive')+'">'+esc(p.status)+'</span></div><small>'+p.period_start+' to '+p.period_end+' · '+(p.salary_type_snapshot==='monthly'?'Monthly salary':'Daily wage')+'</small><div class="payroll-summary"><span>Paid leave <b>'+Number(p.paid_leave_days||0).toFixed(2)+'</b></span><span>Unpaid leave <b>'+Number(p.unpaid_leave_days||0).toFixed(2)+'</b></span><span>Payable days <b>'+Number(p.payable_days||0).toFixed(2)+'</b></span><span>Paid <b>'+money(paid)+'</b></span><span>Balance <b>'+money(balance)+'</b></span></div><small>Gross '+money(p.gross_amount)+' · Allowances '+money(snap.allowances||0)+' · Deductions '+money(p.other_deductions||0)+'</small><div class="rowactions">'+(p.status==='draft'?'<button class="secondary" data-adjust-payroll="'+p.id+'">Adjust</button><button class="primary" data-approve-payroll="'+p.id+'">Review &amp; approve</button>':'')+(p.status==='approved'&&balance>.009?'<button class="primary" data-pay-payroll="'+p.id+'">Record payment</button>':'')+'</div></article>';
  }).join(''):'<p class="empty-state">No payroll prepared yet. Choose a completed month and prepare draft calculations.</p>';
 }
 function payrollDetail(p){const s=p.calculation_snapshot||{};return 'Base '+money(s.base_amount||p.gross_amount)+' · Absent '+(s.absent_days||0)+' day(s) · Half-day '+(s.half_day_deduction_days||0)+' day(s) · Approved leave paid '+Number(p.paid_leave_days||0).toFixed(2)+' day(s) · Unpaid leave '+Number(p.unpaid_leave_days||0).toFixed(2)+' day(s).';}
 $('createPayroll').disabled=false;$('createPayroll').textContent='Prepare payroll';$('createPayroll').onclick=()=>preparePayroll().catch(e=>notify('Could not prepare payroll: '+e.message));
 $('payrollList').addEventListener('click',async e=>{
  const adjust=e.target.closest('[data-adjust-payroll]'),approve=e.target.closest('[data-approve-payroll]'),pay=e.target.closest('[data-pay-payroll]');
  if(adjust){const p=payroll.find(x=>x.id===adjust.dataset.adjustPayroll);if(!p||p.status!=='draft')return;const snap=p.calculation_snapshot||{};dialog('Adjust draft · '+staffName(p.staff_id),input('allowances','Allowances','number',snap.allowances||0,'min="0" step="0.01"')+input('advance_recovery','Advance recovery','number',snap.advance_recovery||0,'min="0" step="0.01"')+input('other_deductions','Other deductions','number',snap.other_deductions||0,'min="0" step="0.01"')+'<p class="muted">'+esc(payrollDetail(p))+'</p>',async v=>{const a=Number(v.allowances),r=Number(v.advance_recovery),o=Number(v.other_deductions);if([a,r,o].some(x=>!Number.isFinite(x)||x<0))throw Error('Amounts must be zero or greater.');const outstanding=cashAdvances.filter(x=>x.staff_id===p.staff_id).reduce((n,x)=>n+outstandingAdvance(x),0);if(r>outstanding+.001)throw Error('Recovery cannot exceed the outstanding cash advance of '+money(outstanding)+'.');const next={...snap,allowances:a,advance_recovery:r,other_deductions:o};const net=round2(Math.max(0,Number(p.gross_amount)+a-r-o));const {error}=await db.from('payroll').update({other_deductions:round2(r+o),net_amount:net,calculation_snapshot:next}).eq('id',p.id).eq('status','draft');if(error)throw error;});}
  if(approve){const p=payroll.find(x=>x.id===approve.dataset.approvePayroll);if(!p||p.status!=='draft')return;if(!confirm('Approve payroll for '+staffName(p.staff_id)+'?\n'+payrollDetail(p)+'\nNet salary: '+money(p.net_amount)+'. Approved payroll will be locked as a saved snapshot.'))return;const recovery=Number((p.calculation_snapshot||{}).advance_recovery||0);
   if(recovery>0){
    let remaining=recovery;
    const open=cashAdvances.filter(a=>a.staff_id===p.staff_id&&outstandingAdvance(a)>.009).sort((a,b)=>a.advance_date.localeCompare(b.advance_date));
    for(const a of open){if(remaining<=.001)break;const part=Math.min(remaining,outstandingAdvance(a));const {error:repayError}=await db.from('staff_cash_advance_repayments').insert({advance_id:a.id,staff_id:p.staff_id,payroll_id:p.id,recovery_date:p.period_end,amount:round2(part),note:'Payroll recovery'});if(repayError){await db.from('staff_cash_advance_repayments').delete().eq('payroll_id',p.id);return notify('Could not record advance recovery: '+repayError.message);}remaining=round2(remaining-part);}
    if(remaining>.001){await db.from('staff_cash_advance_repayments').delete().eq('payroll_id',p.id);return notify('Outstanding advance changed. Refresh and adjust the recovery amount.');}
   }
   const {error}=await db.from('payroll').update({status:'approved',approved_at:new Date().toISOString()}).eq('id',p.id).eq('status','draft');
   if(error){await db.from('staff_cash_advance_repayments').delete().eq('payroll_id',p.id);notify(error.message);}else await window.loadStaffData();}
  if(pay){const p=payroll.find(x=>x.id===pay.dataset.payPayroll);if(!p||p.status!=='approved')return;const paid=payments.filter(x=>x.payroll_id===p.id).reduce((n,x)=>n+Number(x.amount),0)+salaryPayouts.filter(x=>x.staff_id===p.staff_id&&x.salary_month===p.period_start).reduce((n,x)=>n+Number(x.amount),0),balance=round2(Number(p.net_amount)-paid);if(balance<=0)return;dialog('Record salary payment · '+staffName(p.staff_id),input('payment_date','Payment date','date',today())+input('amount','Amount','number',balance,'min="0.01" max="'+balance+'" step="0.01"')+select('payment_method','Payment method',[['bank','Bank transfer'],['upi','UPI'],['cash','Cash'],['cheque','Cheque']], 'bank')+'<label>Reference (optional)<input name="reference" value=""></label><label>Note (optional)<textarea name="note" rows="2"></textarea></label>',async v=>{const amount=Number(v.amount);if(!Number.isFinite(amount)||amount<=0||amount>balance+.001)throw Error('Payment must be greater than zero and cannot exceed the remaining balance.');const {error}=await db.from('salary_payments').insert({payroll_id:p.id,staff_id:p.staff_id,payment_date:v.payment_date,amount:round2(amount),payment_method:v.payment_method,reference:v.reference||null,note:v.note||null});if(error)throw error;});}
 });



 // Flexible salary instalments and separate cash-advance ledger.
 let cashAdvances=[],advanceRepayments=[],salaryPayouts=[];
 async function loadExtraCompensation(){
  [cashAdvances,advanceRepayments,salaryPayouts]=await Promise.all([
   fetchRows('staff_cash_advances','advance_date'),
   fetchRows('staff_cash_advance_repayments','recovery_date'),
   fetchRows('staff_salary_payouts','payment_date')
  ]);
 }
 const originalLoadStaffData=window.loadStaffData;
 window.loadStaffData=async function(){
  await originalLoadStaffData();
  try{await loadExtraCompensation();if(activePane==='payroll'){renderPayroll();renderExtraCompensation();}}
  catch(e){console.error('Compensation ledger:',e);notify('Payroll loaded, but advance/payout records could not be loaded: '+e.message);}
 };
 function outstandingAdvance(a){return round2(Number(a.amount)-advanceRepayments.filter(r=>r.advance_id===a.id).reduce((n,r)=>n+Number(r.amount),0));}
 function renderExtraCompensation(){
  const host=$('advancePayoutSummary');if(!host)return;
  host.innerHTML='<h4>Cash advances outstanding</h4>'+
   (cashAdvances.filter(a=>outstandingAdvance(a)>.009).map(a=>{
    const repaid=round2(Number(a.amount)-outstandingAdvance(a));
    return '<article class="record"><b>'+esc(staffName(a.staff_id))+' · '+money(outstandingAdvance(a))+' outstanding</b><small>Advance '+money(a.amount)+' · '+esc(a.advance_date)+(a.note?' · '+esc(a.note):'')+'</small><div class="rowactions"><button class="secondary" data-edit-cash-advance="'+a.id+'">Edit</button>'+(repaid<=.009?'<button type="button" class="danger" data-delete-cash-advance="'+a.id+'">Delete</button>':'<span class="muted">Repayment recorded · deletion disabled</span>')+'</div></article>';
   }).join('')||'<p class="muted">No outstanding cash advances.</p>')+
   '<h4>Salary instalments recorded</h4>'+
   (salaryPayouts.slice().sort((a,b)=>b.payment_date.localeCompare(a.payment_date)).map(p=>'<article class="record"><b>'+esc(staffName(p.staff_id))+' · '+money(p.amount)+'</b><small>'+esc(p.payment_date)+' · Salary month '+esc(p.salary_month)+(p.payment_method?' · '+esc(p.payment_method):'')+'</small><div class="rowactions"><button class="secondary" data-edit-salary-payout="'+p.id+'">Edit</button><button class="danger" data-delete-salary-payout="'+p.id+'">Delete</button></div></article>').join('')||'<p class="muted">No salary instalments recorded yet.</p>');
 }
 $('recordSalaryPayout').onclick=()=>{
  const active=staff.filter(s=>s.is_active);if(!active.length)return notify('Add active staff first.');
  dialog('Record salary instalment',select('staff_id','Staff',active.map(s=>[s.id,s.full_name]))+input('payment_date','Payment date','date',today())+input('salary_month','Salary month','month',ymNow())+input('amount','Amount','number','','min="0.01" step="0.01"')+select('payment_method','Payment method',[['cash','Cash'],['bank','Bank transfer'],['upi','UPI'],['cheque','Cheque']],'cash')+'<label>Note (optional)<textarea name="note" rows="2"></textarea></label>',async v=>{
   const amount=Number(v.amount);if(!Number.isFinite(amount)||amount<=0)throw Error('Enter an amount greater than zero.');
   const {error}=await db.from('staff_salary_payouts').insert({staff_id:v.staff_id,payment_date:v.payment_date,salary_month:v.salary_month+'-01',amount:round2(amount),payment_method:v.payment_method,note:v.note||null});
   if(error)throw error;
  });
 };
 $('advancePayoutSummary').addEventListener('click',async e=>{
  const editAdvance=e.target.closest('[data-edit-cash-advance]'),deleteAdvance=e.target.closest('[data-delete-cash-advance]'),editPayout=e.target.closest('[data-edit-salary-payout]'),deletePayout=e.target.closest('[data-delete-salary-payout]');
  if(editAdvance){
   const a=cashAdvances.find(x=>x.id===editAdvance.dataset.editCashAdvance);if(!a)return;
   const repaid=round2(Number(a.amount)-outstandingAdvance(a));
   dialog('Edit cash advance · '+staffName(a.staff_id),input('advance_date','Date given','date',a.advance_date)+input('amount','Cash advance amount','number',a.amount,'min="'+Math.max(.01,repaid).toFixed(2)+'" step="0.01"')+'<label>Note (optional)<textarea name="note" rows="2">'+esc(a.note||'')+'</textarea></label>'+ (repaid>0?'<p class="muted">Already recovered: '+money(repaid)+'. The new total cannot be lower than this amount.</p>':''),async v=>{
    const amount=Number(v.amount);if(!Number.isFinite(amount)||amount<=0||amount<repaid-.001)throw Error('Advance total cannot be less than the amount already recovered ('+money(repaid)+').');
    const {error}=await db.from('staff_cash_advances').update({advance_date:v.advance_date,amount:round2(amount),note:v.note||null}).eq('id',a.id);if(error)throw error;
   });
  }
  if(deleteAdvance){
   const a=cashAdvances.find(x=>x.id===deleteAdvance.dataset.deleteCashAdvance);if(!a)return;
   const repaid=round2(Number(a.amount)-outstandingAdvance(a));if(repaid>.009)return notify('This advance has repayments recorded, so it cannot be deleted. Edit the details instead.');
   if(!confirm('Delete this cash advance of '+money(a.amount)+' for '+staffName(a.staff_id)+'? This cannot be undone.'))return;
   try{const {data,error}=await db.from('staff_cash_advances').delete().eq('id',a.id).select('id');if(error)throw error;if(!data?.length)throw Error('No row was deleted. Check that you are signed in with the owner account and have access to staff records.');await window.loadStaffData();}catch(err){console.error('Delete cash advance failed:',err);notify('Could not delete cash advance: '+err.message);}
  }
  if(editPayout){
   const p=salaryPayouts.find(x=>x.id===editPayout.dataset.editSalaryPayout);if(!p)return;
   dialog('Edit salary instalment · '+staffName(p.staff_id),input('payment_date','Payment date','date',p.payment_date)+input('salary_month','Salary month','month',p.salary_month.slice(0,7))+input('amount','Amount','number',p.amount,'min="0.01" step="0.01"')+select('payment_method','Payment method',[['cash','Cash'],['bank','Bank transfer'],['upi','UPI'],['cheque','Cheque']],p.payment_method||'cash')+'<label>Note (optional)<textarea name="note" rows="2">'+esc(p.note||'')+'</textarea></label>',async v=>{
    const amount=Number(v.amount);if(!Number.isFinite(amount)||amount<=0)throw Error('Enter an amount greater than zero.');
    const {error}=await db.from('staff_salary_payouts').update({payment_date:v.payment_date,salary_month:v.salary_month+'-01',amount:round2(amount),payment_method:v.payment_method,note:v.note||null}).eq('id',p.id);if(error)throw error;
   });
  }
  if(deletePayout){
   const p=salaryPayouts.find(x=>x.id===deletePayout.dataset.deleteSalaryPayout);if(!p)return;
   if(!confirm('Delete this salary instalment of '+money(p.amount)+' for '+staffName(p.staff_id)+'? The recorded salary-paid total will decrease.'))return;
   try{const {data,error}=await db.from('staff_salary_payouts').delete().eq('id',p.id).select('id');if(error)throw error;if(!data?.length)throw Error('No row was deleted. Check that you are signed in with the owner account and have access to staff records.');await window.loadStaffData();}catch(err){console.error('Delete salary instalment failed:',err);notify('Could not delete salary instalment: '+err.message);}
  }
 });
 $('recordCashAdvance').onclick=()=>{
  const active=staff.filter(s=>s.is_active);if(!active.length)return notify('Add active staff first.');
  dialog('Give cash advance',select('staff_id','Staff',active.map(s=>[s.id,s.full_name]))+input('advance_date','Date given','date',today())+input('amount','Cash advance amount','number','','min="0.01" step="0.01"')+'<label>Note (optional)<textarea name="note" rows="2"></textarea></label><p class="muted">This is separate from salary instalments. It can exceed monthly salary and is not deducted until a recovery is recorded.</p>',async v=>{
   const amount=Number(v.amount);if(!Number.isFinite(amount)||amount<=0)throw Error('Enter an amount greater than zero.');
   const {error}=await db.from('staff_cash_advances').insert({staff_id:v.staff_id,advance_date:v.advance_date,amount:round2(amount),note:v.note||null});
   if(error)throw error;
  });
 };

})();
