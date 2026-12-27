// scheme.js: scheme detail page (?id=).
onReady(()=>{
  const s=schemeById(Q.get('id'));
  if(!s||!s.pub){document.title='Scheme not found | '+SITE.name;mount(`<div class="card auth-card"><h2>Scheme not found</h2><p class="muted">This scheme does not exist or is not published.</p><a class="btn" href="schemes.html">Browse schemes</a></div>`);return}
  document.title=s.name+' | '+SITE.name;
  const rel=published().filter(x=>x.id!==s.id&&x.cat===s.cat).slice(0,3);
  const none='<p class="muted">Information not yet verified. Please check the official source.</p>';
  const list=(a,cls='')=>a.length?`<ul class="${cls}">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:none;
  const paras=x=>String(x||'').split(/\n\s*\n/).filter(Boolean).map(p=>`<p class="muted">${esc(p)}</p>`).join('')||none;
  const tabs=[['ov','Overview'],['el','Eligibility'],['dc','Documents'],['ap','How to apply'],['dt','Dates'],['fq','FAQ']];
  const warn=s.status!=='verified'||overdue(s);
  mount(pageHead({trail:[['Home','index.html'],['Schemes','schemes.html'],[s.cat,href.cat(s.cat)],[s.name,'#']],title:esc(s.name)})+`
<div class="card"><div class="sheader"><div>${catArt(s.cat,240)}</div><div>
  <div class="tags" style="margin-bottom:12px">${tag('Central Government')}${tag(s.cat)}${vchip(s)}</div>
  <p class="lead" style="margin:0">${esc(s.summary)}</p>
  <div class="facts">${s.ministry?`<div class="wide"><b>Ministry</b><span>${esc(s.ministry)}</span></div>`:''}${s.launched?`<div><b>Launched</b><span>${esc(s.launched)}</span></div>`:''}<div><b>Benefit</b><span>${esc(s.amount||'Not yet verified')}</span></div><div><b>Last date</b><span>${dtxt(s)}</span></div><div><b>Last verified</b><span>${s.verified?fmtDate(s.verified):'Not yet'}</span></div><div><b>Review due</b><span>${nextRev(s)?fmtDate(nextRev(s)):'n/a'}</span></div></div>
</div></div></div>
${warn?`<div class="notice" style="margin-top:var(--s4)"><b>${s.status!=='verified'?'This record is not yet verified.':'This record is past its review date.'}</b><p>Please confirm all details on the official source before applying.</p></div>`:''}
<div class="split" style="margin-top:var(--s5)"><div class="card" data-tabs>
<div class="tabs" role="tablist">${tabs.map((t,i)=>`<button type="button" data-tab="${t[0]}" class="${i?'':'on'}" role="tab">${t[1]}</button>`).join('')}</div>
<div class="tp" id="tp-ov"><h3>Description</h3>${paras(s.overview||s.summary)}${s.whoFor&&s.whoFor.length?`<h3>Who can apply</h3>${list(s.whoFor,'tick')}`:''}<h3>Benefits</h3>${list(s.benefits)}${s.keyPoints&&s.keyPoints.length?`<h3>Good to know</h3>${list(s.keyPoints)}`:''}</div>
<div class="tp" id="tp-el" hidden><h3>Eligibility criteria</h3>${s.rules.length?`<ul>${s.rules.map(r=>`<li>${esc(r.desc)}${r.mand?'':' <span class="muted">(optional)</span>'}</li>`).join('')}</ul><a class="btn sm" href="${href.elig(s.id)}">Check my eligibility</a>`:none}</div>
<div class="tp" id="tp-dc" hidden><h3>Required documents</h3>${s.docs.length?`<ul class="checklist">${s.docs.map(d=>`<li><label class="check" style="margin:0"><input type="checkbox"> ${esc(d)}</label></li>`).join('')}</ul><p class="small muted">This checklist is informational and does not replace the official requirements. Never upload identity documents to this site.</p>`:none}</div>
<div class="tp" id="tp-ap" hidden><h3>How to apply</h3>${s.steps.length?`<ol class="ol-steps">${s.steps.map(d=>`<li>${esc(d)}</li>`).join('')}</ol><p class="small muted">You remain responsible for checking current official requirements and submitting your own application. Applications are free on official portals.</p>`:none}</div>
<div class="tp" id="tp-dt" hidden><h3>Important dates</h3><div class="table-wrap"><table><tr><th>Item</th><th>Date</th></tr><tr><td>Last date to apply</td><td>${dtxt(s)}</td></tr><tr><td>Record last verified</td><td>${s.verified?fmtDate(s.verified):'Not yet verified'}</td></tr><tr><td>Next review due</td><td>${nextRev(s)?fmtDate(nextRev(s)):'n/a'}</td></tr></table></div><p class="small muted" style="margin-top:12px">Dates can change. Confirm on the official source.</p></div>
<div class="tp" id="tp-fq" hidden><h3>Frequently asked questions</h3>${(s.faq||[]).map(f=>`<details><summary>${esc(f[0])}</summary><p class="muted">${esc(f[1])}</p></details>`).join('')||none}</div>
</div>
<aside><div class="card"><a class="btn full" href="${href.elig(s.id)}">Check my eligibility</a><div style="height:10px"></div><button class="btn o full" data-save="${s.id}">${isSaved(s.id)?'Saved ✓':'Save scheme'}</button>
<hr><p class="label" style="margin-bottom:4px">Official source</p>${s.url?`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open official website ↗</a></p>`:'<p class="muted small">Official link not added yet</p>'}
${s.helpline?`<p class="label" style="margin:14px 0 4px">Helpline</p><p class="small" style="margin:0">${esc(s.helpline)}</p>`:''}${(s.refs||[]).length?`<p class="label" style="margin:14px 0 4px">More official links</p><ul class="small" style="padding-left:18px;margin:0 0 10px">${s.refs.map(r=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.label)} ↗</a></li>`).join('')}</ul>`:''}<p class="small" style="margin:14px 0 0"><button class="link" data-copy>Copy link</button> · <button class="link" data-print>Print</button> · <a href="contact.html?topic=error&scheme=${s.id}">Report an error</a></p></div>
${rel.length?`<h3 style="margin-top:var(--s5)">Related schemes</h3><div class="stack">${rel.map(r=>`<a class="card card-link" href="${href.scheme(r.id)}"><b>${esc(r.name)}</b><div style="margin-top:8px">${vchip(r)}</div></a>`).join('')}</div>`:''}</aside></div>`);
});
