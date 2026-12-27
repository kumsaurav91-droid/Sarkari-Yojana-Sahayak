// eligibility.js: eligibility wizard and recommendations pages.
// One script serves several pages. <body data-page="..."> decides which function runs.

// ======================================================================
// eligibility page
// ======================================================================
const eligibility=()=>{
  const s=schemeById(Q.get('id'));
  const trail=[['Home','index.html'],['Eligibility','eligibility.html']];
  if(!Q.get('id')){
    mount(pageHead({trail,title:'Check eligibility',lead:'Choose a scheme. We ask only for the details that scheme needs, one question at a time.'})+`
<div class="card soft" style="margin-bottom:var(--s5)"><div class="item" style="padding:0"><div><b>Want to check all schemes at once?</b><p class="muted small" style="margin:4px 0 0">See a ranked list based on your profile.</p></div><a class="btn" href="recommendations.html">Recommendations</a></div></div>
<div class="field" style="max-width:420px"><label for="pick-q">Find a scheme</label><input id="pick-q" type="search" placeholder="Type a scheme name"></div><div class="stack" id="pick"></div>`);
    const draw=()=>{const t=$('#pick-q').value.toLowerCase();$('#pick').innerHTML=published().filter(x=>(x.name+' '+x.kw).toLowerCase().includes(t)).map(x=>`<div class="card item"><div><div class="tags">${vchip(x)}<span class="tag">${esc(x.cat)}</span></div><h3>${esc(x.name)}</h3></div><a class="btn sm" href="${href.elig(x.id)}">Check eligibility</a></div>`).join('')||empty('No scheme found.');I18n.apply()};
    $('#pick-q').addEventListener('input',draw);draw();return;
  }
  if(!s||!s.pub){mount(`<div class="card auth-card"><h2>Scheme not found</h2><a class="btn" href="eligibility.html">Choose a scheme</a></div>`);return}
  document.title='Eligibility: '+s.name+' | '+SITE.name;
  const u=me(),pr=u?u.profile:{},keys=needKeys(s),manual=s.rules.filter(r=>r.op==='NOTE');
  const Qs={state:'Which state do you live in?',educationLevel:'What is your education level?',occupation:'What is your occupation?',gender:'What is your gender?'};
  const stepHTML=k=>k==='age'?field('When were you born?','dateOfBirth','date',pr.dateOfBirth):k==='annualFamilyIncome'?field('What is your annual family income? (₹)','annualFamilyIncome','number',pr.annualFamilyIncome??'','min="0"','Optional. Skip if you are unsure.'):sel(Qs[k]||LBL[k],k,OPT[k],pr[k]);
  mount(pageHead({trail:[...trail,[s.name,'#']],title:'Check eligibility',lead:esc(s.name)})+`
<div class="split"><div><form class="card" id="ef" novalidate>
${keys.length?`<div id="wz-bar"></div>${keys.map((k,i)=>`<div class="wz-step" data-i="${i}">${stepHTML(k)}</div>`).join('')}
<p class="small muted">Every question is optional. A skipped answer is shown as unknown, never as a failure.</p>`:`<p class="muted">This scheme has no criteria we can check automatically. Open the official source to confirm eligibility.</p>`}
${u?'<label class="check" id="saveprof" hidden><input type="checkbox" name="saveprof"> Save these answers to my profile</label>':''}
<div class="wz-nav"><button type="button" class="btn o" id="bk">Back</button><button type="button" class="btn" id="nx">Next</button><button class="btn" id="go">Check eligibility</button><a class="btn o" href="${href.scheme(s.id)}">Cancel</a></div></form>
<div id="out" style="margin-top:var(--s5)" aria-live="polite"></div></div>
<aside class="stack"><div class="card"><h3>Why we ask</h3><p class="muted small">Each question comes from a criterion of this scheme. Answers are used only for this check${u?' and your history':''}. We never treat a skipped answer as a failure.</p></div>
${manual.length?`<div class="card"><h3>Also check on the official site</h3><ul class="small muted">${manual.map(r=>`<li>${esc(r.desc)}</li>`).join('')}</ul></div>`:''}</aside></div>`);
  let i=0;const steps=$$('.wz-step'),n=steps.length;
  const show=()=>{steps.forEach((x,j)=>x.hidden=j!==i);const last=i>=n-1;
    $('#wz-bar').innerHTML=n?`<span class="small muted">Question ${i+1} of ${n}</span><div class="bar wz-bar"><i style="width:${(i+1)/n*100}%"></i></div>`:'';
    $('#bk').hidden=i===0;$('#nx').hidden=last;$('#go').hidden=!last;const sp=$('#saveprof');if(sp)sp.hidden=!last;I18n.apply()};
  if(n){$('#bk').onclick=()=>{i--;show()};$('#nx').onclick=()=>{i++;show()};show();
    $('#ef').addEventListener('keydown',e=>{if(e.key==='Enter'&&i<n-1){e.preventDefault();i++;show()}})}
  else{['bk','nx'].forEach(x=>$('#'+x).hidden=true)}
  $('#ef').addEventListener('submit',async e=>{e.preventDefault();
    const D=Object.fromEntries(new FormData(e.target)),answers={};
    ['dateOfBirth','state','educationLevel','occupation','annualFamilyIncome','gender'].forEach(k=>{if(D[k])answers[k]=D[k]});
    $('#go').disabled=true;
    try{
      const r=await API.post('/api/eligibility/check/'+s.id,{answers,saveToProfile:!!D.saveprof});
      if(u&&D.saveprof)u.profile=Object.assign({},u.profile,answers);
      $('#out').innerHTML=resultHTML(s,r);I18n.apply();$('#out').scrollIntoView({behavior:'smooth',block:'start'});
    }catch(err){$('#out').innerHTML=`<div class="notice red"><b>Could not check</b><p>${esc(err.message)}</p></div>`}
    $('#go').disabled=false;
  });
  function resultHTML(s,r){
    const o=OV[r.overall],cnt=t=>r.items.filter(i=>i.status===t).length;
    return`<h2>Result</h2><div class="banner ${o[0]}"><span>${o[1]}</span><span class="small">Initial assessment only. Check the official source.</span></div>
<div class="stats" style="margin-bottom:var(--s4)"><div class="stat"><b>${cnt('MATCHED')}</b><span>Matched</span></div><div class="stat"><b>${cnt('UNKNOWN')}</b><span>Unknown</span></div><div class="stat"><b>${cnt('NOT_MET')}</b><span>Not met</span></div></div>
${r.items.length?`<div class="table-wrap"><table><tr><th>Criterion</th><th>Your value</th><th>Result</th></tr>${r.items.map(i=>`<tr><td>${esc(i.description)}</td><td>${i.criterionKey==='note'?'Check official source':i.userValue===null?'Not provided':esc(i.userValue)}</td><td>${chip(ST[i.status][0],ST[i.status][1])}</td></tr>`).join('')}</table></div>`:''}
${r.missing.length?`<p class="muted" style="margin-top:var(--s4)">To complete the check, add: ${r.missing.map(k=>LBL[k]||k).join(', ')}.</p>`:''}
<p style="margin-top:var(--s4)" class="tags"><button class="btn o sm" data-print>Print result</button><a class="btn sm" href="${href.scheme(s.id)}">Back to scheme</a>${r.source.url?`<a class="btn o sm" href="${esc(r.source.url)}" target="_blank" rel="noopener noreferrer">Official website ↗</a>`:''}</p>
<p class="small muted">Last verified: ${r.source.lastVerifiedDate?fmtDate(r.source.lastVerifiedDate):'not yet verified'}</p>
${r.alternatives.length?`<h2 style="margin-top:var(--s6)">Other schemes you may consider</h2><div class="stack">${r.alternatives.map(a=>`<div class="card item"><div><h3><a href="${href.scheme(a.id)}">${esc(a.name)}</a></h3>${chip('na','Lower-priority alternative')}</div><span class="small muted">Not a guarantee of acceptance.</span></div>`).join('')}</div>`:''}`;
  }
};

// ======================================================================
// recommendations page
// ======================================================================
const recommendations=()=>{
  const g=gate();
  const head=pageHead({trail:[['Home','index.html'],['Recommendations','recommendations.html']],title:'Recommended for you',lead:'Ranking uses relevance, eligibility and how complete the information is. It is not an eligibility percentage.'});
  if(g){mount(head+g);return}
  mount(head+`<form class="card" id="rf" style="max-width:560px;margin-bottom:var(--s5)"><div class="field"><label for="f-cat">What are you looking for?</label><select id="f-cat" name="cat"><option value="">All categories</option>${CATS.map(c=>`<option>${c}</option>`).join('')}</select></div><button class="btn">Show recommendations</button></form><div id="out"></div>`);
  const row=r=>`<div class="card item"><div><div class="tags">${chip(LC[r.label],r.label)}<span class="tag">${esc(r.category)}</span></div><h3><a href="${href.scheme(r.id)}">${esc(r.name)}</a></h3><p class="muted small" style="margin:6px 0 0">${r.reasons.length?r.reasons.map(i=>`${ST[i.status][1]}: ${esc(LBL[i.key]||i.key)}`).join(' · '):'Rules not yet verified'}</p></div><a class="btn o sm" href="${href.elig(r.id)}">Check</a></div>`;
  $('#rf').addEventListener('submit',async e=>{e.preventDefault();
    try{
      const r=await API.post('/api/recommendations',{category:new FormData(e.target).get('cat')});
      $('#out').innerHTML=(r.main.length?`<h2>Best matches</h2><div class="stack">${r.main.map(row).join('')}</div>`:empty('No strong matches yet. Add more profile details to improve results.','<a class="btn sm" href="account.html?tab=profile">Update profile</a>'))+(r.other.length?`<h2 style="margin-top:var(--s6)">Other options</h2><div class="stack">${r.other.map(row).join('')}</div>`:'');
      I18n.apply();
    }catch(err){$('#out').innerHTML=`<div class="notice red"><p>${esc(err.message)}</p></div>`}
  });
};

const PAGES={'eligibility':eligibility,'recommendations':recommendations};
onReady(()=>PAGES[document.body.dataset.page]());
