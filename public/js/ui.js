// ui.js: everything that draws the page: components (chips, forms, scheme card), Hindi/English labels, chat client, header/footer/widget, and global click handlers.

// ======================================================================
// components
// ======================================================================
const chip=(c,t)=>`<span class="chip ${c}">${esc(t)}</span>`;
const tag=t=>`<span class="tag">${esc(t)}</span>`;
const vchip=s=>s.status==='verified'?(overdue(s)?chip('info','Needs review'):chip('ok','Verified')):chip('na',s.status==='under_review'?'Under review':s.status==='outdated'?'Outdated':'Needs verification');
const dtxt=s=>{if(!s.deadline)return'Open round the year';const d=daysLeft(s);return d<0?'Closed':fmtDate(s.deadline)+(d<=45?' · '+d+' days left':'')};
const field=(l,n,t='text',v='',x='',hint='')=>`<div class="field"><label for="f-${n}">${l}</label><input id="f-${n}" name="${n}" type="${t}" value="${esc(v)}" ${x}>${hint?`<div class="hint">${hint}</div>`:''}</div>`;
const sel=(l,n,o,v='',x='')=>`<div class="field"><label for="f-${n}">${l}</label><select id="f-${n}" name="${n}" ${x}><option value="">Select</option>${o.map(i=>`<option ${i===v?'selected':''}>${esc(i)}</option>`).join('')}</select></div>`;
const area=(l,n,v='',rows=4,x='')=>`<div class="field"><label for="f-${n}">${l}</label><textarea id="f-${n}" name="${n}" rows="${rows}" ${x}>${esc(v)}</textarea></div>`;
const empty=(m,a='')=>`<div class="empty">${m}${a?'<br><br>'+a:''}</div>`;
const crumbs=a=>`<nav class="crumbs" aria-label="Breadcrumb">${a.map((c,i)=>i<a.length-1?`<a href="${c[1]}">${c[0]}</a><span>›</span>`:esc(c[0])).join('')}</nav>`;
const pageHead=({trail=[],title,lead=''})=>`<div class="page-head">${trail.length?crumbs(trail):''}<h1>${title}</h1>${lead?`<p class="lead">${lead}</p>`:''}</div>`;
const href={scheme:id=>`scheme.html?id=${id}`,elig:id=>`eligibility.html?id=${id}`,cat:c=>`schemes.html?cat=${encodeURIComponent(c)}`};
function toast(m){const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2400)}
// Writes page content into <main id="app"> and re-applies the interface language.
const mount=html=>{$('#app').innerHTML=html;if(window.I18n)I18n.apply();fitClamps($('#app'))};
const gate=role=>{const u=me();
  if(!u)return`<div class="card auth-card"><h2>Please log in</h2><p class="muted">You need an account to see this page.</p><a class="btn" href="login.html?next=${encodeURIComponent(location.pathname.split('/').pop()+location.search)}">Login</a> <a class="btn o" href="register.html">Register</a></div>`;
  if(role&&u.role!==role)return`<div class="card auth-card"><h2>403: Not allowed</h2><p class="muted">This area is restricted to administrators. Access is enforced on the server.</p><a class="btn" href="index.html">Go home</a></div>`;
  return''};
// ---- category & hero banner photography (Admin > Slider & images overrides fall back to local defaults) ----
const CAT_IMG={
  [CATS[0]]:'img/categories/education.jpg',
  [CATS[1]]:'img/categories/employment.jpg',
  [CATS[2]]:'img/categories/financial.jpg',
  [CATS[3]]:'img/categories/women-health.jpg',
  [CATS[4]]:'img/categories/agriculture.jpg'
};
const catImgUrl=c=>{
  const label=CATS.includes(c)?c:CATS[0];
  const custom=S.siteImages&&S.siteImages.categories&&S.siteImages.categories[label];
  return custom||CAT_IMG[label]||CAT_IMG[CATS[0]];
};
const bannerImgUrl=s=>{
  const cat=CATS.includes(s.cat)?s.cat:CATS[0];
  const customBanner=S.siteImages&&S.siteImages.banners&&S.siteImages.banners[cat];
  return s.bannerUrl||customBanner||catImgUrl(cat);
};
const catArt=(c,w=120)=>{
  const label=CATS.includes(c)?c:CATS[0];
  const src=catImgUrl(label),fallback=CAT_IMG[label]||CAT_IMG[CATS[0]];
  return`<img class="art" src="${esc(src)}" data-fallback="${esc(fallback)}" alt="${esc(label)}" width="${w}" height="${Math.round(w*2/3)}" loading="lazy">`;
};
// Graceful image fallback for custom external URLs (zero inline onerror handlers)
document.addEventListener('error',e=>{
  const el=e.target;
  if(el&&el.tagName==='IMG'&&el.dataset&&el.dataset.fallback&&el.getAttribute('src')!==el.dataset.fallback){
    el.setAttribute('src',el.dataset.fallback);
  }
},true);
// ---- outline icons for the "Who is it for?" cards ----
const ICON={
  cap:'<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/><path d="M22 10v6"/>',
  bag:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  shop:'<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9v11h16V9"/><path d="M4 9c0 2 1.5 3 2.7 3S9.3 11 9.3 9c0 2 1.2 3 2.7 3s2.7-1 2.7-3c0 2 1.2 3 2.6 3S20 11 20 9"/><path d="M10 20v-5h4v5"/>',
  heart:'<path d="M20.8 5.6a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21.8l8.8-8.8a5.2 5.2 0 0 0 0-7.4z"/>',
  plant:'<path d="M12 21v-9"/><path d="M12 12C12 8 9.5 6 5 6c0 4 2 6 7 6z"/><path d="M12 14c0-3.5 2.2-5.5 7-5.5 0 3.5-2.2 5.5-7 5.5z"/><path d="M7 21h10"/>',
  home:'<path d="M3 11 12 3l9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'
};
const icon=n=>`<svg class="ico" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]||''}</svg>`;
const whoCard=(g,L)=>{
  const n=L.filter(g.test).length;
  const targetParam=g.target?`t=${encodeURIComponent(g.target)}&`:'' ;
  return`<a class="who-card" href="schemes.html?${targetParam}g=${g.id}" aria-label="${esc(g.title)}: ${n} schemes">
    <div class="who-card-ico">${icon(g.icon)}</div>
    <b class="who-card-title">${esc(g.title)}</b>
    <span class="who-card-desc">${esc(g.desc||g.sub)}</span>
    <div class="who-card-foot">
      <span class="who-card-count">${n} ${n===1?'scheme':'schemes'}</span>
      <span class="who-card-arrow" aria-hidden="true">&rarr;</span>
    </div>
  </a>`;
};
// Cards show 4 lines of text; "more" appears only when the text is longer than that.
const fitClamps=(root=document)=>{[...root.querySelectorAll('.scard p.clamp')].forEach(p=>{const m=p.nextElementSibling;if(m&&m.classList.contains('more'))m.hidden=!(p.scrollHeight>p.clientHeight+1)})};
window.addEventListener('load',()=>fitClamps());
// ---- scheme card (used on home, schemes list, saved list) ----
const card=s=>{const u=me(),e=u?S.elig[s.id]:null;
  return`<article class="card scard"><div class="scard-top"><div class="scard-badges">${vchip(s)}${e?chip(OV[e][0],OV_SHORT[e]):''}</div><span class="scard-cat">${esc(s.cat)}</span></div><h3><a href="${href.scheme(s.id)}">${esc(s.name)}</a></h3><p class="clamp">${esc(s.summary)}</p><a class="more" href="${href.scheme(s.id)}" hidden>more</a><div class="scard-meta"><div><b>Benefit</b><span>${esc(s.amount||'Not yet verified')}</span></div><div><b>Last date</b><span>${dtxt(s)}</span></div></div><div class="scard-act"><a class="btn sm" href="${href.scheme(s.id)}">View details</a><button class="btn o sm" data-save="${s.id}">${isSaved(s.id)?'Saved ✓':'Save'}</button></div></article>`};
const isSaved=id=>{const u=me();return !!(u&&u.saved.includes(String(id)))};
// ---- legal / document pages: builds the table of contents from the page's h2 headings ----
const Legal={
  pages:[['terms.html','Terms & Conditions'],['privacy.html','Privacy Policy'],['disclaimer.html','Disclaimer'],['policy.html','Data & verification policy'],['about.html','About us'],['contact.html','Contact us']],
  init(){
    const body=$('.doc-body'),toc=$('#toc');if(!body)return;
    const hs=$$('h2',body);hs.forEach((h,i)=>{h.id=h.id||'s'+(i+1)});
    if(toc){
      toc.innerHTML='<h4>On this page</h4>'+hs.map((h,i)=>`<a href="#${h.id}"${i===0?' class="on"':''}><span>${String(i+1).padStart(2,'0')}</span><span>${esc(h.textContent)}</span></a>`).join('');
    }
    if('IntersectionObserver'in window&&toc){
      const io=new IntersectionObserver(es=>es.forEach(e=>{
        if(e.isIntersecting){$$('a',toc).forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}
      }),{rootMargin:'-90px 0px -70% 0px'});
      hs.forEach(h=>io.observe(h));
    }
    if(!$('.doc-nav-strip',body)){
      const cur=Layout.file();
      const strip=document.createElement('div');
      strip.className='doc-nav-strip no-print';
      strip.innerHTML=`<div class="doc-nav-lbl">Related documents</div><div class="doc-nav-links">${this.pages.map(p=>`<a href="${p[0]}"${p[0]===cur?' class="on" aria-current="page"':''}>${p[1]}</a>`).join('')}</div>`;
      body.appendChild(strip);
    }
  }
};

// ======================================================================
// Hindi / English interface labels
// ======================================================================
const I18n={
  key:'sys_lang',
  d:{'Home':'होम','Schemes':'योजनाएँ','Eligibility':'पात्रता','Chatbot':'चैटबॉट','How it works':'यह कैसे काम करता है','FAQ':'सामान्य प्रश्न','Login':'लॉगिन','Register':'रजिस्टर','Logout':'लॉगआउट','Search':'खोजें','View details':'विवरण देखें','Save':'सेव करें','Saved ✓':'सेव हो गया ✓','Save scheme':'योजना सेव करें','Check my eligibility':'मेरी पात्रता जाँचें','Check eligibility':'पात्रता जाँचें','Browse by category':'श्रेणी के अनुसार देखें','Closing soon':'जल्द बंद होने वाली','Popular schemes':'लोकप्रिय योजनाएँ','Overview':'विवरण','Eligibility criteria':'पात्रता मानदंड','Documents':'दस्तावेज़','How to apply':'आवेदन कैसे करें','Dates':'तिथियाँ','Benefits':'लाभ','Category':'श्रेणी','Sort by':'क्रमबद्ध करें','Status':'स्थिति','For whom':'किसके लिए','Available in':'उपलब्ध','Next':'आगे','Back':'पीछे','Create account':'खाता बनाएँ','Open official website ↗':'आधिकारिक वेबसाइट खोलें ↗','Verified':'सत्यापित','Needs review':'समीक्षा आवश्यक','Under review':'समीक्षाधीन','Related schemes':'संबंधित योजनाएँ','Upcoming deadlines':'आने वाली अंतिम तिथियाँ','Scheme assistant':'योजना सहायक','Ask':'पूछें','Explore':'देखें','Legal':'कानूनी','Company':'कंपनी','Terms and Conditions':'नियम और शर्तें','Privacy Policy':'गोपनीयता नीति','Disclaimer':'अस्वीकरण','About us':'हमारे बारे में','Data and verification policy':'डेटा और सत्यापन नीति','Contact us':'संपर्क करें','Send message':'संदेश भेजें','My account':'मेरा खाता','Profile':'प्रोफ़ाइल','Send':'भेजें','Recommendations':'सिफ़ारिशें','On this page':'इस पेज पर','Print':'प्रिंट','Copy link':'लिंक कॉपी करें','Report an error':'गलती बताएँ','Official source':'आधिकारिक स्रोत','Description':'विवरण','Required documents':'आवश्यक दस्तावेज़','Important dates':'महत्वपूर्ण तिथियाँ','Frequently asked questions':'अक्सर पूछे जाने वाले प्रश्न','Who is it for?':'यह किसके लिए है?','Students':'छात्र (Students)','Job seekers':'रोज़गार चाहने वाले (Job seekers)','Entrepreneurs':'उद्यमी (Entrepreneurs)','Women':'महिलाएँ (Women)','Farmers':'किसान (Farmers)','Senior citizens':'वरिष्ठ नागरिक (Senior citizens)','Housing & solar':'आवास और सौर ऊर्जा (Housing & solar)','Everyone':'सभी नागरिक (Everyone)','Scholarships, education loans and training while you study.':'पढ़ाई के दौरान छात्रवृत्ति, शिक्षा ऋण और प्रशिक्षण।','Skill training and apprenticeships to get work-ready.':'काम के लिए तैयार होने हेतु कौशल प्रशिक्षण और अप्रेंटिसशिप।','Loans and support to start or grow a business.':'व्यवसाय शुरू करने या बढ़ाने के लिए ऋण और सहायता।','Savings, maternity and health support for women and girls.':'महिलाओं और बेटियों के लिए बचत, मातृत्व और स्वास्थ्य सहायता।','Income support, crop insurance and easy credit.':'आय सहायता, फसल बीमा और आसान ऋण।','Pensions, social security and medical healthcare cover.':'पेंशन, सामाजिक सुरक्षा और स्वास्थ्य कवर।','Pucca houses, rooftop solar panels and clean cooking gas.':'पक्का मकान, सोलर रूफटॉप और मुफ्त गैस सब्सिडी।','Banking, insurance, pension, health cover and housing.':'बैंकिंग, बीमा, पेंशन, स्वास्थ्य कवर और आवास।','I am a student':'मैं एक छात्र हूँ','I need a job or skills':'मुझे नौकरी या स्किल चाहिए','I run a small business':'मैं छोटा व्यवसाय चलाता/चलाती हूँ','Health and family':'स्वास्थ्य और परिवार','I am a farmer':'मैं एक किसान हूँ','Home and bills':'घर और बिल','more':'और पढ़ें','Who can apply':'कौन आवेदन कर सकता है','Good to know':'जानने योग्य बातें','Ministry':'मंत्रालय','Launched':'शुरू हुई','Helpline':'हेल्पलाइन'},
  get(){return localStorage.getItem(this.key)||'en'},
  set(l){localStorage.setItem(this.key,l);this.apply();Layout.syncLang()},
  apply(){
    const hi=this.get()==='hi';document.documentElement.lang=hi?'hi':'en';
    ['#hd','#app','#ft','#widget'].forEach(r=>{const el=$(r);if(!el)return;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
      while(n=w.nextNode()){const t=n.nodeValue.trim();if(!t)continue;if(n.__o===undefined){if(!this.d[t])continue;n.__o=n.nodeValue}const k=n.__o.trim();n.nodeValue=hi&&this.d[k]?n.__o.replace(k,this.d[k]):n.__o}});
  }
};

// ======================================================================
// chat client (the server writes answers; this only stores and draws them)
// ======================================================================
// for the browser session and draws it. All text is escaped; links are built from scheme ids we received, never from answer text.
const Chat={
  key:'sys_chat_v8',pending:false,onUpdate:null,
  fmt(raw){
    // Safe markdown-to-HTML: escapes all HTML first, then renders paragraphs, lists and bold labels cleanly.
    const normalized=String(raw||'')
      .replace(/\r\n/g,'\n')
      .replace(/([^\n])\s+\*\s+(?=\*\*)/g,'$1\n- ')
      .replace(/([^\n])\s+(?=\d+\.\s+\*\*)/g,'$1\n');
    const inline=s=>esc(s)
      .replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>')
      .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,;:!?])/g,'$1<strong>$2</strong>');
    const lines=normalized.split('\n').map(l=>l.trim()).filter(Boolean);
    const blocks=[];let list=null,type=null;
    const flush=()=>{if(list&&list.length){blocks.push(`<${type} class="chat-list">${list.map(i=>`<li>${i}</li>`).join('')}</${type}>`);list=null;type=null}};
    for(const line of lines){
      const ul=line.match(/^[-*•]\s+(.+)$/);
      const ol=line.match(/^\d+\.\s+(.+)$/);
      if(ul){if(type!=='ul'){flush();list=[];type='ul'}list.push(inline(ul[1]));continue}
      if(ol){if(type!=='ol'){flush();list=[];type='ol'}list.push(inline(ol[1]));continue}
      flush();
      const next=line.match(/^(?:next step|agla kadam|अगला कदम)\s*:\s*(.+)$/i);
      if(next){blocks.push(`<p class="chat-next"><strong>Next step:</strong> ${inline(next[1])}</p>`);continue}
      blocks.push(`<p class="chat-p">${inline(line)}</p>`);
    }
    flush();
    return blocks.join('');
  },
  hello(){
    return{
      b:1,
      h:`<div class="chat-welcome">
        <div class="chat-meta"><span class="chat-src">Assistant</span></div>
        <p class="chat-p">Namaste. Ask about Central Government schemes in Hindi, English or Hinglish. Answers come only from our scheme records.</p>
        <div class="chat-rec-prompt">Popular questions</div>
        <div class="chat-chips-inline">
          <button type="button" class="chat-chip-btn" data-widgetq="Mujhe scholarship chahiye">Scholarships</button>
          <button type="button" class="chat-chip-btn" data-widgetq="Kisan ke liye yojana">Farmer schemes</button>
          <button type="button" class="chat-chip-btn" data-widgetq="Loan for students">Education &amp; business loans</button>
          <button type="button" class="chat-chip-btn" data-widgetq="Health insurance for family">Health cover</button>
        </div>
      </div>`
    };
  },
  log(){try{return JSON.parse(sessionStorage.getItem(this.key))||[this.hello()]}catch(e){return[this.hello()]}},
  put(l){try{sessionStorage.setItem(this.key,JSON.stringify(l))}catch(e){}},
  clear(){try{sessionStorage.removeItem(this.key)}catch(e){}},
  html(){
    const l=this.log();
    return l.map((m,idx)=>`<div class="${m.b?'bot':'me'} ${idx===l.length-1&&m.b&&m.anim?'bot-animated':''}">${m.h}</div>`).join('')+(this.pending?'<div class="bot bot-typing" aria-label="Preparing reply"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>':'');
  },
  suggestions:['Mujhe scholarship chahiye','Skill training schemes','Loan for students','Kisan ke liye yojana','Health insurance for family'],
  render(r){
    const shortLabel={'Strong potential match':'Strong match','Potential match requiring additional information':'Needs more info','Lower-priority alternative':'Alternative','Criteria not met':'Not met'};
    const meta=r.source==='ai'
      ? '<div class="chat-meta"><span class="chat-src">Assistant</span><span class="chat-src-note">Based on scheme records</span></div>'
      : '<div class="chat-meta"><span class="chat-src">Assistant</span></div>';
    const links=(r.schemes||[]).map(s=>`<a href="${href.scheme(s.id)}" class="chat-scheme-card"><div class="chat-scheme-main"><span class="chat-scheme-name">${esc(s.name)}</span><span class="chat-scheme-sub">View details &amp; check eligibility →</span></div><span class="chip xs ${LC[s.label]||'na'}">${esc(shortLabel[s.label]||s.label)}</span></a>`).join('');
    const fu={login:'<a class="btn sm" href="login.html">Login to personalize</a>',profile:'<a class="btn o sm" href="account.html?tab=profile">Update your profile</a>',recommendations:'<a class="btn o sm" href="recommendations.html">See all recommendations</a>'}[r.followUp]||'';
    const foot=(fu||r.disclaimer)?`<div class="chat-foot">${fu?`<div class="chat-actions">${fu}</div>`:''}${r.disclaimer?`<div class="chat-disclaimer">${esc(r.disclaimer)}</div>`:''}</div>`:'';
    return `${meta}<div class="chat-text">${this.fmt(r.text)}</div>`+(links?`<div class="chat-schemes-section"><div class="chat-schemes-label">Matched schemes</div><div class="chat-schemes-wrap">${links}</div></div>`:'')+foot;
  },
  async ask(text){
    const l=this.log();l.push({b:0,h:esc(text)});this.put(l);this.pending=true;this.onUpdate&&this.onUpdate();
    const waitMin=new Promise(r=>setTimeout(r,650));
    let rData;
    try{rData=await API.post('/api/chat',{message:text})}catch(e){rData={text:e.message,schemes:[]}}
    await waitMin;
    const l2=this.log();l2.push({b:1,h:this.render(rData),anim:true});this.put(l2);this.pending=false;this.onUpdate&&this.onUpdate();
  }
};

// ======================================================================
// layout: header, footer, cookie notice, floating assistant
// ======================================================================
const Layout={
  nav:[['Home','index.html'],['Schemes','schemes.html'],['Eligibility','eligibility.html'],['Chatbot','chat.html'],['How it works','how-it-works.html'],['FAQ','faq.html']],
  file(){return location.pathname.split('/').pop()||'index.html'},
  active(h){const f=this.file();return f===h||(h==='schemes.html'&&f==='scheme.html')||(h==='eligibility.html'&&f==='recommendations.html')},
  logo(){return`<a class="logo" href="index.html" aria-label="${SITE.name} home"><svg width="38" height="38" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" fill="#0b5d4b"/><path d="M8 9h20v3H8zM8 15h12v3H8z" fill="#fff" opacity=".55"/><path d="M10 25l5 5 11-13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="square"/></svg><span class="lt"><b>${SITE.name}</b><small>${SITE.nameHi}</small></span></a>`},
  userMenu(u,isAdminPage=false){
    const init=(u.name||u.email||'U').trim().split(/\s+/).map(w=>w[0]).join('').toUpperCase().slice(0,2);
    const avHtml=(cls='')=>u.avatarUrl
      ? `<span class="dd-av ${cls} has-img" aria-hidden="true"><img src="${esc(u.avatarUrl)}" alt="" referrerpolicy="no-referrer"></span>`
      : `<span class="dd-av ${cls}" aria-hidden="true">${esc(init)}</span>`;
    const ic={
      acc:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
      adm:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><path d="M12 3l8 4v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-4z"/></svg>',
      prof:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>',
      out:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><path d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9"/></svg>'
    };
    return`<div class="dd"><button type="button" class="dd-trigger" aria-haspopup="menu">${avHtml('')}<span class="dd-name">${esc(u.name)}</span><span class="dd-caret" aria-hidden="true">▾</span></button><div class="dd-menu" role="menu">
      <div class="dd-head">${avHtml('lg')}<div class="dd-id"><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div></div>
      <div class="dd-items">
        <a href="account.html" role="menuitem">${ic.acc}<span>My account</span></a>
        ${!isAdminPage&&u.role==='admin'?`<a href="admin.html" role="menuitem">${ic.adm}<span>Admin panel</span></a>`:''}
        <a href="account.html?tab=profile" role="menuitem">${ic.prof}<span>Profile</span></a>
      </div>
      <div class="dd-sep"></div>
      <button type="button" class="dd-out" data-out role="menuitem">${ic.out}<span>Logout</span></button>
    </div></div>`;
  },
  header(){
    const page=document.body.dataset.page;
    if(page==='login'||page==='register'||page==='auth-action'){
      return S.offline?'<div class="notice red" style="margin:0"><b>Cannot reach the server.</b><p>Please check that the server is running and refresh the page.</p></div>':'';
    }
    const u=me();
    if(page==='admin'){
      return`${S.offline?'<div class="notice red" style="margin:0"><b>Cannot reach the server.</b><p>Please check that the server is running and refresh the page.</p></div>':''}<header class="top adm-top"><div class="container">${this.logo()}<span class="adm-top-badge">Admin console</span><div class="auth"><a class="btn o sm" href="index.html" target="_blank" rel="noopener">View site ↗</a>${u?this.userMenu(u,true):''}</div></div></header>`;
    }
    if(page==='account'){
      return`${S.offline?'<div class="notice red" style="margin:0"><b>Cannot reach the server.</b><p>Please check that the server is running and refresh the page.</p></div>':''}<header class="top adm-top"><div class="container">${this.logo()}<span class="adm-top-badge">My account</span><div class="auth"><a class="btn o sm" href="index.html">← Back to site</a>${u?this.userMenu(u,false):'<a class="btn sm" href="login.html">Login</a>'}</div></div></header>`;
    }
    return`${S.offline?'<div class="notice red" style="margin:0"><b>Cannot reach the server.</b><p>Please check that the server is running and refresh the page.</p></div>':''}<div class="strip"><div class="container"><span>Independent project. Not an official government website.</span><span class="langs"><button data-lang="hi">हिंदी</button>|<button data-lang="en">English</button></span></div></div>
<header class="top">
  <div class="hd-bar"><div class="container">
    ${this.logo()}
    <nav class="nav" aria-label="Main">${this.nav.map(n=>`<a href="${n[1]}" class="${this.active(n[1])?'on':''}">${n[0]}</a>`).join('')}</nav>
    <div class="hd-right">
      <button type="button" class="hd-s-toggle" data-search-toggle aria-label="Search schemes" aria-expanded="false" aria-controls="hd-search-drop">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      </button>
      <div class="auth">${u?this.userMenu(u,false):'<a class="hd-login" href="login.html">Login</a><a class="btn sm hd-reg" href="register.html">Register</a>'}</div>
      <button type="button" class="menu-btn" data-menu aria-label="Open menu" aria-expanded="false">☰</button>
    </div>
  </div></div>
  <div class="hd-search-drop" id="hd-search-drop" aria-hidden="true">
    <div class="container">
      <form data-act="hsearch" class="hd-search" role="search">
        <svg class="hd-s-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input name="q" type="search" value="${esc(Q.get('q')||'')}" placeholder="Search schemes by name, benefit or keyword (e.g. scholarship, kisan, loan)..." aria-label="Search schemes">
        <button type="submit" class="btn sm">Search</button>
        <button type="button" class="hd-s-close" data-search-close aria-label="Close search">×</button>
      </form>
    </div>
  </div>
</header>`},
  footer(){return`<footer class="footer"><div class="container"><div class="fcols">
<div>${this.logo()}<p style="margin-top:14px">Helps students, job seekers and families find Central Government schemes. An independent project, not affiliated with any government body.</p></div>
<div><h4>Explore</h4><a href="schemes.html">Schemes</a><a href="eligibility.html">Check eligibility</a><a href="recommendations.html">Recommendations</a><a href="chat.html">Chatbot</a><a href="how-it-works.html">How it works</a><a href="faq.html">FAQ</a></div>
<div><h4>Legal</h4><a href="terms.html">Terms and Conditions</a><a href="privacy.html">Privacy Policy</a><a href="disclaimer.html">Disclaimer</a></div>
<div><h4>Company</h4><a href="about.html">About us</a><a href="policy.html">Data and verification policy</a><a href="contact.html">Contact us</a><a href="login.html?admin=1">Admin login</a></div></div>
<div class="fbase"><span>© ${new Date().getFullYear()} ${SITE.company}. Results are an initial assessment, not an official decision.</span><span>Always apply only on the official government website. Applications are free.</span></div></div></footer>`},
  widget(){return`<button class="fab" data-widget aria-label="Open scheme assistant"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Ask</span></button>
<div class="fpanel" hidden role="dialog" aria-label="Scheme assistant">
  <header>
    <div class="fpanel-title"><span class="fpanel-dot"></span><b>Scheme assistant</b><span class="fpanel-tag">Live</span></div>
    <div style="display:flex;gap:12px;align-items:center"><button type="button" class="link xs" data-widgetclear style="color:#fff;opacity:.85;text-decoration:none" title="Clear chat history">Clear</button><button data-widget aria-label="Close" style="font-size:18px">✕</button></div>
  </header>
  <div class="msgs" id="wmsgs"></div>
  <form class="chatform" data-widgetform>
    <input name="t" placeholder="Hindi, English or Hinglish" autocomplete="off" aria-label="Your question">
    <button class="btn" aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg></button>
  </form>
</div>`},
  bindHeaderSearch(){
    const btn=$('[data-search-toggle]'),drop=$('#hd-search-drop'),hd=$('#hd header.top');
    if(!btn||!drop||!hd)return;
    const inp=$('input',drop);
    let closeT=null;
    const clearT=()=>{if(closeT){clearTimeout(closeT);closeT=null}};
    const open=()=>{
      clearT();
      if(!drop.classList.contains('open')){
        drop.classList.add('open');
        drop.setAttribute('aria-hidden','false');
        btn.setAttribute('aria-expanded','true');
        document.body.classList.remove('menu-open');
      }
      if(inp)setTimeout(()=>inp.focus({preventScroll:true}),60);
    };
    const scheduleClose=()=>{
      clearT();
      closeT=setTimeout(()=>{
        if(drop.dataset.pinned==='1')return;
        if(inp&&document.activeElement===inp&&inp.value.trim())return;
        drop.classList.remove('open');
        drop.setAttribute('aria-hidden','true');
        btn.setAttribute('aria-expanded','false');
      },260);
    };
    btn.addEventListener('mouseenter',open);
    drop.addEventListener('mouseenter',clearT);
    btn.addEventListener('mouseleave',scheduleClose);
    drop.addEventListener('mouseleave',scheduleClose);
  },
  init(){
    if($('#hd')){$('#hd').innerHTML=this.header();this.bindHeaderSearch()}
    if($('#ft'))$('#ft').innerHTML=this.footer();
    let ck=$('#ck');if(!ck){ck=document.createElement('div');ck.id='ck';document.body.appendChild(ck)}
    const ok=localStorage.getItem('sys_cookie')==='1';ck.innerHTML=ok?'':'<div class="cookie"><span>We use a session cookie to keep you logged in. <a href="privacy.html#cookies">Learn more</a></span><button class="btn sm" data-cookie>OK</button></div>';
    document.body.classList.toggle('has-cookie',!ok);
    let w=$('#widget');if(!w){w=document.createElement('div');w.id='widget';document.body.appendChild(w)}
    if(this.file()==='chat.html'||document.body.dataset.page==='admin'||document.body.dataset.page==='account')w.innerHTML='';else{w.innerHTML=this.widget();this.fillWidget()}
    this.fillSite();this.syncLang();if($('.doc-body'))Legal.init();I18n.apply();
  },
  fillWidget(){const m=$('#wmsgs');if(m){m.innerHTML=Chat.html();m.scrollTop=m.scrollHeight}},
  fillSite(){$$('[data-site]').forEach(e=>{const v=SITE[e.dataset.site];if(v!==undefined)e.textContent=v});$$('[data-year]').forEach(e=>e.textContent=new Date().getFullYear())},
  syncLang(){const l=I18n.get();$$('.langs button').forEach(b=>b.classList.toggle('on',b.dataset.lang===l))}
};

// ======================================================================
// global click and submit handlers
// ======================================================================
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-save],[data-out],[data-lang],[data-cookie],[data-menu],[data-search-toggle],[data-search-close],[data-print],[data-copy],[data-tab],[data-widget],[data-widgetq],[data-widgetclear]');if(!t)return;
  const d=t.dataset,u=me();
  if('save'in d){e.preventDefault();
    if(!u){go('login.html?next='+encodeURIComponent(Layout.file()+location.search));return}
    const id=String(d.save),was=u.saved.includes(id);
    try{const r=await API.post(`/api/schemes/${id}/${was?'unsave':'save'}`);u.saved=r.saved;
      toast(was?'Removed from saved':'Scheme saved');
      $$(`[data-save="${id}"]`).forEach(b=>{b.textContent=was?(b.classList.contains('sm')?'Save':'Save scheme'):'Saved ✓'});
      if(window.onSaveChange)onSaveChange(id,!was)}
    catch(err){toast(err.message)}}
  if('out'in d){e.preventDefault();try{await API.post('/api/auth/logout')}catch(err){}go('index.html')}
  if('lang'in d){I18n.set(d.lang);if(u){API.put('/api/profile',{lang:d.lang,profile:u.profile}).then(r=>{S.user=r.user}).catch(()=>{})}}
  if('cookie'in d){localStorage.setItem('sys_cookie','1');$('#ck').innerHTML='';document.body.classList.remove('has-cookie')}
  if('menu'in d){const o=document.body.classList.toggle('menu-open');t.setAttribute('aria-expanded',o)}
  if('searchToggle'in d){const drop=$('#hd-search-drop');if(drop){const pin=!drop.classList.contains('open')||drop.dataset.pinned!=='1';if(pin){drop.classList.add('open');drop.setAttribute('aria-hidden','false');drop.dataset.pinned='1';t.setAttribute('aria-expanded','true');document.body.classList.remove('menu-open');const i=$('input',drop);if(i)setTimeout(()=>{i.focus();i.select()},60)}else{drop.classList.remove('open');drop.setAttribute('aria-hidden','true');drop.dataset.pinned='0';t.setAttribute('aria-expanded','false')}}}
  if('searchClose'in d){const drop=$('#hd-search-drop'),btn=$('[data-search-toggle]');if(drop){drop.classList.remove('open');drop.setAttribute('aria-hidden','true');drop.dataset.pinned='0'}if(btn){btn.setAttribute('aria-expanded','false');btn.focus()}}
  if('print'in d)window.print();
  if('copy'in d){navigator.clipboard&&navigator.clipboard.writeText(location.href);toast('Link copied')}
  if('tab'in d){e.preventDefault();const box=t.closest('[data-tabs]')||document;$$('.tp',box).forEach(x=>x.hidden=x.id!=='tp-'+d.tab);$$('[data-tab]',box).forEach(x=>x.classList.toggle('on',x===t))}
  if('widget'in d){const p=$('.fpanel');p.hidden=!p.hidden;const fab=$('.fab');if(fab)fab.style.display=p.hidden?'':'none';if(!p.hidden){Layout.fillWidget();const i=$('input',p);i&&i.focus()}}
  if('widgetclear'in d){e.preventDefault();Chat.clear();Layout.fillWidget();toast('Chat cleared')}
  if('widgetq'in d){e.preventDefault();const q=d.widgetq;if(q&&!Chat.pending){if($('#wmsgs'))Chat.onUpdate=()=>{Layout.fillWidget();I18n.apply()};await Chat.ask(q)}}
});
document.addEventListener('submit',async e=>{
  const f=e.target;
  if(f.dataset.act==='hsearch'){e.preventDefault();go('schemes.html?q='+encodeURIComponent(new FormData(f).get('q')||''))}
  if(f.hasAttribute('data-widgetform')){e.preventDefault();const i=f.t,v=i.value.trim();if(!v||Chat.pending)return;i.value='';if($('#wmsgs'))Chat.onUpdate=()=>{Layout.fillWidget();I18n.apply()};await Chat.ask(v)}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){const drop=$('#hd-search-drop'),btn=$('[data-search-toggle]');if(drop&&drop.classList.contains('open')){drop.classList.remove('open');drop.setAttribute('aria-hidden','true');drop.dataset.pinned='0';if(btn){btn.setAttribute('aria-expanded','false');btn.focus()}}}
});
// Layout needs the user from the server, so it starts after the bootstrap request finishes.
ready.then(()=>Layout.init());
