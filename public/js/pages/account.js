// account.js: user dashboard (?tab=overview|saved|checks|recs|profile|settings). History comes from the server and is private to the user.
onReady(async()=>{
  const g=gate(),tab=Q.get('tab')||'overview',M=[['overview','Overview'],['saved','Saved schemes'],['checks','Eligibility checks'],['recs','Recommendation history'],['profile','Profile'],['settings','Settings']];
  if(g){mount(pageHead({title:'My account'})+g);return}
  const u=me();let checks=[],runs=[];
  try{[checks,runs]=await Promise.all([API.get('/api/history/eligibility').then(r=>r.checks),API.get('/api/history/recommendations').then(r=>r.runs)])}catch(e){}
  const T={
    overview(){const pk=['dateOfBirth','state','educationLevel','occupation','annualFamilyIncome'],f=pk.filter(k=>u.profile[k]!==''&&u.profile[k]!==undefined).length*20;
      const dl=u.saved.map(schemeById).filter(s=>s&&s.deadline&&daysLeft(s)>=0).sort((a,b)=>a.deadline.localeCompare(b.deadline));
      return`<h1>Welcome back, ${esc(u.name)}</h1><div class="card"><b>Profile completeness: ${f}%</b><div class="bar" style="margin:10px 0"><i style="width:${f}%"></i></div><p class="muted small">Add details only when a scheme needs them.</p></div>
<div class="stats" style="margin-top:var(--s4)"><div class="stat"><b>${u.saved.length}</b><span>Saved schemes</span></div><div class="stat"><b>${checks.length}</b><span>Eligibility checks</span></div><div class="stat"><b>${runs.length}</b><span>Recommendation runs</span></div></div>
<h2 style="margin-top:var(--s6)">Upcoming deadlines</h2>${dl.length?`<div class="stack">${dl.map(s=>`<div class="card item"><a href="${href.scheme(s.id)}"><b>${esc(s.name)}</b></a><span class="muted small">${dtxt(s)}</span></div>`).join('')}</div>`:'<p class="muted">No deadlines for your saved schemes.</p>'}
<h2 style="margin-top:var(--s6)">Next steps</h2><div class="card"><ul class="checklist">${[[f>=60,'Complete your profile','account.html?tab=profile'],[u.saved.length>0,'Save a scheme','schemes.html'],[checks.length>0,'Run an eligibility check','eligibility.html'],[runs.length>0,'See your recommendations','recommendations.html']].map(x=>`<li>${x[0]?'☑':'☐'} <a href="${x[2]}">${x[1]}</a></li>`).join('')}</ul></div>`},
    saved(){const L=u.saved.map(schemeById).filter(Boolean);return`<h1>Saved schemes</h1>${L.length?`<div class="grid g2">${L.map(card).join('')}</div>`:empty('Nothing saved yet.','<a class="btn sm" href="schemes.html">Browse schemes</a>')}`},
    checks(){return`<h1>Eligibility checks</h1>${checks.length?`<div class="table-wrap"><table><tr><th>Scheme</th><th>Date</th><th>Result</th></tr>${checks.map(x=>`<tr><td><a href="${href.scheme(x.schemeId)}">${esc(x.name)}</a></td><td>${fmtDate(x.at)}</td><td>${chip(OV[x.overall][0],OV[x.overall][1])}</td></tr>`).join('')}</table></div>`:empty('No checks yet.','<a class="btn sm" href="eligibility.html">Check a scheme</a>')}`},
    recs(){return`<h1>Recommendation history</h1>${runs.length?`<div class="stack">${runs.map(x=>`<div class="card"><b>${fmtDate(x.at)}</b> <span class="muted">· ${esc(x.intent||'All categories')}</span><div class="stack" style="margin-top:12px;gap:8px">${x.items.map(i=>`<div>${chip(LC[i.label]||'na',i.label)} ${esc(i.name)}</div>`).join('')}</div></div>`).join('')}</div>`:empty('No history yet.')}`},
    profile(){const p=u.profile,pk=['dateOfBirth','state','educationLevel','occupation','annualFamilyIncome','gender'],filled=pk.filter(k=>p[k]!==''&&p[k]!==undefined).length,pct=Math.round((filled/pk.length)*100),init=(u.name||'User').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
      return`<h1>Profile</h1>
<div class="card" style="margin-bottom:var(--s4);display:flex;gap:var(--s4);align-items:center;flex-wrap:wrap">
  <div style="width:48px;height:48px;background:var(--brand);color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700">${init}</div>
  <div style="flex:1;min-width:200px">
    <div style="display:flex;align-items:center;gap:8px"><h3 style="margin:0">${esc(u.name)}</h3><span class="chip ok">${u.role==='admin'?'Admin':'Citizen'}</span></div>
    <div class="muted small" style="margin-top:2px">${esc(u.email)} · <span class="muted">Profile ${pct}% complete</span></div>
  </div>
  <a class="btn o sm" href="schemes.html">Explore schemes</a>
</div>
<form class="card" id="pf" style="max-width:680px"><div id="msg" class="err" role="alert"></div>
<h3 style="margin-bottom:var(--s3)">1. Personal details</h3>
${field('Full name','name','text',u.name,'maxlength="100"')}
<div class="field-row">${field('Date of birth','dateOfBirth','date',p.dateOfBirth)}${sel('Gender','gender',OPT.gender,p.gender)}</div>
<hr style="margin:var(--s4) 0">
<h3 style="margin-bottom:var(--s3)">2. Location & Qualification</h3>
<div class="field-row">${sel('State / UT of residence','state',OPT.state,p.state)}${sel('Education level','educationLevel',OPT.educationLevel,p.educationLevel)}</div>
<div class="field-row">${sel('Occupation','occupation',OPT.occupation,p.occupation)}${field('Annual family income (₹)','annualFamilyIncome','number',p.annualFamilyIncome,'min="0"','Optional. Used only for subsidy rules.')}</div>
<div class="notice brand" style="margin-top:var(--s4)"><b>Privacy guarantee</b><p class="small muted">We do not ask for or store Aadhaar numbers, bank account numbers or financial documents. Answers are stored in your secure account solely to check government scheme eligibility.</p></div>
<div style="display:flex;gap:var(--s3);margin-top:var(--s4)"><button class="btn">Save profile</button></div></form>`},
    settings(){const l=I18n.get();
      return`<h1>Settings</h1>
<div class="stack" style="max-width:680px">
  <div class="card"><h3>Language & Preferences</h3><p class="muted small">Choose your preferred interface language.</p>
    <div style="display:flex;gap:var(--s3);align-items:center;margin-top:var(--s3)"><button type="button" class="btn ${l==='en'?'':'o'} sm" data-lang="en">English</button><button type="button" class="btn ${l==='hi'?'':'o'} sm" data-lang="hi">हिंदी (Hindi)</button></div>
  </div>
  <div class="card"><h3>Data Management & Privacy</h3><p class="muted small">Download a copy of your stored profile details and eligibility search history.</p>
    <div class="stats" style="margin:var(--s3) 0"><div class="stat"><b>${u.saved.length}</b><span>Saved schemes</span></div><div class="stat"><b>${checks.length}</b><span>Eligibility checks</span></div><div class="stat"><b>${runs.length}</b><span>Recommendation runs</span></div></div>
    <div style="display:flex;gap:var(--s3);flex-wrap:wrap"><button type="button" class="btn o sm" id="export-data">Export my data (JSON)</button></div>
    <p class="muted xs" style="margin-top:12px">In accordance with data minimization principles, your data is never sold or shared with commercial third parties.</p>
  </div>
  <form class="card" id="delf"><h3 style="color:var(--no)">Danger Zone: Delete Account</h3><p class="muted small">Permanently removes your account, personal profile, saved schemes and eligibility history from our database. This action cannot be undone.</p><div id="msg" class="err" role="alert"></div>
    ${field('Confirm with your password to delete','password','password','','required autocomplete="current-password"')}
    <button class="btn o" style="border-color:var(--no);color:var(--no)">Delete my account</button>
  </form>
</div>`}
  };
  const draw=()=>mount(pageHead({trail:[['Home','index.html'],['My account','account.html']],title:'My account'}).replace(/<h1>.*?<\/h1>/,'')+`<div class="split rev"><nav class="card menu" aria-label="Account">${M.map(m=>`<a class="${m[0]===tab?'on':''}" href="account.html?tab=${m[0]}">${m[1]}</a>`).join('')}</nav><section>${(T[tab]||T.overview)()}</section></div>`);
  draw();
  window.onSaveChange=()=>{if(tab==='saved')draw()};
  document.addEventListener('click',e=>{
    if(e.target.id==='export-data'||e.target.closest('#export-data')){
      e.preventDefault();
      const exportObj={exportedAt:new Date().toISOString(),user:{name:u.name,email:u.email,role:u.role,profile:u.profile},savedSchemes:u.saved,eligibilityChecks:checks,recommendationRuns:runs};
      const blob=new Blob([JSON.stringify(exportObj,null,2)],{type:'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`sarkari-yojana-data-${u.email.split('@')[0]}.json`;a.click();toast('Profile data exported');
    }
  });
  document.addEventListener('submit',async e=>{
    if(e.target.id==='pf'){e.preventDefault();const D=Object.fromEntries(new FormData(e.target));
      try{const r=await API.put('/api/profile',{name:D.name,profile:{dateOfBirth:D.dateOfBirth,state:D.state,educationLevel:D.educationLevel,occupation:D.occupation,gender:D.gender,annualFamilyIncome:D.annualFamilyIncome}});S.user=r.user;toast('Profile saved');Layout.init()}
      catch(err){$('#msg').textContent=err.message}}
    if(e.target.id==='delf'){e.preventDefault();if(!confirm('Delete your account and all data? This cannot be undone.'))return;
      try{await API.del('/api/account',{password:new FormData(e.target).get('password')});go('index.html')}catch(err){$('#msg').textContent=err.message}}
  });
});
