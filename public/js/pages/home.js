// home.js: full-width editorial hero slider, directory summary bar, categories, citizen groups and advisory.
onReady(()=>{
  const L=published();
  const soon=L.filter(s=>s.deadline&&daysLeft(s)>=0&&daysLeft(s)<=60).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,2);
  const verifiedCount=L.filter(s=>s.status==='verified').length;

  // 6 flagship schemes covering all 5 categories (used for Key Central schemes + default slider fallback)
  const flagshipFrags=['Ayushman Bharat','Kisan Samman','Kaushal Vikas','Central Sector Scheme','Jan Dhan','Awas Yojana'];
  const pickFlagships=(target=6)=>{
    const out=[];
    flagshipFrags.forEach(f=>{const m=L.find(s=>s.name.includes(f)&&!out.includes(s));if(m)out.push(m)});
    L.forEach(s=>{if(out.length<target&&!out.includes(s))out.push(s)});
    return out;
  };
  const popular=pickFlagships(6);

  // Show schemes marked "Show on Home Slider" in Admin; fall back to 6 flagship schemes if none selected yet
  let featured=L.filter(s=>s.featured);
  if(!featured.length) featured=pickFlagships(6);

  const how=[
    ['Find a scheme','Search from the top bar or browse by category and citizen group.'],
    ['Check eligibility','Answer a few simple questions to see which rules match your profile.'],
    ['Verify official details','Review required documents, deadlines and verification status.'],
    ['Apply directly','Go straight to the official government website. Applications are free.']
  ];

  // Clean one-at-a-time important updates (no clipped scrolling marquee)
  const updates=[
    ...L.filter(s=>s.status==='verified').slice(0,3).map(s=>({label:'Verified',name:s.name,url:href.scheme(s.id)})),
    ...soon.map(s=>({label:'Closing soon',name:s.name,url:href.scheme(s.id)}))
  ];
  if(!updates.length) L.slice(0,3).forEach(s=>updates.push({label:'Update',name:s.name,url:href.scheme(s.id)}));

  const slidesHtml=featured.map((s,i)=>{
    const img=bannerImgUrl(s);
    const fb=CAT_IMG[s.cat]||CAT_IMG[CATS[0]];
    const sum=s.summary||'';
    const tag=i===0?'h1':'h2';
    return`<article class="fb-slide${i===0?' on':''}" data-idx="${i}" aria-hidden="${i===0?'false':'true'}">
      <div class="fb-media">
        <img src="${esc(img)}" alt="${esc(s.cat)}" loading="${i===0?'eager':'lazy'}" data-fallback="${esc(fb)}">
        <div class="fb-fade" aria-hidden="true"></div>
      </div>
      <div class="fb-inner">
        <div class="fb-copy">
          <div class="fb-kicker">${esc(s.cat)}</div>
          <${tag} class="fb-title">${esc(s.name)}</${tag}>
          ${sum?`<p class="fb-desc">${esc(sum)}</p>`:''}
          <div class="fb-actions">
            <a class="btn fb-btn" href="${href.scheme(s.id)}">View scheme</a>
            <a class="fb-link" href="eligibility.html">Check eligibility →</a>
          </div>
        </div>
      </div>
    </article>`;
  }).join('');

  mount(`
<section class="fb-hero" id="fb-slider" aria-roledescription="carousel" aria-label="Featured government schemes" tabindex="0">
  <div class="fb-slides">${slidesHtml}</div>
  ${featured.length>1?`<div class="fb-ctrl-wrap">
    <div class="fb-ctrl">
      <div class="fb-pager">
        <div class="fb-dots" role="tablist" aria-label="Select featured scheme">
          ${featured.map((s,i)=>`<button type="button" class="fb-dot${i===0?' on':''}" data-go="${i}" aria-label="Show ${esc(s.name)}"></button>`).join('')}
        </div>
        <span class="fb-count" id="fb-count">1 / ${featured.length}</span>
      </div>
      <div class="fb-arrows">
        <button type="button" class="fb-arr" id="fb-prev" aria-label="Previous scheme">‹</button>
        <button type="button" class="fb-arr" id="fb-next" aria-label="Next scheme">›</button>
      </div>
    </div>
  </div>`:''}
</section>

<div class="fb-notice">
  <div class="container fb-notice-in">
    <div class="fb-stats" aria-label="Directory summary">
      <span><b>${L.length}</b> schemes</span>
      <i aria-hidden="true"></i>
      <span><b>${CATS.length}</b> categories</span>
      <i aria-hidden="true"></i>
      <span><b>${verifiedCount}</b> verified</span>
    </div>
    ${updates.length?`<div class="fb-upd" id="fb-upd" aria-live="polite">
      <span class="fb-upd-lbl" id="fb-upd-lbl">${esc(updates[0].label)}</span>
      <a class="fb-upd-link" id="fb-upd-link" href="${updates[0].url}">${esc(updates[0].name)}</a>
      ${updates.length>1?`<span class="fb-upd-nav">
        <button type="button" id="fb-upd-prev" aria-label="Previous update">‹</button>
        <button type="button" id="fb-upd-next" aria-label="Next update">›</button>
      </span>`:''}
    </div>`:''}
  </div>
</div>

<div class="container fb-wrap">
  <section class="gsec">
    <div class="gsec-head">
      <div><h2>Browse by category</h2></div>
      <a class="small" href="schemes.html">All schemes →</a>
    </div>
    <div class="gcat-grid">
      ${CATS.map(c=>`<a class="catcard" href="${href.cat(c)}">${catArt(c)}<b>${c}</b><span>${L.filter(s=>s.cat===c).length} schemes</span></a>`).join('')}
    </div>
  </section>

  <section class="gsec">
    <div class="gsec-head">
      <div><h2>Browse by group</h2></div>
    </div>
    <div class="grid who-grid">${GROUPS.map(g=>whoCard(g,L)).join('')}</div>
  </section>

  ${soon.length?`<section class="gsec">
    <div class="gsec-head">
      <div><h2>Closing soon</h2></div>
      <a class="small" href="schemes.html?o=c">View deadlines →</a>
    </div>
    <div class="grid g2">${soon.map(card).join('')}</div>
  </section>`:''}

  <section class="gsec">
    <div class="gsec-head">
      <div><h2>Key Central schemes</h2></div>
      <a class="btn o sm" href="schemes.html">View all ${L.length}</a>
    </div>
    <div class="grid fb-key-grid">${popular.map(card).join('')}</div>
  </section>

  <section class="gsec ginfo-split">
    <div class="ghow-plain">
      <h2>How it works</h2>
      <ol class="ghow-list">
        ${how.map((x,i)=>`<li><b>${i+1}</b><div><h3>${x[0]}</h3><p>${x[1]}</p></div></li>`).join('')}
      </ol>
    </div>
    <aside class="gadvisory">
      <div class="gadvisory-head">Citizen Advisory</div>
      <p><b>Independent information portal.</b> Always verify final eligibility and deadlines on the official <code>.gov.in</code> or <code>.nic.in</code> website before applying.</p>
      <ul>
        <li>Government applications are free — never pay agents for forms.</li>
        <li>Never share Aadhaar OTP, bank PIN or passwords on third-party sites.</li>
      </ul>
      <div class="gadvisory-foot">
        <a href="policy.html">Data &amp; verification policy →</a>
        <a href="contact.html">Report outdated info →</a>
      </div>
    </aside>
  </section>
</div>`);

  // Hero slider controls (auto-advance every 6s, pauses on hover)
  const slider=$('#fb-slider');
  if(slider&&featured.length>1){
    const slides=$$('.fb-slide',slider),dots=$$('.fb-dot',slider),counter=$('#fb-count',slider);
    let cur=0,timer=null;
    const show=n=>{
      cur=(n+slides.length)%slides.length;
      slides.forEach((el,i)=>{el.classList.toggle('on',i===cur);el.setAttribute('aria-hidden',String(i!==cur))});
      dots.forEach((el,i)=>el.classList.toggle('on',i===cur));
      if(counter) counter.textContent=`${cur+1} / ${slides.length}`;
    };
    const start=()=>{stop();timer=setInterval(()=>show(cur+1),6000)};
    const stop=()=>{if(timer){clearInterval(timer);timer=null}};
    $('#fb-prev',slider).addEventListener('click',()=>{show(cur-1);start()});
    $('#fb-next',slider).addEventListener('click',()=>{show(cur+1);start()});
    dots.forEach(d=>d.addEventListener('click',()=>{show(Number(d.dataset.go));start()}));
    slider.addEventListener('mouseenter',stop);
    slider.addEventListener('mouseleave',start);
    slider.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'){show(cur-1);start()}
      else if(e.key==='ArrowRight'){show(cur+1);start()}
    });
    start();
  }

  // Clean one-at-a-time update switcher
  if(updates.length>1){
    let ui=0,ut=null;
    const lbl=$('#fb-upd-lbl'),lnk=$('#fb-upd-link'),wrap=$('#fb-upd');
    const showUpd=n=>{
      ui=(n+updates.length)%updates.length;
      lbl.textContent=updates[ui].label;
      lbl.classList.toggle('warn',updates[ui].label==='Closing soon');
      lnk.textContent=updates[ui].name;
      lnk.setAttribute('href',updates[ui].url);
    };
    const startU=()=>{stopU();ut=setInterval(()=>showUpd(ui+1),5500)};
    const stopU=()=>{if(ut){clearInterval(ut);ut=null}};
    $('#fb-upd-prev').addEventListener('click',()=>{showUpd(ui-1);startU()});
    $('#fb-upd-next').addEventListener('click',()=>{showUpd(ui+1);startU()});
    wrap.addEventListener('mouseenter',stopU);
    wrap.addEventListener('mouseleave',startU);
    startU();
  }
});
