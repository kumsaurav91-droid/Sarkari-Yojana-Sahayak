// admin.js: unified admin panel (?tab=dashboard|schemes|edit|review|users|messages|logs, ?id= for edit).
// All data goes through /api/admin/*, which the server protects with requireAdmin.
onReady(async()=>{
  const g=gate('admin');
  if(g){mount(pageHead({title:'Admin panel'})+g);return}
  const tab=Q.get('tab')||'dashboard';
  const M=[['dashboard','Dashboard'],['schemes','Schemes'],['edit','Add scheme'],['media','Slider & images'],['review','Review queue'],['users','Users'],['messages','Messages'],['logs','Verification logs']];
  const OPS=['EQ','IN','NOT_IN','LTE','GTE','BETWEEN','NOTE'];
  const ST_META={
    verified:['ok','Verified'],
    under_review:['info','Under review'],
    needs_verification:['na','Needs check'],
    outdated:['no','Outdated']
  };
  const ACT_META={
    verified:['ok','Verified'],
    edited:['info','Edited'],
    created:['info','Created'],
    marked_outdated:['no','Outdated']
  };
  const stBadge=s=>{if(!s)return'<span class="muted">—</span>';const m=ST_META[s]||['na',String(s).replace(/_/g,' ')];return`<span class="chip xs ${m[0]}">${esc(m[1])}</span>`};
  const actBadge=a=>{const m=ACT_META[a]||['na',String(a||'').replace(/_/g,' ')];return`<span class="chip xs ${m[0]}">${esc(m[1])}</span>`};
  const rv=r=>r.op==='BETWEEN'?r.min+'-'+r.max:r.list?r.list.join(','):r.op==='LTE'?r.max??'':r.op==='GTE'?r.min??'':r.val??'';
  const ruleRow=(r={k:'age',op:'BETWEEN',mand:true})=>`<tr class="rr"><td><select name="k" aria-label="Criterion">${RULE_KEYS.map(k=>`<option ${k===r.k?'selected':''}>${k}</option>`).join('')}</select></td><td><select name="op" aria-label="Operator">${OPS.map(k=>`<option ${k===r.op?'selected':''}>${k}</option>`).join('')}</select></td><td><input name="val" value="${esc(rv(r))}" placeholder="18-25 or A,B or 300000" aria-label="Value"></td><td style="text-align:center"><input type="checkbox" name="mand" ${r.mand?'checked':''} aria-label="Mandatory"></td><td><input name="desc" value="${esc(r.desc||'')}" placeholder="Criterion text" aria-label="Text shown to users"></td><td style="text-align:center"><button type="button" class="link danger" data-delrule>Remove</button></td></tr>`;

  // Shared clean single-line scheme table used by Dashboard, Schemes and Review queue
  const schemeTable=L=>L.length
    ? `<div class="table-wrap"><table class="adm-table"><thead><tr><th>Scheme</th><th>Category</th><th>Status</th><th>Verified</th><th>Review due</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>${L.map(s=>{
        const due=overdue(s);
        return`<tr>
          <td class="adm-primary" title="${esc(s.name)}"><b>${esc(s.name)}</b></td>
          <td class="adm-cat muted small" title="${esc(s.cat)}">${esc(s.cat)}</td>
          <td class="adm-nw">${stBadge(s.status)}</td>
          <td class="adm-nw muted small">${s.verified?fmtDate(s.verified):'—'}</td>
          <td class="adm-nw small${due?' adm-due':''}">${s.nextReview?fmtDate(s.nextReview)+(due?' (due)':''):'—'}</td>
          <td class="adm-nw">${s.pub?'<span class="chip xs ok">Published</span>':'<span class="chip xs na">Draft</span>'}</td>
          <td class="adm-nw"><a class="adm-act-link" href="admin.html?tab=edit&id=${esc(s.id)}">Edit</a> <span class="adm-dot">·</span> <button type="button" class="link" data-tfeat="${esc(s.id)}" data-to="${s.featured?0:1}" title="${s.featured?'Remove from Home Slider':'Show on Home Slider'}">${s.featured?'★ Slider':'☆ Slider'}</button> <span class="adm-dot">·</span> <button type="button" class="link" data-tpub="${esc(s.id)}" data-to="${s.pub?0:1}">${s.pub?'Unpublish':'Publish'}</button></td>
        </tr>`;
      }).join('')}</tbody></table></div>`
    : empty('No schemes match this view.');

  const statCard=(n,l,tone='',href='')=>{
    const cls=`adm-stat${tone?' '+tone:''}`;
    return href?`<a class="${cls}" href="${href}"><b>${n}</b><span>${l}</span></a>`:`<div class="${cls}"><b>${n}</b><span>${l}</span></div>`;
  };

  const IC={
    dashboard:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    schemes:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M5 3h14v18H5z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    edit:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3" y="3" width="18" height="18"/><path d="M12 8v8M8 12h8"/></svg>',
    media:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3" y="4" width="18" height="16"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5-4 4-3-3-6 6"/></svg>',
    review:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    users:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 5a3 3 0 0 1 0 6M18 14.5c2 .6 3.5 2.4 3.5 5.5"/></svg>',
    messages:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><rect x="3" y="5" width="18" height="14"/><path d="M3 7l9 6 9-6"/></svg>',
    logs:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"><path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    collapse:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M15 6l-6 6 6 6"/></svg>'
  };
  const collapsedKey='sys_adm_col';
  const isCollapsed=localStorage.getItem(collapsedKey)==='1';
  let navCounts={review:0,unread:0};
  const syncNavBadges=()=>{
    const rvLink=$('nav.adm-nav a[href="admin.html?tab=review"]');
    const msLink=$('nav.adm-nav a[href="admin.html?tab=messages"]');
    if(rvLink){const b=$('.nav-cnt',rvLink);if(navCounts.review>0){if(b)b.textContent=navCounts.review;else rvLink.insertAdjacentHTML('beforeend',`<span class="nav-cnt">${navCounts.review}</span>`)}else if(b)b.remove()}
    if(msLink){const b=$('.nav-cnt',msLink);if(navCounts.unread>0){if(b)b.textContent=navCounts.unread;else msLink.insertAdjacentHTML('beforeend',`<span class="nav-cnt hot">${navCounts.unread}</span>`)}else if(b)b.remove()}
  };

  const V={
    async dashboard(){
      const [s,q]=await Promise.all([API.get('/api/admin/summary'),API.get('/api/admin/review-queue')]);
      navCounts={review:q.schemes.length,unread:s.unreadMessages??0};
      return`<div class="section-head"><h1>Dashboard</h1><a class="btn sm" href="admin.html?tab=edit">Add scheme</a></div>
<div class="adm-stats">
  ${statCard(s.total,'Total schemes','','admin.html?tab=schemes')}
  ${statCard(s.verified,'Verified','ok','admin.html?tab=schemes')}
  ${statCard(s.underReview,'Under review','info','admin.html?tab=review')}
  ${statCard(s.needsVerification,'Needs check','','admin.html?tab=review')}
  ${statCard(s.overdue,'Overdue',s.overdue?'no':'','admin.html?tab=review')}
  ${statCard(s.users,'Total users','','admin.html?tab=users')}
  ${statCard(s.unreadMessages??s.messages,'Unread messages',s.unreadMessages?'brand':'','admin.html?tab=messages')}
</div>
<div class="section-head" style="margin-top:var(--s6)"><h2 style="margin:0;font-size:19px">Needs attention</h2><a class="small" href="admin.html?tab=review">View full review queue →</a></div>
${schemeTable(q.schemes.slice(0,10))}`;
    },

    async schemes(){
      const {schemes}=await API.get('/api/admin/schemes');
      const state={filter:'all',q:''};
      const draw=()=>{
        const q=state.q.trim().toLowerCase();
        const counts={all:schemes.length,verified:0,under_review:0,needs_verification:0,outdated:0,draft:0,slider:0};
        schemes.forEach(s=>{if(counts[s.status]!==undefined)counts[s.status]++;if(!s.pub)counts.draft++;if(s.featured)counts.slider++});
        const list=schemes.filter(s=>{
          if(state.filter==='draft'&&s.pub)return false;
          if(state.filter==='slider'&&!s.featured)return false;
          if(state.filter!=='all'&&state.filter!=='draft'&&state.filter!=='slider'&&s.status!==state.filter)return false;
          if(q&&!`${s.name} ${s.cat} ${s.kw||''}`.toLowerCase().includes(q))return false;
          return true;
        });
        const ft=(k,lbl)=>`<button type="button" class="admin-ftab${state.filter===k?' on':''}" data-sfilter="${k}">${lbl} <span>${counts[k]}</span></button>`;
        const tabs=$('#sch-tabs');
        if(tabs)tabs.innerHTML=ft('all','All')+ft('slider','Home slider')+ft('verified','Verified')+ft('under_review','Under review')+ft('needs_verification','Needs check')+ft('outdated','Outdated')+ft('draft','Drafts');
        const body=$('#sch-body');if(body)body.innerHTML=schemeTable(list);
      };
      setTimeout(()=>{
        const qIn=$('#sch-q');if(qIn)qIn.addEventListener('input',e=>{state.q=e.target.value;draw()});
        document.addEventListener('click',e=>{const b=e.target.closest('[data-sfilter]');if(b){state.filter=b.dataset.sfilter;draw()}});
        draw();
      },0);
      return`<div class="section-head"><h1>Schemes</h1><a class="btn sm" href="admin.html?tab=edit">Add scheme</a></div>
<div class="msg-toolbar">
  <div class="admin-filters" id="sch-tabs" role="tablist" aria-label="Filter schemes by status"></div>
  <div class="msg-controls"><input type="search" id="sch-q" placeholder="Search scheme or category..." aria-label="Search schemes"></div>
</div>
<div id="sch-body"></div>`;
    },

    async review(){
      const {schemes}=await API.get('/api/admin/review-queue');
      navCounts.review=schemes.length;
      const state={filter:'all',q:''};
      const draw=()=>{
        const q=state.q.trim().toLowerCase();
        const counts={all:schemes.length,overdue:0,under_review:0,needs_verification:0};
        schemes.forEach(s=>{if(overdue(s))counts.overdue++;if(counts[s.status]!==undefined)counts[s.status]++});
        const list=schemes.filter(s=>{
          if(state.filter==='overdue'&&!overdue(s))return false;
          if(state.filter!=='all'&&state.filter!=='overdue'&&s.status!==state.filter)return false;
          if(q&&!`${s.name} ${s.cat}`.toLowerCase().includes(q))return false;
          return true;
        });
        const ft=(k,lbl)=>`<button type="button" class="admin-ftab${state.filter===k?' on':''}" data-rfilter="${k}">${lbl} <span>${counts[k]}</span></button>`;
        const tabs=$('#rev-tabs');
        if(tabs)tabs.innerHTML=ft('all','All')+ft('overdue','Overdue')+ft('under_review','Under review')+ft('needs_verification','Needs check');
        const body=$('#rev-body');if(body)body.innerHTML=schemeTable(list);
      };
      setTimeout(()=>{
        const qIn=$('#rev-q');if(qIn)qIn.addEventListener('input',e=>{state.q=e.target.value;draw()});
        document.addEventListener('click',e=>{const b=e.target.closest('[data-rfilter]');if(b){state.filter=b.dataset.rfilter;draw()}});
        draw();
      },0);
      return`<div class="section-head"><h1>Review queue</h1></div>
<div class="adm-note">Records that are not yet verified or are past their review date. Re-check against the official portal before setting status to <b>Verified</b>.</div>
<div class="msg-toolbar">
  <div class="admin-filters" id="rev-tabs" role="tablist" aria-label="Filter review queue"></div>
  <div class="msg-controls"><input type="search" id="rev-q" placeholder="Search scheme or category..." aria-label="Search review queue"></div>
</div>
<div id="rev-body"></div>`;
    },

    async users(){
      const {users}=await API.get('/api/admin/users');
      const state={role:Q.get('role')||'all',q:''};
      const draw=()=>{
        const q=state.q.trim().toLowerCase();
        const countUser=users.filter(x=>x.role==='user').length;
        const countAdmin=users.filter(x=>x.role==='admin').length;
        const list=users.filter(x=>{
          if(state.role!=='all'&&x.role!==state.role)return false;
          if(q&&!`${x.name} ${x.email} ${x.role}`.toLowerCase().includes(q))return false;
          return true;
        });
        const ft=(k,lbl,n)=>`<button type="button" class="admin-ftab${state.role===k?' on':''}" data-ufilter="${k}">${lbl} <span>${n}</span></button>`;
        const tabs=$('#usr-tabs');if(tabs)tabs.innerHTML=ft('all','All',users.length)+ft('user','Users',countUser)+ft('admin','Admins',countAdmin);
        const body=$('#usr-body');if(!body)return;
        body.innerHTML=list.length
          ? `<div class="table-wrap"><table class="adm-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Status</th><th>Actions</th></tr></thead><tbody>${list.map(x=>`<tr>
              <td class="adm-nw"><b>${esc(x.name||'—')}</b></td>
              <td class="adm-nw muted small">${esc(x.email)}</td>
              <td class="adm-nw">${x.role==='admin'?'<span class="chip xs info">Admin</span>':'<span class="chip xs na">User</span>'}</td>
              <td class="adm-nw muted small">${fmtDate(x.created)}</td>
              <td class="adm-nw">${x.active?'<span class="chip xs ok">Active</span>':'<span class="chip xs na">Disabled</span>'}</td>
              <td class="adm-nw">${x.id===me().id?'<span class="muted small">You</span>':`<button type="button" class="link" data-tuser="${esc(x.id)}">${x.active?'Disable':'Enable'}</button> <span class="adm-dot">·</span> <button type="button" class="link danger" data-deluser="${esc(x.id)}" data-delname="${esc(x.email)}">Delete</button>`}</td>
            </tr>`).join('')}</tbody></table></div>`
          : empty('No accounts match this filter.');
      };
      setTimeout(()=>{
        const qIn=$('#usr-q');if(qIn)qIn.addEventListener('input',e=>{state.q=e.target.value;draw()});
        document.addEventListener('click',e=>{const b=e.target.closest('[data-ufilter]');if(b){state.role=b.dataset.ufilter;draw()}});
        draw();
      },0);
      return`<div class="section-head"><h1>Users</h1></div>
<div class="msg-toolbar">
  <div class="admin-filters" id="usr-tabs" role="tablist" aria-label="Filter users by role"></div>
  <div class="msg-controls"><input type="search" id="usr-q" placeholder="Search name or email..." aria-label="Search users"></div>
</div>
<div id="usr-body"></div>`;
    },

    async messages(){
      const {messages}=await API.get('/api/admin/messages');
      const all=messages.map(m=>({...m}));
      navCounts.unread=all.filter(m=>!m.read).length;
      const state={filter:'all',topic:'',q:''};
      const topicLbl={general:'General',error:'Error report',suggest:'Suggestion',privacy:'Privacy / data',grievance:'Grievance',partner:'Partnership'};
      const drawList=()=>{
        const unread=all.filter(m=>!m.read).length,read=all.length-unread;
        navCounts.unread=unread;syncNavBadges();
        const q=state.q.trim().toLowerCase();
        const filtered=all.filter(m=>{
          if(state.filter==='unread'&&m.read)return false;
          if(state.filter==='read'&&!m.read)return false;
          if(state.topic&&m.topic!==state.topic)return false;
          if(q&&!`${m.name} ${m.email} ${m.topic||''} ${m.scheme||''} ${m.text||''}`.toLowerCase().includes(q))return false;
          return true;
        });
        const ftab=(k,lbl,n)=>`<button type="button" class="admin-ftab${state.filter===k?' on':''}" data-mfilter="${k}">${lbl} <span>${n}</span></button>`;
        const tabs=$('#msg-tabs');if(tabs)tabs.innerHTML=ftab('all','All',all.length)+ftab('unread','Unread',unread)+ftab('read','Read',read);
        const listEl=$('#msg-list');if(!listEl)return;
        listEl.innerHTML=filtered.length
          ? filtered.map(m=>`<article class="msg-card${m.read?'':' unread'}" data-mid="${esc(m.id)}">
              <div class="msg-top">
                <div class="msg-sender">
                  ${m.read?'<span class="chip xs na">Read</span>':'<span class="chip xs ok">Unread</span>'}
                  <b>${esc(m.name)}</b>
                  <a class="msg-email" href="mailto:${esc(m.email)}">${esc(m.email)}</a>
                </div>
                <span class="muted small">${fmtDate(m.at)}</span>
              </div>
              <div class="msg-tags">
                ${m.topic?`<span class="msg-tag">${esc(topicLbl[m.topic]||m.topic)}</span>`:''}
                ${m.scheme?`<span class="msg-tag scheme">${esc(m.scheme)}</span>`:''}
              </div>
              <p class="msg-body">${esc(m.text)}</p>
              <div class="msg-actions">
                <button type="button" class="btn o sm" data-mread="${esc(m.id)}" data-to="${m.read?0:1}">${m.read?'Mark as unread':'Mark as read'}</button>
                <button type="button" class="btn o sm msg-del-btn" data-mdel="${esc(m.id)}" data-mname="${esc(m.name)}">Delete</button>
              </div>
            </article>`).join('')
          : empty(all.length?'No messages match your filter.':'No messages yet.');
        const bulk=$('#msg-mark-all');if(bulk)bulk.hidden=unread===0;
      };
      const topics=[...new Set(all.map(m=>m.topic).filter(Boolean))];
      setTimeout(()=>{
        const qIn=$('#msg-q'),tSel=$('#msg-topic');
        if(qIn)qIn.addEventListener('input',e=>{state.q=e.target.value;drawList()});
        if(tSel)tSel.addEventListener('change',e=>{state.topic=e.target.value;drawList()});
        document.addEventListener('click',async e=>{
          const f=e.target.closest('[data-mfilter]');if(f){state.filter=f.dataset.mfilter;drawList();return}
          const rd=e.target.closest('[data-mread]');if(rd){
            const id=rd.dataset.mread,to=rd.dataset.to==='1';
            rd.disabled=true;
            try{await API.post(`/api/admin/messages/${id}/read`,{read:to});const item=all.find(x=>x.id===id);if(item)item.read=to;drawList();toast(to?'Marked as read':'Marked as unread')}
            catch(err){toast(err.message);rd.disabled=false}
            return;
          }
          const dl=e.target.closest('[data-mdel]');if(dl){
            const id=dl.dataset.mdel,nm=dl.dataset.mname;
            if(!confirm(`Delete this message from "${nm}" permanently?`))return;
            dl.disabled=true;
            try{await API.del(`/api/admin/messages/${id}`);const i=all.findIndex(x=>x.id===id);if(i>-1)all.splice(i,1);drawList();toast('Message deleted')}
            catch(err){toast(err.message);dl.disabled=false}
            return;
          }
          if(e.target.id==='msg-mark-all'){
            const pending=all.filter(m=>!m.read);if(!pending.length)return;
            e.target.disabled=true;
            try{await Promise.all(pending.map(m=>API.post(`/api/admin/messages/${m.id}/read`,{read:true})));pending.forEach(m=>{m.read=true});drawList();toast('All messages marked as read')}
            catch(err){toast(err.message)}
            finally{e.target.disabled=false}
          }
        });
        drawList();
      },0);
      return`<div class="section-head"><h1>Messages</h1><button type="button" class="btn o sm" id="msg-mark-all" hidden>Mark all as read</button></div>
<div class="msg-toolbar">
  <div class="admin-filters" id="msg-tabs" role="tablist" aria-label="Filter messages"></div>
  <div class="msg-controls">
    <input type="search" id="msg-q" placeholder="Search name, email, scheme or text..." aria-label="Search messages">
    ${topics.length?`<select id="msg-topic" aria-label="Filter by topic"><option value="">All topics</option>${topics.map(t=>`<option value="${esc(t)}">${esc(topicLbl[t]||t)}</option>`).join('')}</select>`:''}
  </div>
</div>
<div class="msg-list" id="msg-list"></div>`;
    },

    async logs(){
      const {logs}=await API.get('/api/admin/logs');
      const state={action:'all',q:''};
      const drawLogs=()=>{
        const q=state.q.trim().toLowerCase();
        const counts={all:logs.length,verified:0,edited:0,created:0,marked_outdated:0};
        logs.forEach(l=>{if(counts[l.action]!==undefined)counts[l.action]++});
        const filtered=logs.filter(l=>{
          if(state.action!=='all'&&l.action!==state.action)return false;
          if(q&&!`${l.name} ${l.admin} ${l.action} ${l.old} ${l.nw} ${l.note||''}`.toLowerCase().includes(q))return false;
          return true;
        });
        const ft=(k,lbl)=>`<button type="button" class="admin-ftab${state.action===k?' on':''}" data-lfilter="${k}">${lbl} <span>${counts[k]}</span></button>`;
        const tabs=$('#log-tabs');
        if(tabs)tabs.innerHTML=ft('all','All')+ft('verified','Verified')+ft('edited','Edited')+ft('created','Created')+ft('marked_outdated','Outdated');
        const bodyEl=$('#log-body');if(!bodyEl)return;
        bodyEl.innerHTML=filtered.length
          ? `<div class="table-wrap"><table class="adm-table log-table"><thead><tr><th>Date</th><th>Admin</th><th>Scheme</th><th>Action</th><th>Status change</th><th>Note</th></tr></thead><tbody>${filtered.map(l=>{
              const same=l.old&&l.old===l.nw;
              const statusHtml=same
                ? `<span class="log-status">${stBadge(l.nw)}<span class="log-same">No change</span></span>`
                : `<span class="log-status">${l.old?stBadge(l.old)+'<span class="log-arrow" aria-hidden="true">→</span>':''}${stBadge(l.nw)}</span>`;
              return`<tr>
                <td class="adm-nw muted small">${fmtDate(l.at)}</td>
                <td class="adm-nw">${esc(l.admin)}</td>
                <td class="adm-primary" title="${esc(l.name)}"><b>${esc(l.name)}</b></td>
                <td class="adm-nw">${actBadge(l.action)}</td>
                <td class="adm-nw">${statusHtml}</td>
                <td class="log-note" title="${esc(l.note||'')}">${l.note?esc(l.note):'<span class="muted">—</span>'}</td>
              </tr>`;
            }).join('')}</tbody></table></div>`
          : empty(logs.length?'No log entries match your filter.':'No actions logged yet.');
      };
      setTimeout(()=>{
        const qIn=$('#log-q');if(qIn)qIn.addEventListener('input',e=>{state.q=e.target.value;drawLogs()});
        document.addEventListener('click',e=>{const b=e.target.closest('[data-lfilter]');if(b){state.action=b.dataset.lfilter;drawLogs()}});
        drawLogs();
      },0);
      return`<div class="section-head"><h1>Verification logs</h1></div>
<div class="msg-toolbar">
  <div class="admin-filters" id="log-tabs" role="tablist" aria-label="Filter logs by action"></div>
  <div class="msg-controls"><input type="search" id="log-q" placeholder="Search scheme, admin or note..." aria-label="Search verification logs"></div>
</div>
<div id="log-body"></div>`;
    },

    async media(){
      const {siteImages,schemes}=await API.get('/api/admin/media');
      const curCat={...(siteImages&&siteImages.categories||{})};
      const allSch=schemes.map(s=>({...s}));
      const pickDefaults=list=>{
        const frags=['Ayushman Bharat','Kisan Samman','Kaushal Vikas','Central Sector Scheme','Jan Dhan','Awas Yojana'];
        const out=[];
        frags.forEach(f=>{const m=list.find(s=>s.name.includes(f)&&!out.includes(s));if(m)out.push(m)});
        list.forEach(s=>{if(out.length<6&&!out.includes(s))out.push(s)});
        return out;
      };
      const fallbackOf=cat=>CAT_IMG[cat]||CAT_IMG[CATS[0]];
      const catImg=cat=>curCat[cat]||fallbackOf(cat);
      const slideImg=s=>s.bannerUrl||catImg(s.cat);

      const renderCatRows=()=>CATS.map((cat,i)=>{
        const val=curCat[cat]||'';
        const fb=fallbackOf(cat);
        return`<div class="adm-media-card" data-mcat="${esc(cat)}">
          <div class="adm-media-prev">
            <img src="${esc(catImg(cat))}" data-fallback="${esc(fb)}" alt="${esc(cat)}">
          </div>
          <div class="adm-media-meta">
            <b>${esc(cat)}</b>
            <div class="adm-media-input-row">
              <input type="text" name="cat-${i}" data-minput data-mcat="${esc(cat)}" value="${esc(val)}" placeholder="https://... (leave blank for default)" aria-label="${esc(cat)} image URL">
              <button type="button" class="btn sm" data-msave="${esc(cat)}">Save</button>
              <button type="button" class="btn o sm" data-mreset="${esc(cat)}" title="Use built-in default photo">Reset</button>
            </div>
            <span class="muted xs">${val?'Custom live URL saved':'Using built-in default: '+esc(fb)}</span>
          </div>
        </div>`;
      }).join('');

      const drawSlides=()=>{
        const box=$('#adm-slides-list');if(!box)return;
        const pub=allSch.filter(s=>s.pub);
        const featured=pub.filter(s=>s.featured);
        const showing=featured.length?featured:pickDefaults(pub);
        const note=$('#adm-slides-note');
        if(note){
          note.innerHTML=featured.length
            ? `Showing <b>${featured.length}</b> selected slider ${featured.length===1?'scheme':'schemes'}. Changes go live immediately.`
            : `No scheme is starred yet — currently showing the <b>6 default flagship schemes</b> automatically. Use the dropdown below to customize which schemes appear.`;
        }
        box.innerHTML=showing.length?showing.map(s=>`<article class="adm-slide-card" data-sid="${esc(s.id)}">
          <div class="adm-slide-prev">
            <img src="${esc(slideImg(s))}" data-fallback="${esc(fallbackOf(s.cat))}" alt="${esc(s.name)}">
            <div class="adm-slide-overlay">
              <span class="adm-slide-kicker">${esc(s.cat)}</span>
              <b>${esc(s.name)}</b>
              <p>${esc(s.summary||'')}</p>
            </div>
          </div>
          <div class="adm-slide-form">
            <div class="adm-slide-top">
              <span class="chip xs ${s.featured?'ok':'na'}">${s.featured?'On Home Slider':'Default fallback'}</span>
              <a class="adm-act-link small" href="admin.html?tab=edit&id=${esc(s.id)}">Edit full scheme &amp; link →</a>
            </div>
            <div class="field"><label>Custom photo just for this slide (optional)</label><input type="text" data-sban value="${esc(s.bannerUrl||'')}" placeholder="https://... (blank uses the category image below)"></div>
            <div class="field"><label>Text shown under title on slider</label><textarea rows="2" data-ssum maxlength="1500">${esc(s.summary||'')}</textarea></div>
            <div class="adm-slide-actions">
              <button type="button" class="btn sm" data-ssave="${esc(s.id)}">Save slide</button>
              <button type="button" class="btn o sm" data-sreset="${esc(s.id)}">Use category image</button>
              ${s.featured?`<button type="button" class="btn o sm msg-del-btn" data-sfeat="${esc(s.id)}" data-to="0">Remove from slider</button>`:`<button type="button" class="btn o sm" data-sfeat="${esc(s.id)}" data-to="1">Pin to slider</button>`}
            </div>
          </div>
        </article>`).join(''):empty('No published schemes found.');

        const picker=$('#adm-slide-picker');
        if(picker){
          const rest=pub.filter(s=>!s.featured);
          picker.innerHTML=rest.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.cat)})</option>`).join('');
        }
      };

      setTimeout(()=>{
        drawSlides();
        const form=$('#adm-media-form');
        const syncPrev=inp=>{
          const cat=inp.dataset.mcat,card=inp.closest('.adm-media-card');if(!card)return;
          const img=$('img',card),fb=fallbackOf(cat),val=inp.value.trim();
          const span=$('.adm-media-meta > span',card);
          curCat[cat]=val;
          if(img) img.setAttribute('src',val||fb);
          if(span) span.textContent=val?'Unsaved custom URL — click Save':'Using built-in default: '+fb;
        };
        const saveCategories=async(btn,idleText)=>{
          const err=$('#adm-media-err');if(err)err.textContent='';
          if(btn){btn.disabled=true;btn.textContent='Saving...'}
          const categories={};
          $$('[data-minput]',form).forEach(i=>{if(i.value.trim())categories[i.dataset.mcat]=i.value.trim()});
          try{
            const r=await API.put('/api/admin/media',{categories});
            S.siteImages=r.siteImages||{categories:{},banners:{}};
            Object.keys(curCat).forEach(k=>delete curCat[k]);
            Object.assign(curCat,S.siteImages.categories||{});
            $$('[data-minput]',form).forEach(i=>{
              const c=i.dataset.mcat,v=curCat[c]||'',card=i.closest('.adm-media-card');
              const sp=card&&$('.adm-media-meta > span',card);
              if(sp) sp.textContent=v?'Custom live URL saved':'Using built-in default: '+fallbackOf(c);
            });
            drawSlides();
            toast('Category images saved and live');
          }catch(ex){if(err)err.textContent=ex.message;toast(ex.message)}
          finally{if(btn){btn.disabled=false;btn.textContent=idleText}}
        };
        if(form){
          form.addEventListener('input',e=>{
            const inp=e.target.closest('[data-minput]');
            if(inp){syncPrev(inp);drawSlides()}
          });
          form.addEventListener('submit',async e=>{
            e.preventDefault();
            await saveCategories($('#adm-media-save'),'Save all category images');
          });
        }
        const mediaRoot=$('#adm-media-root');
        if(mediaRoot){
          mediaRoot.addEventListener('input',e=>{
            const sc=e.target.closest('.adm-slide-card');if(!sc)return;
            const s=allSch.find(x=>String(x.id)===sc.dataset.sid);if(!s)return;
            if(e.target.matches('[data-sban]')){
              const val=e.target.value.trim(),img=$('.adm-slide-prev img',sc);
              if(img) img.setAttribute('src',val||catImg(s.cat));
            }
            if(e.target.matches('[data-ssum]')){
              const p=$('.adm-slide-overlay p',sc);if(p) p.textContent=e.target.value;
            }
          });
          mediaRoot.addEventListener('click',async e=>{
            const msv=e.target.closest('[data-msave]');
            if(msv){
              await saveCategories(msv,'Save');
              return;
            }
            const rst=e.target.closest('[data-mreset]');
            if(rst){
              const card=rst.closest('.adm-media-card'),inp=$('[data-minput]',card);
              if(inp){inp.value='';syncPrev(inp);await saveCategories(rst,'Reset')}
              return;
            }
            if(e.target.id==='adm-slide-add'){
              const sel=$('#adm-slide-picker'),id=sel&&sel.value;if(!id)return;
              e.target.disabled=true;
              try{
                const r=await API.put(`/api/admin/media/scheme/${id}`,{featured:true});
                const idx=allSch.findIndex(x=>String(x.id)===id);if(idx>-1)allSch[idx]=r.scheme;
                drawSlides();toast('Added to Home Slider');
              }catch(ex){toast(ex.message)}
              finally{e.target.disabled=false}
              return;
            }
            const srst=e.target.closest('[data-sreset]');
            if(srst){
              const sc=srst.closest('.adm-slide-card'),inp=$('[data-sban]',sc);
              const s=allSch.find(x=>String(x.id)===srst.dataset.sreset);
              if(inp&&s){inp.value='';const img=$('.adm-slide-prev img',sc);if(img)img.setAttribute('src',catImg(s.cat));toast('Cleared custom URL (click Save slide)')}
              return;
            }
            const sv=e.target.closest('[data-ssave]');
            if(sv){
              const id=sv.dataset.ssave,sc=sv.closest('.adm-slide-card');
              const bannerUrl=$('[data-sban]',sc).value.trim(),summary=$('[data-ssum]',sc).value.trim();
              sv.disabled=true;sv.textContent='Saving...';
              try{
                const r=await API.put(`/api/admin/media/scheme/${id}`,{bannerUrl,summary});
                const idx=allSch.findIndex(x=>String(x.id)===id);if(idx>-1)allSch[idx]=r.scheme;
                drawSlides();toast('Slide updated live');
              }catch(ex){toast(ex.message)}
              finally{sv.disabled=false;sv.textContent='Save slide'}
              return;
            }
            const sf=e.target.closest('[data-sfeat]');
            if(sf){
              const id=sf.dataset.sfeat,to=sf.dataset.to==='1';
              sf.disabled=true;
              try{
                const r=await API.put(`/api/admin/media/scheme/${id}`,{featured:to});
                const idx=allSch.findIndex(x=>String(x.id)===id);if(idx>-1)allSch[idx]=r.scheme;
                drawSlides();toast(to?'Pinned to Home Slider':'Removed from Home Slider');
              }catch(ex){toast(ex.message);sf.disabled=false}
            }
          });
        }
      },0);

      return`<div id="adm-media-root">
<div class="section-head"><h1>Slider &amp; images</h1><a class="btn o sm" href="index.html" target="_blank" rel="noopener">Preview home page ↗</a></div>
<div class="adm-note">Update home slider banners, text and category photos directly from here — <b>no code change or redeploy needed</b>. Paste any <code>https://...</code> URL (from Cloudinary, ImageKit or Firebase Storage) and click <b>Save</b>. Blank fields fall back to the built-in <code>public/img/categories/</code> photos.</div>

<section class="card adm-sec" style="margin-bottom:var(--s5)">
  <div class="adm-sec-head"><b>1</b><h3>Home hero slider</h3></div>
  <p class="muted small" id="adm-slides-note" style="margin:0 0 14px"></p>
  <div class="adm-slide-add-bar">
    <select id="adm-slide-picker" aria-label="Choose scheme to add to Home Slider"></select>
    <button type="button" class="btn sm" id="adm-slide-add">+ Add scheme to slider</button>
  </div>
  <div class="adm-slides-list" id="adm-slides-list"></div>
</section>

<form id="adm-media-form" class="adm-form-col">
  <div class="err" id="adm-media-err" role="alert"></div>
  <section class="card adm-sec">
    <div class="adm-sec-head"><b>2</b><h3>Category images (5 categories)</h3></div>
    <p class="muted small" style="margin:0 0 14px">One image per category — automatically updates <b>Home category cards</b>, <b>Scheme detail headers</b>, AND the <b>Home hero slider</b> (unless a slide has its own custom photo in Section 1).</p>
    <div class="adm-media-grid">${renderCatRows()}</div>
  </section>
  <div class="acc-save-bar">
    <span class="muted small">Blank fields automatically fall back to the built-in <code>public/img/categories/</code> photos.</span>
    <button class="btn sm" id="adm-media-save">Save all category images</button>
  </div>
</form>
</div>`;
    },

    async edit(){
      const id=Q.get('id');
      const s=id?(await API.get('/api/admin/schemes/'+encodeURIComponent(id))).scheme:{id:'',name:'',cat:CATS[0],summary:'',amount:'',deadline:'',target:[],benefits:[],docs:[],steps:[],faq:[],url:'',bannerUrl:'',helpline:'',ministry:'',launched:'',overview:'',whoFor:[],keyPoints:[],refs:[],status:'needs_verification',verified:'',interval:180,pub:false,complete:false,kw:'',rules:[]};
      return`<div class="section-head"><h1>${s.id?'Edit':'Add'} scheme</h1><a class="btn o sm" href="admin.html?tab=schemes">← Back to schemes</a></div>
<form id="af" data-id="${esc(s.id)}" class="split admin-grid">
  <div class="adm-form-col">
    <div class="err" id="err" role="alert"></div>
    <section class="card adm-sec">
      <div class="adm-sec-head"><b>1</b><h3>Basic details</h3></div>
      ${field('Scheme name (exact official name)','name','text',s.name,'required maxlength="200"')}
      <div class="field-row"><div class="field"><label for="f-cat">Category</label><select id="f-cat" name="cat">${CATS.map(c=>`<option ${c===s.cat?'selected':''}>${c}</option>`).join('')}</select></div>${field('Official source URL','url','url',s.url,'placeholder="https://..."')}</div>
      ${field('Custom hero slider image URL (optional)','bannerUrl','text',s.bannerUrl||'','placeholder="https://... (leave blank to use category banner)"','Managed together in Admin > Slider & images')}
      ${area('Short description','summary',s.summary,3)}
      <div class="field-row">${field('Benefit amount (as on official site)','amount','text',s.amount||'')}${field('Last date to apply (blank = open)','deadline','date',s.deadline||'')}</div>
      <div class="field-row">${field('Target groups (comma separated)','target','text',(s.target||[]).join(', '),'','Student, Job seeker, Entrepreneur, Women, Farmer, Everyone')}${field('Search keywords','kw','text',s.kw)}</div>
    </section>
    <section class="card adm-sec">
      <div class="adm-sec-head"><b>2</b><h3>Overview &amp; references</h3></div>
      ${area('Full overview (blank line between paragraphs)','overview',s.overview||'',4)}
      <div class="field-row">${field('Ministry / department','ministry','text',s.ministry||'')}${field('Launched','launched','text',s.launched||'')}</div>
      <div class="field-row">${area('Who can apply (one per line)','whoFor',(s.whoFor||[]).join('\n'),3)}${area('Good to know (one per line)','keyPoints',(s.keyPoints||[]).join('\n'),3)}</div>
      <div class="field-row">${field('Helpline numbers','helpline','text',s.helpline||'','maxlength="200"')}${area('More official links (Label | URL, one per line)','refs',(s.refs||[]).map(r=>r.label+' | '+r.url).join('\n'),2)}</div>
    </section>
    <section class="card adm-sec">
      <div class="adm-sec-head"><b>3</b><h3>Benefits, documents &amp; FAQ</h3></div>
      <div class="field-row">${area('Benefits (one per line)','benefits',s.benefits.join('\n'),3)}${area('Required documents (one per line)','docs',s.docs.join('\n'),3)}</div>
      ${area('Application steps (one per line)','steps',s.steps.join('\n'),3)}
      ${area('FAQ (Question | Answer, one per line)','faq',(s.faq||[]).map(f=>f.join(' | ')).join('\n'),3)}
    </section>
    <section class="card adm-sec">
      <div class="adm-sec-head"><b>4</b><h3>Eligibility rules</h3></div>
      <div class="table-wrap"><table class="rules" id="rules"><thead><tr><th>Criterion</th><th>Operator</th><th>Value</th><th style="text-align:center">Must</th><th>Text shown to users</th><th style="text-align:center">Action</th></tr></thead><tbody>${s.rules.map(ruleRow).join('')}</tbody></table></div>
      <div class="adm-rules-bar">
        <button type="button" class="btn o sm" data-addrule>+ Add rule</button>
        <label class="check" style="margin:0"><input type="checkbox" name="complete" ${s.complete?'checked':''}> Rules fully cover verified criteria</label>
      </div>
    </section>
  </div>
  <aside class="card sticky adm-verify-card">
    <div class="adm-verify-head"><h3>Verification</h3>${stBadge(s.status)}</div>
    <div class="field"><label for="f-status">Status</label><select id="f-status" name="status">${['needs_verification','under_review','verified','outdated'].map(x=>`<option value="${x}" ${x===s.status?'selected':''}>${ST_META[x][1]}</option>`).join('')}</select></div>
    ${field('Last verified date','verified','date',s.verified||'')}
    ${field('Review interval (days)','interval','number',s.interval,'min="1"')}
    ${field('Note for the log','note','text','','placeholder="What was checked or changed" maxlength="400"')}
    <label class="check"><input type="checkbox" name="pub" ${s.pub?'checked':''}> Published (visible to users)</label>
    <label class="check"><input type="checkbox" name="featured" ${s.featured?'checked':''}> Show on Home Slider</label>
    <button class="btn full">Save and log</button>
    <p class="muted small" style="margin:12px 0 0">Every save is recorded in Verification logs with admin, date and status change.</p>
  </aside>
</form>`;
    }
  };

  let body;
  try{body=await (V[tab]||V.dashboard)()}catch(err){body=`<div class="notice red"><b>Could not load</b><p>${esc(err.message)}</p></div>`}
  mount(`<div class="adm-shell${isCollapsed?' is-collapsed':''}" id="adm-shell">
  <nav class="adm-nav" aria-label="Admin">
    <div class="adm-nav-head">
      <span class="adm-nav-title">Admin panel</span>
      <button type="button" class="adm-col-btn" id="adm-col-btn" aria-label="${isCollapsed?'Expand sidebar':'Minimize sidebar'}" aria-expanded="${!isCollapsed}" title="${isCollapsed?'Expand sidebar':'Minimize sidebar'}">${IC.collapse}</button>
    </div>
    <div class="adm-nav-list">
      ${M.map(m=>`<a class="${m[0]===tab?'on':''}" href="admin.html?tab=${m[0]}" title="${m[1]}"><span class="adm-nav-ic" aria-hidden="true">${IC[m[0]]}</span><span class="adm-nav-lbl">${m[1]}</span></a>`).join('')}
    </div>
  </nav>
  <section class="admin-main"><div class="adm-content">${body}</div></section>
</div>`);
  const colBtn=$('#adm-col-btn'),shellEl=$('#adm-shell');
  if(colBtn&&shellEl){
    colBtn.addEventListener('click',()=>{
      const next=!shellEl.classList.contains('is-collapsed');
      shellEl.classList.toggle('is-collapsed',next);
      colBtn.setAttribute('aria-expanded',String(!next));
      colBtn.setAttribute('aria-label',next?'Expand sidebar':'Minimize sidebar');
      colBtn.setAttribute('title',next?'Expand sidebar':'Minimize sidebar');
      try{localStorage.setItem(collapsedKey,next?'1':'0')}catch(e){}
    });
  }
  syncNavBadges();
  if(tab!=='dashboard'){
    API.get('/api/admin/summary').then(s=>{navCounts={review:navCounts.review||(s.underReview||0)+(s.needsVerification||0)+(s.overdue||0),unread:s.unreadMessages??0};syncNavBadges()}).catch(()=>{});
  }

  document.addEventListener('click',async e=>{const t=e.target.closest('[data-addrule],[data-delrule],[data-tuser],[data-deluser],[data-tpub],[data-tfeat]');if(!t)return;const d=t.dataset;
    try{
      if('addrule'in d)$('#rules tbody').insertAdjacentHTML('beforeend',ruleRow());
      if('delrule'in d)t.closest('tr').remove();
      if('tuser'in d){await API.post(`/api/admin/users/${d.tuser}/toggle`);location.reload()}
      if('deluser'in d){
        if(!confirm(`Delete "${d.delname}" and all their saved schemes & history from MongoDB?\n\nTip: Use "Disable" instead if you want to block them from logging in again. For full removal, also delete the account in Firebase Console.`))return;
        await API.del(`/api/admin/users/${d.deluser}`);
        toast('User deleted');
        location.reload();
      }
      if('tpub'in d){await API.post(`/api/admin/schemes/${d.tpub}/publish`,{publish:d.to==='1'});location.reload()}
      if('tfeat'in d){await API.post(`/api/admin/schemes/${d.tfeat}/featured`,{featured:d.to==='1'});toast(d.to==='1'?'Added to Home Slider':'Removed from Home Slider');location.reload()}
    }catch(err){toast(err.message)}});

  document.addEventListener('submit',async e=>{if(e.target.id!=='af')return;e.preventDefault();
    const f=e.target,D=Object.fromEntries(new FormData(f)),id=f.dataset.id,ln=x=>(x||'').split('\n').map(y=>y.trim()).filter(Boolean);
    const rules=$$('tr.rr').map(tr=>{const q=n=>tr.querySelector(`[name=${n}]`),op=q('op').value,v=q('val').value.trim(),r={k:q('k').value,op,mand:q('mand').checked,desc:q('desc').value};
      if(op==='BETWEEN'){const [a,b]=v.split('-');r.min=a;r.max=b}else if(op==='IN'||op==='NOT_IN')r.list=v.split(',').map(x=>x.trim()).filter(Boolean);else if(op==='LTE')r.max=v;else if(op==='GTE')r.min=v;else if(op==='EQ')r.val=v;return r});
    const body={name:D.name,cat:D.cat,summary:D.summary,amount:D.amount,deadline:D.deadline,target:(D.target||'').split(',').map(x=>x.trim()).filter(Boolean),kw:D.kw,benefits:ln(D.benefits),docs:ln(D.docs),steps:ln(D.steps),faq:ln(D.faq).map(l=>l.split('|').map(x=>x.trim())).filter(x=>x[0]&&x[1]),url:D.url,bannerUrl:D.bannerUrl||'',helpline:D.helpline,ministry:D.ministry,launched:D.launched,overview:D.overview,whoFor:ln(D.whoFor),keyPoints:ln(D.keyPoints),refs:ln(D.refs).map(l=>{const p=l.split('|');return{label:p[0].trim(),url:p.slice(1).join('|').trim()}}).filter(r=>r.url),status:D.status,verified:D.verified,interval:D.interval,pub:!!D.pub,featured:!!D.featured,complete:!!D.complete,note:D.note,rules};
    try{id?await API.put('/api/admin/schemes/'+id,body):await API.post('/api/admin/schemes',body);go('admin.html?tab=schemes')}
    catch(err){$('#err').textContent=err.message;window.scrollTo(0,0)}});
});
