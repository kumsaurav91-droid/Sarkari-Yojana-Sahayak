// admin.js: admin panel (?tab=dashboard|schemes|edit|review|users|messages|logs, ?id= for edit). All data goes through /api/admin/*, which the server protects with requireAdmin.
onReady(async()=>{
  const g=gate('admin');
  if(g){mount(pageHead({title:'Admin panel'})+g);return}
  const tab=Q.get('tab')||'dashboard',M=[['dashboard','Dashboard'],['schemes','Schemes'],['edit','Add scheme'],['review','Review queue'],['users','Users'],['messages','Messages'],['logs','Verification logs']];
  const OPS=['EQ','IN','NOT_IN','LTE','GTE','BETWEEN','NOTE'];
  const rv=r=>r.op==='BETWEEN'?r.min+'-'+r.max:r.list?r.list.join(','):r.op==='LTE'?r.max??'':r.op==='GTE'?r.min??'':r.val??'';
  const ruleRow=(r={k:'age',op:'BETWEEN',mand:true})=>`<tr class="rr"><td><select name="k" aria-label="Criterion">${RULE_KEYS.map(k=>`<option ${k===r.k?'selected':''}>${k}</option>`).join('')}</select></td><td><select name="op" aria-label="Operator">${OPS.map(k=>`<option ${k===r.op?'selected':''}>${k}</option>`).join('')}</select></td><td><input name="val" value="${esc(rv(r))}" placeholder="18-25 or A,B or 300000" aria-label="Value"></td><td style="text-align:center"><input type="checkbox" name="mand" ${r.mand?'checked':''} aria-label="Mandatory"></td><td><input name="desc" value="${esc(r.desc||'')}" placeholder="Criterion text" aria-label="Text shown to users"></td><td style="text-align:center"><button type="button" class="link" data-delrule>remove</button></td></tr>`;
  const table=L=>L.length?`<div class="table-wrap"><table><tr><th>Scheme</th><th>Category</th><th>Status</th><th>Verified</th><th>Review due</th><th>Published</th><th></th></tr>${L.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td class="small">${esc(s.cat)}</td><td>${vchip(s)}</td><td>${s.verified?fmtDate(s.verified):'-'}</td><td>${s.nextReview?fmtDate(s.nextReview):'-'}</td><td>${s.pub?'Yes':'No'}</td><td style="white-space:nowrap"><a href="admin.html?tab=edit&id=${esc(s.id)}">Edit</a> · <button class="link" data-tpub="${esc(s.id)}" data-to="${s.pub?0:1}">${s.pub?'Unpublish':'Publish'}</button></td></tr>`).join('')}</table></div>`:empty('Nothing here.');
  const stat=(n,l)=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`;
  const V={
    async dashboard(){const [s,q]=await Promise.all([API.get('/api/admin/summary'),API.get('/api/admin/review-queue')]);
      return`<h1>Admin dashboard</h1><div class="stats">${stat(s.total,'Total schemes')}${stat(s.verified,'Verified')}${stat(s.underReview,'Under review')}${stat(s.needsVerification,'Needs verification')}${stat(s.overdue,'Review overdue')}${stat(s.users,'Users')}${stat(s.messages,'Messages')}</div><h2 style="margin-top:var(--s6)">Needs attention</h2>${table(q.schemes)}`},
    async schemes(){return`<div class="section-head"><h1>Schemes</h1><a class="btn" href="admin.html?tab=edit">Add scheme</a></div>${table((await API.get('/api/admin/schemes')).schemes)}`},
    async review(){return`<h1>Review queue</h1><p class="muted">Unverified records and records past their review date. An old date does not mean the information is wrong; it means it must be re-checked against the official source.</p>${table((await API.get('/api/admin/review-queue')).schemes)}`},
    async users(){const {users}=await API.get('/api/admin/users');return`<h1>Users</h1><div class="table-wrap"><table><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th>Status</th><th></th></tr>${users.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${x.role}</td><td>${fmtDate(x.created)}</td><td>${x.active?chip('ok','Active'):chip('na','Disabled')}</td><td>${x.id===me().id?'':`<button class="link" data-tuser="${esc(x.id)}">${x.active?'Disable':'Enable'}</button>`}</td></tr>`).join('')}</table></div>`},
    async messages(){const {messages}=await API.get('/api/admin/messages');return`<h1>Messages</h1>${messages.length?`<div class="stack">${messages.map(m=>`<div class="card"><b>${esc(m.name)}</b> (${esc(m.email)}) <span class="muted small">· ${fmtDate(m.at)}${m.topic?' · '+esc(m.topic):''}${m.scheme?' · '+esc(m.scheme):''}</span><p style="margin:10px 0 0">${esc(m.text)}</p></div>`).join('')}</div>`:empty('No messages yet.')}`},
    async logs(){const {logs}=await API.get('/api/admin/logs');return`<h1>Verification logs</h1>${logs.length?`<div class="table-wrap"><table><tr><th>Date</th><th>Admin</th><th>Scheme</th><th>Action</th><th>Status change</th><th>Note</th></tr>${logs.map(l=>`<tr><td>${fmtDate(l.at)}</td><td>${esc(l.admin)}</td><td>${esc(l.name)}</td><td>${esc(l.action)}</td><td>${esc(l.old||'-')} → ${esc(l.nw)}</td><td>${esc(l.note||'')}</td></tr>`).join('')}</table></div>`:empty('No actions logged yet.')}`},
    async edit(){
      const id=Q.get('id'),s=id?(await API.get('/api/admin/schemes/'+encodeURIComponent(id))).scheme:{id:'',name:'',cat:CATS[0],summary:'',amount:'',deadline:'',target:[],benefits:[],docs:[],steps:[],faq:[],url:'',helpline:'',ministry:'',launched:'',overview:'',whoFor:[],keyPoints:[],refs:[],status:'needs_verification',verified:'',interval:180,pub:false,complete:false,kw:'',rules:[]};
      return`<h1>${s.id?'Edit':'Add'} scheme</h1><form id="af" data-id="${esc(s.id)}" class="split admin-grid"><div class="card"><div class="err" id="err" role="alert"></div>
${field('Scheme name (exact official name)','name','text',s.name,'required maxlength="200"')}
<div class="field-row"><div class="field"><label for="f-cat">Category</label><select id="f-cat" name="cat">${CATS.map(c=>`<option ${c===s.cat?'selected':''}>${c}</option>`).join('')}</select></div>${field('Official source URL','url','url',s.url,'placeholder="https://..."')}</div>
${area('Description','summary',s.summary,3)}
<div class="field-row">${field('Benefit amount (as on official site)','amount','text',s.amount||'')}${field('Last date to apply (blank = open)','deadline','date',s.deadline||'')}</div>
<div class="field-row">${field('Target groups (comma separated)','target','text',(s.target||[]).join(', '),'','Student, Job seeker, Entrepreneur, Women, Farmer, Everyone')}${field('Search keywords','kw','text',s.kw)}</div>
${area('Full overview (shown on the detail page; blank line between paragraphs)','overview',s.overview||'',5)}<div class="field-row">${field('Ministry / department','ministry','text',s.ministry||'')}${field('Launched','launched','text',s.launched||'')}</div>${area('Who can apply (one per line)','whoFor',(s.whoFor||[]).join('\n'),3)}${area('Good to know (one per line)','keyPoints',(s.keyPoints||[]).join('\n'),3)}
${field('Helpline numbers','helpline','text',s.helpline||'','maxlength="200"')}${area('More official links (one per line: Label | URL)','refs',(s.refs||[]).map(r=>r.label+' | '+r.url).join('\n'),3)}
${area('Benefits (one per line)','benefits',s.benefits.join('\n'),3)}${area('Required documents (one per line)','docs',s.docs.join('\n'),3)}${area('Application steps (one per line)','steps',s.steps.join('\n'),4)}${area('FAQ (one per line: Question | Answer)','faq',(s.faq||[]).map(f=>f.join(' | ')).join('\n'),3)}
<h3>Eligibility rules</h3><div class="table-wrap"><table class="rules" id="rules"><tr><th>Criterion</th><th>Operator</th><th>Value</th><th style="text-align:center">Must</th><th>Text shown to users</th><th style="text-align:center">Action</th></tr>${s.rules.map(ruleRow).join('')}</table></div>
<p style="margin-top:12px"><button type="button" class="btn o sm" data-addrule>Add rule</button></p>
<label class="check"><input type="checkbox" name="complete" ${s.complete?'checked':''}> Rules fully cover the verified criteria</label></div>
<aside class="card sticky"><h3>Verification</h3><div class="field"><label for="f-status">Status</label><select id="f-status" name="status">${['needs_verification','under_review','verified','outdated'].map(x=>`<option ${x===s.status?'selected':''}>${x}</option>`).join('')}</select></div>
${field('Last verified date','verified','date',s.verified||'')}${field('Review interval (days)','interval','number',s.interval,'min="1"')}${field('Note for the log','note','text','','placeholder="What was checked or changed" maxlength="400"')}
<label class="check"><input type="checkbox" name="pub" ${s.pub?'checked':''}> Published (visible to users)</label><button class="btn full">Save and log</button><p class="muted small" style="margin:12px 0 0">Every save is recorded with admin, date and status change.</p></aside></form>`;
    }
  };
  let body;
  try{body=await (V[tab]||V.dashboard)()}catch(err){body=`<div class="notice red"><b>Could not load</b><p>${esc(err.message)}</p></div>`}
  mount(pageHead({trail:[['Home','index.html'],['Admin','admin.html']],title:'Admin panel'}).replace(/<h1>.*?<\/h1>/,'')+`<div class="split rev admin-split"><nav class="card menu" aria-label="Admin"><h4>Admin panel</h4>${M.map(m=>`<a class="${m[0]===tab?'on':''}" href="admin.html?tab=${m[0]}">${m[1]}</a>`).join('')}</nav><section class="admin-main">${body}</section></div>`);
  document.addEventListener('click',async e=>{const t=e.target.closest('[data-addrule],[data-delrule],[data-tuser],[data-tpub]');if(!t)return;const d=t.dataset;
    try{
      if('addrule'in d)$('#rules').insertAdjacentHTML('beforeend',ruleRow());
      if('delrule'in d)t.closest('tr').remove();
      if('tuser'in d){await API.post(`/api/admin/users/${d.tuser}/toggle`);location.reload()}
      if('tpub'in d){await API.post(`/api/admin/schemes/${d.tpub}/publish`,{publish:d.to==='1'});location.reload()}
    }catch(err){toast(err.message)}});
  document.addEventListener('submit',async e=>{if(e.target.id!=='af')return;e.preventDefault();
    const f=e.target,D=Object.fromEntries(new FormData(f)),id=f.dataset.id,ln=x=>(x||'').split('\n').map(y=>y.trim()).filter(Boolean);
    const rules=$$('tr.rr').map(tr=>{const q=n=>tr.querySelector(`[name=${n}]`),op=q('op').value,v=q('val').value.trim(),r={k:q('k').value,op,mand:q('mand').checked,desc:q('desc').value};
      if(op==='BETWEEN'){const [a,b]=v.split('-');r.min=a;r.max=b}else if(op==='IN'||op==='NOT_IN')r.list=v.split(',').map(x=>x.trim()).filter(Boolean);else if(op==='LTE')r.max=v;else if(op==='GTE')r.min=v;else if(op==='EQ')r.val=v;return r});
    const body={name:D.name,cat:D.cat,summary:D.summary,amount:D.amount,deadline:D.deadline,target:(D.target||'').split(',').map(x=>x.trim()).filter(Boolean),kw:D.kw,benefits:ln(D.benefits),docs:ln(D.docs),steps:ln(D.steps),faq:ln(D.faq).map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]&&x[1]),url:D.url,helpline:D.helpline,ministry:D.ministry,launched:D.launched,overview:D.overview,whoFor:ln(D.whoFor),keyPoints:ln(D.keyPoints),refs:ln(D.refs).map(l=>{const p=l.split('|');return{label:p[0].trim(),url:p.slice(1).join('|').trim()}}).filter(r=>r.url),status:D.status,verified:D.verified,interval:D.interval,pub:!!D.pub,complete:!!D.complete,note:D.note,rules};
    try{id?await API.put('/api/admin/schemes/'+id,body):await API.post('/api/admin/schemes',body);go('admin.html?tab=schemes')}
    catch(err){$('#err').textContent=err.message;window.scrollTo(0,0)}});
});
