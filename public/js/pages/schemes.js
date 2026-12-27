// schemes.js: scheme finder. Filters live in the URL so a filtered list can be shared or bookmarked.
onReady(()=>{
  const F={q:Q.get('q')||'',cat:Q.get('cat')||'',t:Q.get('t')||'',g:Q.get('g')||'',st:Q.get('st')||'',v:Q.get('v')||'',o:Q.get('o')||'n'};
  const opts=(l,s)=>l.map(x=>`<option ${x===s?'selected':''}>${esc(x)}</option>`).join('');
  mount(pageHead({trail:[['Home','index.html'],['Schemes','schemes.html']],title:'Schemes',lead:'Search and filter Central Government schemes. Filters only use information stored for each scheme.'})+`
<div class="split rev"><aside class="card filters"><form id="ff" role="search">
${field('Search','q','search',F.q,'placeholder="Keyword, e.g. loan"')}
<div class="field"><label for="f-cat">Category</label><select id="f-cat" name="cat"><option value="">All categories</option>${opts(CATS,F.cat)}</select></div>
<div class="field"><label for="f-g">I am looking for</label><select id="f-g" name="g"><option value="">All needs</option>${GROUPS.map(g=>`<option value="${g.id}" ${g.id===F.g?'selected':''}>${g.title}</option>`).join('')}</select></div>
<div class="field"><label for="f-t">For whom</label><select id="f-t" name="t"><option value="">Anyone</option>${opts(OPT.target,F.t)}</select></div>
<div class="field"><label for="f-st">Available in</label><select id="f-st" name="st"><option value="">All India</option>${opts(OPT.state.filter(x=>x!=='Other'),F.st)}</select></div>
<div class="field"><label for="f-v">Status</label><select id="f-v" name="v"><option value="">All records</option><option value="1" ${F.v?'selected':''}>Verified only</option></select></div>
<div class="field"><label for="f-o">Sort by</label><select id="f-o" name="o"><option value="n">Name (A to Z)</option><option value="c" ${F.o==='c'?'selected':''}>Closing soon</option><option value="d" ${F.o==='d'?'selected':''}>Recently verified</option></select></div>
<button type="button" class="btn o sm full" id="reset">Clear filters</button></form></aside>
<section><p class="muted small" id="cnt" aria-live="polite"></p><div class="grid g2" id="res"></div></section></div>`);
  function update(){
    const v=n=>$('#f-'+n).value,t=v('q').trim().toLowerCase();
    const cur={q:v('q').trim(),cat:v('cat'),g:v('g'),t:v('t'),st:v('st'),v:v('v'),o:v('o')};
    let L=published().filter(s=>(!cur.cat||s.cat===cur.cat)&&(!cur.t||(s.target||[]).includes(cur.t))&&(!cur.g||(groupById(cur.g)||{test:()=>true}).test(s))&&(!cur.st||!s.st||s.st==='All India'||s.st===cur.st)&&(!cur.v||(s.status==='verified'&&!overdue(s)))&&(s.name+' '+s.kw+' '+s.summary).toLowerCase().includes(t));
    L.sort((a,b)=>cur.o==='d'?String(b.verified).localeCompare(String(a.verified)):cur.o==='c'?(a.deadline||'9').localeCompare(b.deadline||'9'):a.name.localeCompare(b.name));
    $('#cnt').textContent=L.length+(L.length===1?' scheme found':' schemes found');
    $('#res').innerHTML=L.map(card).join('')||`<div style="grid-column:1/-1">${empty('No schemes match these filters.','<button class="btn o sm" id="reset2">Clear filters</button>')}</div>`;
    const p=new URLSearchParams();Object.entries(cur).forEach(([k,x])=>{if(x&&!(k==='o'&&x==='n'))p.set(k,x)});
    history.replaceState(null,'','schemes.html'+(p.toString()?'?'+p:''));I18n.apply();
  }
  const reset=()=>{$$('#ff input,#ff select').forEach(e=>e.value=e.name==='o'?'n':'');update()};
  document.addEventListener('input',e=>{if(e.target.closest('#ff'))update()});
  document.addEventListener('click',e=>{if(e.target.id==='reset'||e.target.id==='reset2')reset()});
  $('#ff').addEventListener('submit',e=>e.preventDefault());
  update();
});
