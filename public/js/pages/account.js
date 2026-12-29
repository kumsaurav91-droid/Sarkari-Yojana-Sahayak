// account.js: user dashboard (?tab=overview|saved|checks|recs|profile|settings).
// All history comes from the server and is private to the logged-in user.
onReady(async()=>{
  const g=gate(),tab=Q.get('tab')||'overview';
  if(g){mount(`<div class="acc-gate">${pageHead({title:'My account'})}${g}</div>`);return}
  const u=me();let checks=[],runs=[];
  try{[checks,runs]=await Promise.all([API.get('/api/history/eligibility').then(r=>r.checks),API.get('/api/history/recommendations').then(r=>r.runs)])}catch(e){}

  const IC={
    account:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M12 3l8 4v5c0 5-3.5 8.5-8 9.5C7.5 20.5 4 17 4 12V7l8-4z"/></svg>',
    overview:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    saved:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
    checks:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>',
    recs:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M12 3l2.4 5.2L20 9l-4 4 1 5.8-5-2.7-5 2.7 1-5.8-4-4 5.6-.8z"/></svg>',
    profile:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
    settings:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1-2.1 2.1-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21h-3v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1-2.1-2.1.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3v-3h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1 2.1-2.1.1.1a1.6 1.6 0 0 0 1.8.3 1.6 1.6 0 0 0 1-1.5V3h3v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1 2.1 2.1-.1.1a1.6 1.6 0 0 0-.3 1.8 1.6 1.6 0 0 0 1.5 1H21v3h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>'
  };

  const PK=['dateOfBirth','state','educationLevel','occupation','annualFamilyIncome','gender','areaType','rationCard','socialCategory','disabilityStatus'];
  const filledCount=p=>PK.filter(k=>p[k]!==''&&p[k]!==undefined&&p[k]!==null).length;
  const pctOf=p=>Math.round((filledCount(p)/PK.length)*100);
  const initOf=name=>(name||u.email||'U').trim().split(/\s+/).map(w=>w[0]).join('').toUpperCase().slice(0,2);
  const avatarEl=()=>u.avatarUrl
    ? `<div class="acc-avatar has-img"><img src="${esc(u.avatarUrl)}" alt="${esc(u.name)}" referrerpolicy="no-referrer"></div>`
    : `<div class="acc-avatar">${esc(initOf(u.name))}</div>`;
  const ageFromDob=dob=>{
    if(!dob)return'';
    const d=new Date(dob+'T00:00:00');if(Number.isNaN(d.getTime()))return'';
    const now=new Date();let a=now.getFullYear()-d.getFullYear();
    const m=now.getMonth()-d.getMonth();if(m<0||(m===0&&now.getDate()<d.getDate()))a--;
    return a>=0&&a<=120?`${a} years old`:'';
  };
  const providerBadge=()=>u.authProvider==='google'
    ?'<span class="chip xs info">Google sign-in</span>'
    :u.authProvider==='firebase'
      ?'<span class="chip xs ok">Verified email</span>'
      :'<span class="chip xs na">Email &amp; password</span>';
  const providerLabel=()=>u.authProvider==='google'?'Google (Firebase)':u.authProvider==='firebase'?'Email & password (Verified)':'Email & password';

  const M=[
    ['overview','Overview',0],
    ['saved','Saved schemes',u.saved.length],
    ['checks','Eligibility checks',checks.length],
    ['recs','Recommendations',runs.length],
    ['profile','Profile',0],
    ['settings','Settings',0]
  ];

  const T={
    overview(){
      const pct=pctOf(u.profile),filled=filledCount(u.profile);
      const dl=u.saved.map(schemeById).filter(s=>s&&s.deadline&&daysLeft(s)>=0).sort((a,b)=>a.deadline.localeCompare(b.deadline));
      return`<div class="card acc-hero">
  ${avatarEl()}
  <div class="acc-hero-info">
    <div class="acc-hero-top"><h1>Welcome back, ${esc(u.name)}</h1>${u.role==='admin'?'<span class="chip xs info">Admin</span>':''}${providerBadge()}</div>
    <p class="muted small" style="margin:2px 0 0">${esc(u.email)} · Profile ${pct}% complete (${filled}/${PK.length} details)</p>
    <div class="bar acc-bar"><i style="width:${pct}%"></i></div>
  </div>
  <a class="btn sm" href="account.html?tab=profile">${pct<100?'Complete profile':'Edit profile'}</a>
</div>
<div class="adm-stats" style="margin-top:var(--s4)">
  <a class="adm-stat brand" href="account.html?tab=saved"><b>${u.saved.length}</b><span>Saved schemes</span></a>
  <a class="adm-stat ok" href="account.html?tab=checks"><b>${checks.length}</b><span>Eligibility checks</span></a>
  <a class="adm-stat info" href="account.html?tab=recs"><b>${runs.length}</b><span>Recommendation runs</span></a>
  <a class="adm-stat" href="account.html?tab=profile"><b>${pct}%</b><span>Profile completeness</span></a>
</div>
<div class="acc-grid">
  <div class="card acc-box">
    <div class="section-head" style="margin-bottom:12px"><h2 style="margin:0;font-size:17px">Upcoming deadlines</h2><a class="small" href="account.html?tab=saved">View saved →</a></div>
    ${dl.length?`<div class="acc-deadlines">${dl.map(s=>`<a class="acc-dl-row" href="${href.scheme(s.id)}"><b>${esc(s.name)}</b><span class="chip xs info">${esc(dtxt(s))}</span></a>`).join('')}</div>`:'<p class="muted small" style="margin:0">No upcoming deadlines among your saved schemes.</p>'}
  </div>
  <div class="card acc-box">
    <h2 style="margin:0 0 12px;font-size:17px">Next steps</h2>
    <ul class="acc-steps">
      ${[
        [pct>=67,'Complete your profile details','account.html?tab=profile'],
        [u.saved.length>0,'Save schemes you want to track','schemes.html'],
        [checks.length>0,'Run an eligibility check','eligibility.html'],
        [runs.length>0,'See personalized recommendations','recommendations.html']
      ].map(x=>`<li class="${x[0]?'done':''}"><span class="acc-ck">${x[0]?'✓':''}</span><a href="${x[2]}">${x[1]}</a></li>`).join('')}
    </ul>
  </div>
</div>`;
    },

    saved(){
      const L=u.saved.map(schemeById).filter(Boolean);
      return`<div class="section-head"><h1>Saved schemes</h1><a class="btn o sm" href="schemes.html">Browse all schemes</a></div>
${L.length?`<div class="grid g2">${L.map(card).join('')}</div>`:empty('Nothing saved yet. Save schemes to track deadlines here.','<a class="btn sm" href="schemes.html">Browse schemes</a>')}`;
    },

    checks(){
      const shortOv={MATCHED:'Matched',NOT_MET:'Not met',MORE_INFO:'More info needed',UNABLE:'Unable to assess'};
      return`<div class="section-head"><h1>Eligibility checks</h1><a class="btn sm" href="eligibility.html">New check</a></div>
${checks.length?`<div class="table-wrap"><table class="adm-table"><thead><tr><th>Scheme</th><th>Checked on</th><th>Result</th><th></th></tr></thead><tbody>${checks.map(x=>`<tr>
  <td class="adm-primary" title="${esc(x.name)}"><a class="adm-act-link" href="${href.scheme(x.schemeId)}"><b>${esc(x.name)}</b></a></td>
  <td class="adm-nw muted small">${fmtDate(x.at)}</td>
  <td class="adm-nw"><span class="chip xs ${OV[x.overall][0]}">${esc(shortOv[x.overall]||OV[x.overall][1])}</span></td>
  <td class="adm-nw"><a class="small" href="${href.scheme(x.schemeId)}">View →</a></td>
</tr>`).join('')}</tbody></table></div>`:empty('No eligibility checks yet.','<a class="btn sm" href="eligibility.html">Check a scheme</a>')}`;
    },

    recs(){
      const shortLbl={'Strong potential match':'Strong match','Potential match requiring additional information':'Needs more info','Lower-priority alternative':'Alternative','Criteria not met':'Not met'};
      return`<div class="section-head"><h1>Recommendation history</h1><a class="btn sm" href="recommendations.html">Get recommendations</a></div>
${runs.length?`<div class="stack" style="gap:12px">${runs.map(x=>`<div class="card acc-box">
  <div class="msg-top"><b>${esc(x.intent||'All categories')}</b><span class="muted small">${fmtDate(x.at)}</span></div>
  <div class="acc-rec-items">${x.items.map(i=>`<a class="acc-rec-row" href="${href.scheme(i.id)}"><span>${esc(i.name)}</span><span class="chip xs ${LC[i.label]||'na'}">${esc(shortLbl[i.label]||i.label)}</span></a>`).join('')}</div>
</div>`).join('')}</div>`:empty('No recommendation runs yet.','<a class="btn sm" href="recommendations.html">See my recommendations</a>')}`;
    },

    profile(){
      const p=u.profile,filled=filledCount(p),pct=pctOf(p);
      const ageTxt=ageFromDob(p.dateOfBirth);
      return`<div class="section-head acc-page-head"><div><h1>Profile</h1><p class="muted small" style="margin:2px 0 0">Used to auto-fill eligibility checks and personalize scheme recommendations.</p></div><a class="btn o sm" href="recommendations.html">Check recommendations →</a></div>
<div class="card acc-hero" style="margin-bottom:var(--s4)">
  ${avatarEl()}
  <div class="acc-hero-info">
    <div class="acc-hero-top"><h3>${esc(u.name)}</h3><span class="chip xs ok">${u.role==='admin'?'Admin':'Citizen'}</span>${providerBadge()}<span class="acc-pct-pill" id="prof-pct-pill">${pct}% ready</span></div>
    <p class="muted small" style="margin:4px 0 0">${esc(u.email)} · <span id="prof-pct-txt">${pct}% complete (${filled}/${PK.length} details)</span></p>
    <div class="bar acc-bar"><i id="prof-pct-bar" style="width:${pct}%"></i></div>
  </div>
</div>
<form id="pf" class="acc-form-wrap">
  <div id="msg" class="err" role="alert"></div>
  <section class="card adm-sec acc-sec">
    <div class="adm-sec-head"><b>1</b><h3>Personal details</h3><span class="acc-sec-tag">Core profile</span></div>
    <div class="field-row">
      ${field('Full name','name','text',u.name,'maxlength="100" required')}
      <div class="field"><label for="f-email-ro">Email address</label><input id="f-email-ro" type="email" value="${esc(u.email)}" disabled><div class="help">Managed by ${esc(providerLabel())}.</div></div>
    </div>
    <div class="field-row acc-row-3">
      <div class="field"><label for="f-dateOfBirth">Date of birth</label><input id="f-dateOfBirth" name="dateOfBirth" type="date" value="${esc(p.dateOfBirth||'')}"><div class="help" id="dob-age">${esc(ageTxt||'Used only for age-based schemes.')}</div></div>
      ${sel('Gender','gender',OPT.gender,p.gender)}
      <div class="field"><label for="f-lang">Preferred language</label><select id="f-lang" name="lang"><option value="en" ${(u.lang||I18n.get())==='en'?'selected':''}>English</option><option value="hi" ${(u.lang||I18n.get())==='hi'?'selected':''}>हिंदी (Hindi)</option></select><div class="help">Synced across devices.</div></div>
    </div>
  </section>
  <section class="card adm-sec acc-sec">
    <div class="adm-sec-head"><b>2</b><h3>Location, education &amp; income</h3><span class="acc-sec-tag">Eligibility matching</span></div>
    <div class="field-row">
      ${sel('State / UT of residence','state',OPT.state,p.state)}
      ${sel('Education level','educationLevel',OPT.educationLevel,p.educationLevel)}
    </div>
    <div class="field-row">
      ${sel('Occupation','occupation',OPT.occupation,p.occupation)}
      ${field('Annual family income (₹)','annualFamilyIncome','number',p.annualFamilyIncome,'min="0" placeholder="e.g. 250000"','Optional. Leave blank if you prefer not to share.')}
    </div>
  </section>
  <section class="card adm-sec acc-sec">
    <div class="adm-sec-head"><b>3</b><h3>Additional scheme details</h3><span class="acc-sec-tag">Optional</span></div>
    <div class="field-row">
      ${sel('Area type','areaType',OPT.areaType,p.areaType)}
      ${sel('BPL / Ration card','rationCard',OPT.rationCard,p.rationCard)}
    </div>
    <div class="field-row">
      ${sel('Social category','socialCategory',OPT.socialCategory,p.socialCategory)}
      ${sel('Disability / PwD status','disabilityStatus',OPT.disabilityStatus,p.disabilityStatus)}
    </div>
  </section>
  <div class="adm-note acc-privacy-note"><b>Privacy guarantee:</b> We never ask for Aadhaar numbers, PAN cards, bank account numbers, caste certificates or PDF documents. All fields above are optional and stored privately in your account.</div>
  <div class="acc-save-bar">
    <span class="muted small" id="prof-dirty">All changes saved.</span>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn o sm" id="prof-clear">Clear profile details</button>
      <button type="reset" class="btn o sm" id="prof-reset">Reset</button>
      <button class="btn sm" id="prof-save">Save profile</button>
    </div>
  </div>
</form>`;
    },

    settings(){
      const l=I18n.get();
      return`<h1>Settings</h1>
<div class="acc-form-wrap">
  <section class="card adm-sec">
    <div class="adm-sec-head"><b>1</b><h3>Language &amp; preferences</h3></div>
    <p class="muted small" style="margin:0 0 12px">Choose your preferred interface language for menus and labels.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn ${l==='en'?'':'o'} sm" data-lang="en">English</button>
      <button type="button" class="btn ${l==='hi'?'':'o'} sm" data-lang="hi">हिंदी (Hindi)</button>
    </div>
  </section>
  <section class="card adm-sec">
    <div class="adm-sec-head"><b>2</b><h3>Account &amp; sign-in security</h3></div>
    <div class="acc-sec-rows">
      <div class="acc-sec-row"><div><b>Sign-in method</b><span class="muted small">${esc(providerLabel())}</span></div>${providerBadge()}</div>
      <div class="acc-sec-row"><div><b>Email address</b><span class="muted small">${esc(u.email)}</span></div><span class="chip xs ok">Active</span></div>
      ${u.authProvider!=='google'?`<div class="acc-sec-row"><div><b>Password</b><span class="muted small">Reset your password via a one-time email link.</span></div><a class="btn o sm" href="/auth/reset">Reset password</a></div>`:''}
    </div>
  </section>
  <section class="card adm-sec">
    <div class="adm-sec-head"><b>3</b><h3>Data export &amp; privacy</h3></div>
    <p class="muted small" style="margin:0 0 12px">Download a JSON copy of your profile, saved schemes and history anytime.</p>
    <div class="adm-stats" style="margin-bottom:14px">
      <div class="adm-stat"><b>${u.saved.length}</b><span>Saved schemes</span></div>
      <div class="adm-stat"><b>${checks.length}</b><span>Eligibility checks</span></div>
      <div class="adm-stat"><b>${runs.length}</b><span>Recommendation runs</span></div>
    </div>
    <button type="button" class="btn o sm" id="export-data">Export my data (JSON)</button>
  </section>
  <form class="card adm-sec acc-danger" id="delf">
    <div class="adm-sec-head"><b>!</b><h3 style="color:var(--no)">Danger zone: Delete account</h3></div>
    <p class="muted small" style="margin:0 0 14px">Permanently removes your account, profile, saved schemes and history from our database. This cannot be undone.</p>
    <div id="msg" class="err" role="alert"></div>
    ${u.hasPassword!==false?field('Confirm with your password to delete','password','password','','required autocomplete="current-password"'):field('Type DELETE to confirm','confirm','text','','required autocomplete="off" placeholder="DELETE"')}
    <button class="btn o sm msg-del-btn">Delete my account</button>
  </form>
</div>`;
    }
  };

  const draw=()=>mount(
`<div class="acc-shell">
  <nav class="adm-nav acc-nav" aria-label="Account">
    <div class="adm-nav-head"><span class="adm-nav-ic" aria-hidden="true">${IC.account}</span><span class="adm-nav-title">My account</span></div>
    <div class="adm-nav-list">
      ${M.map(m=>`<a class="${m[0]===tab?'on':''}" href="account.html?tab=${m[0]}" title="${m[1]}"><span class="adm-nav-ic" aria-hidden="true">${IC[m[0]]}</span><span class="adm-nav-lbl">${m[1]}</span>${m[2]>0?`<span class="nav-cnt">${m[2]}</span>`:''}</a>`).join('')}
    </div>
  </nav>
  <section class="admin-main acc-main"><div class="acc-content">${(T[tab]||T.overview)()}</div></section>
</div>`);

  draw();
  window.onSaveChange=()=>{if(tab==='saved')draw()};

  const bindProfileLive=()=>{
    const pf=$('#pf');if(!pf)return;
    const dob=$('#f-dateOfBirth'),ageEl=$('#dob-age'),dirty=$('#prof-dirty'),bar=$('#prof-pct-bar'),txt=$('#prof-pct-txt'),pill=$('#prof-pct-pill');
    const updateMeta=()=>{
      if(ageEl&&dob){ageEl.textContent=ageFromDob(dob.value)||'Used only for age-based schemes.'}
      const fd=Object.fromEntries(new FormData(pf));
      const f=PK.filter(k=>fd[k]!==''&&fd[k]!==undefined).length;
      const pc=Math.round((f/PK.length)*100);
      if(bar)bar.style.width=pc+'%';
      if(txt)txt.textContent=`${pc}% complete (${f}/${PK.length} details)`;
      if(pill)pill.textContent=`${pc}% ready`;
    };
    pf.addEventListener('input',()=>{if(dirty)dirty.textContent='Unsaved changes.';updateMeta()});
    pf.addEventListener('change',()=>{if(dirty)dirty.textContent='Unsaved changes.';updateMeta()});
    pf.addEventListener('reset',()=>setTimeout(()=>{if(dirty)dirty.textContent='All changes saved.';updateMeta()},0));
  };
  bindProfileLive();

  document.addEventListener('click',async e=>{
    if(e.target.id==='prof-clear'){
      if(!confirm('Clear all saved eligibility profile details? Your name, email and saved schemes will stay intact.'))return;
      const btn=e.target;btn.disabled=true;btn.textContent='Clearing...';
      try{
        const r=await API.put('/api/profile',{name:u.name,lang:u.lang,profile:{}});
        S.user=r.user;Object.assign(u,r.user);toast('Profile details cleared');
        draw();bindProfileLive();
      }catch(err){toast(err.message);btn.disabled=false;btn.textContent='Clear profile details'}
      return;
    }
    if(e.target.id==='export-data'||e.target.closest('#export-data')){
      e.preventDefault();
      const exportObj={exportedAt:new Date().toISOString(),user:{name:u.name,email:u.email,role:u.role,lang:u.lang,authProvider:u.authProvider,profile:u.profile},savedSchemes:u.saved,eligibilityChecks:checks,recommendationRuns:runs};
      const blob=new Blob([JSON.stringify(exportObj,null,2)],{type:'application/json'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`sarkari-yojana-data-${u.email.split('@')[0]}.json`;a.click();toast('Profile data exported');
    }
  });
  document.addEventListener('submit',async e=>{
    if(e.target.id==='pf'){
      e.preventDefault();
      const D=Object.fromEntries(new FormData(e.target)),btn=$('#prof-save'),dirty=$('#prof-dirty'),msg=$('#msg');
      msg.textContent='';btn.disabled=true;btn.textContent='Saving...';
      try{
        const r=await API.put('/api/profile',{
          name:D.name,
          lang:D.lang,
          profile:{
            dateOfBirth:D.dateOfBirth,state:D.state,educationLevel:D.educationLevel,
            occupation:D.occupation,gender:D.gender,annualFamilyIncome:D.annualFamilyIncome,
            areaType:D.areaType,rationCard:D.rationCard,socialCategory:D.socialCategory,disabilityStatus:D.disabilityStatus
          }
        });
        S.user=r.user;Object.assign(u,r.user);
        if(r.user.lang)I18n.set(r.user.lang);
        if(dirty)dirty.textContent='All changes saved.';
        toast('Profile saved');
        Layout.init();
      }catch(err){msg.textContent=err.message}
      finally{btn.disabled=false;btn.textContent='Save profile'}
    }
    if(e.target.id==='delf'){
      e.preventDefault();
      if(!confirm('Delete your account and all data? This cannot be undone.'))return;
      const fd=new FormData(e.target),payload=u.hasPassword!==false?{password:fd.get('password')}:{confirm:fd.get('confirm')};
      try{await API.del('/api/account',payload);go('index.html')}catch(err){$('#msg').textContent=err.message}
    }
  });
});
