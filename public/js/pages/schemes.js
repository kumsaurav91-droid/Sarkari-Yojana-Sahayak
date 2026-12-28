// schemes.js: scheme directory with filter sidebar, active filter chips and URL-synced state.
onReady(()=>{
  const all=published();
  const state={q:Q.get('q')||'',cat:Q.get('cat')||'',t:Q.get('t')||'',g:Q.get('g')||'',st:Q.get('st')||'',v:Q.get('v')==='1',o:Q.get('o')||'n'};
  const opts=(l,s)=>l.map(x=>`<option ${x===s?'selected':''}>${esc(x)}</option>`).join('');
  const catCount=c=>c?all.filter(s=>s.cat===c).length:all.length;
  const activeLabels=()=>{
    const chips=[];
    if(state.q)chips.push(['q',`"${state.q}"`]);
    if(state.cat)chips.push(['cat',state.cat]);
    if(state.g){const g=groupById(state.g);chips.push(['g',g?g.title:state.g])}
    if(state.t)chips.push(['t',state.t]);
    if(state.st)chips.push(['st',state.st]);
    if(state.v)chips.push(['v','Verified only']);
    return chips;
  };

  mount(pageHead({trail:[['Home','index.html'],['Schemes','schemes.html']],title:'Schemes directory',lead:`Browse and filter ${all.length} Central Government schemes by category, beneficiary group or state.`})+`
<div class="sf-layout">
  <button type="button" class="btn o sm sf-mob-toggle" id="sf-mob-toggle" aria-expanded="false">Filters</button>
  <aside class="card sf-panel" id="sf-panel" aria-label="Filter schemes">
    <div class="sf-head">
      <div><b>Filters</b><span class="sf-acnt" id="sf-acnt" hidden>0</span></div>
      <button type="button" class="link small" id="reset">Reset all</button>
    </div>
    <form id="ff" role="search">
      <div class="sf-group">
        <label class="sf-label" for="f-q">Search keyword</label>
        <input id="f-q" name="q" type="search" value="${esc(state.q)}" placeholder="Scholarship, kisan, loan...">
      </div>
      <div class="sf-group">
        <span class="sf-label">Category</span>
        <div class="sf-cats" id="sf-cats" role="radiogroup" aria-label="Filter by category">
          <button type="button" class="sf-cat${!state.cat?' on':''}" data-cat=""><span>All categories</span><b>${all.length}</b></button>
          ${CATS.map(c=>`<button type="button" class="sf-cat${state.cat===c?' on':''}" data-cat="${esc(c)}"><span>${esc(c)}</span><b>${catCount(c)}</b></button>`).join('')}
        </div>
      </div>
      <div class="sf-group">
        <label class="sf-label" for="f-g">I am looking for</label>
        <select id="f-g" name="g"><option value="">All needs</option>${GROUPS.map(g=>`<option value="${g.id}" ${g.id===state.g?'selected':''}>${esc(g.title)}</option>`).join('')}</select>
      </div>
      <div class="sf-group">
        <label class="sf-label" for="f-t">For whom</label>
        <select id="f-t" name="t"><option value="">Anyone</option>${opts(OPT.target,state.t)}</select>
      </div>
      <div class="sf-group">
        <label class="sf-label" for="f-st">Available in</label>
        <select id="f-st" name="st"><option value="">All India</option>${opts(OPT.state.filter(x=>x!=='Other'),state.st)}</select>
      </div>
      <div class="sf-group sf-check-wrap">
        <label class="check" style="margin:0"><input type="checkbox" id="f-v" name="v" ${state.v?'checked':''}> <span>Verified records only</span></label>
      </div>
    </form>
  </aside>

  <section class="sf-results">
    <div class="sf-bar">
      <div class="sf-bar-left">
        <b id="cnt" aria-live="polite"></b>
      </div>
      <div class="sf-sort">
        <label for="f-o">Sort by</label>
        <select id="f-o" name="o">
          <option value="n" ${state.o==='n'?'selected':''}>Name (A–Z)</option>
          <option value="c" ${state.o==='c'?'selected':''}>Closing soon</option>
          <option value="d" ${state.o==='d'?'selected':''}>Recently verified</option>
        </select>
      </div>
    </div>
    <div class="sf-active" id="sf-active" hidden></div>
    <div class="grid g2" id="res"></div>
  </section>
</div>`);

  function update(){
    const t=state.q.trim().toLowerCase();
    let L=all.filter(s=>
      (!state.cat||s.cat===state.cat)&&
      (!state.t||(s.target||[]).includes(state.t))&&
      (!state.g||(groupById(state.g)||{test:()=>true}).test(s))&&
      (!state.st||!s.st||s.st==='All India'||s.st===state.st)&&
      (!state.v||(s.status==='verified'&&!overdue(s)))&&
      (!t||(s.name+' '+s.kw+' '+s.summary+' '+s.cat).toLowerCase().includes(t))
    );
    L.sort((a,b)=>state.o==='d'?String(b.verified).localeCompare(String(a.verified)):state.o==='c'?(a.deadline||'9').localeCompare(b.deadline||'9'):a.name.localeCompare(b.name));

    $('#cnt').textContent=`${L.length} ${L.length===1?'scheme':'schemes'} found`;
    $('#res').innerHTML=L.map(card).join('')||`<div style="grid-column:1/-1">${empty('No schemes match these filters.','<button type="button" class="btn o sm" id="reset2">Clear all filters</button>')}</div>`;
    fitClamps($('#res'));

    const chips=activeLabels();
    const acnt=$('#sf-acnt');if(acnt){acnt.hidden=chips.length===0;acnt.textContent=chips.length}
    const mob=$('#sf-mob-toggle');if(mob){mob.textContent=chips.length?`Filters (${chips.length})`:'Filters'}
    const resetBtn=$('#reset');if(resetBtn)resetBtn.disabled=chips.length===0;
    const activeEl=$('#sf-active');
    if(activeEl){
      activeEl.hidden=chips.length===0;
      activeEl.innerHTML=chips.map(([k,lbl])=>`<button type="button" class="sf-chip" data-clear="${k}" aria-label="Remove filter ${esc(lbl)}"><span>${esc(lbl)}</span><b aria-hidden="true">×</b></button>`).join('')+(chips.length>1?'<button type="button" class="link small" id="reset3">Clear all</button>':'');
    }

    $$('#sf-cats .sf-cat').forEach(b=>b.classList.toggle('on',b.dataset.cat===state.cat));

    const p=new URLSearchParams();
    Object.entries({...state,v:state.v?'1':''}).forEach(([k,x])=>{if(x&&!(k==='o'&&x==='n'))p.set(k,x)});
    history.replaceState(null,'','schemes.html'+(p.toString()?'?'+p:''));
    I18n.apply();
  }

  const syncInputs=()=>{
    $('#f-q').value=state.q;$('#f-g').value=state.g;$('#f-t').value=state.t;
    $('#f-st').value=state.st;$('#f-v').checked=state.v;$('#f-o').value=state.o;
  };
  const reset=()=>{state.q='';state.cat='';state.t='';state.g='';state.st='';state.v=false;state.o='n';syncInputs();update()};

  $('#f-q').addEventListener('input',e=>{state.q=e.target.value;update()});
  $('#f-g').addEventListener('change',e=>{state.g=e.target.value;update()});
  $('#f-t').addEventListener('change',e=>{state.t=e.target.value;update()});
  $('#f-st').addEventListener('change',e=>{state.st=e.target.value;update()});
  $('#f-v').addEventListener('change',e=>{state.v=e.target.checked;update()});
  $('#f-o').addEventListener('change',e=>{state.o=e.target.value;update()});
  $('#ff').addEventListener('submit',e=>e.preventDefault());

  document.addEventListener('click',e=>{
    const cb=e.target.closest('#sf-cats .sf-cat');if(cb){state.cat=cb.dataset.cat;update();return}
    const cl=e.target.closest('[data-clear]');if(cl){const k=cl.dataset.clear;state[k]=k==='v'?false:'';syncInputs();update();return}
    if(e.target.id==='reset'||e.target.id==='reset2'||e.target.id==='reset3'){reset();return}
    if(e.target.id==='sf-mob-toggle'){const p=$('#sf-panel');const open=p.classList.toggle('open');e.target.setAttribute('aria-expanded',String(open))}
  });
  update();
});
