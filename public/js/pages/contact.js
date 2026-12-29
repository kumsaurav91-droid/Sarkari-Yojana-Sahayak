// contact.js: contact page with info cards, structured form, privacy warning and sticky sidebar.
onReady(()=>{
  const topics=[
    ['general','General question'],
    ['error','Report an error in a scheme'],
    ['suggest','Suggest a scheme to add'],
    ['privacy','Privacy or data request'],
    ['grievance','Complaint / grievance'],
    ['partner','Partnership or media']
  ];
  const u=me(),t0=Q.get('topic')||'general',sc=Q.get('scheme')||'';
  const ic={
    mail:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><rect x="3" y="5" width="18" height="14"/><path d="M3 7l9 6 9-6"/></svg>',
    phone:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 19a19.4 19.4 0 0 1-6-6 19.8 19.8 0 0 1-2.9-8.7A2 2 0 0 1 4.3 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z"/></svg>',
    pin:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 1 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    shield:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square" aria-hidden="true"><path d="M12 3l8 4v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V7l8-4z"/><path d="M9 12l2 2 4-4"/></svg>',
    warn:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M12 3L2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/></svg>',
    check:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>'
  };
  const relDocs=[
    ['faq.html','Frequently asked questions'],
    ['policy.html','Data & verification policy'],
    ['privacy.html','Privacy Policy'],
    ['terms.html','Terms & Conditions'],
    ['disclaimer.html','Disclaimer'],
    ['about.html','About us']
  ];

  mount(`
<div class="page-head">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>›</span>Contact us</nav>
  <h1>Contact us</h1>
  <p class="lead">Questions, scheme corrections, privacy requests and feedback are welcome. Every message is reviewed directly by our team.</p>
  <div class="doc-tools no-print">
    <a class="btn o sm" href="faq.html">Browse FAQ</a>
    <a class="btn o sm" href="policy.html">Verification policy</a>
  </div>
</div>

<div class="contact-cards">
  <div class="ct-card"><span class="ct-ic">${ic.mail}</span><div class="ct-card-body"><b>Email</b><span data-site="email"></span></div></div>
  <div class="ct-card"><span class="ct-ic">${ic.phone}</span><div class="ct-card-body"><b>Phone</b><span data-site="phone"></span></div></div>
  <div class="ct-card"><span class="ct-ic">${ic.pin}</span><div class="ct-card-body"><b>Address</b><span data-site="address"></span></div></div>
  <div class="ct-card"><span class="ct-ic">${ic.shield}</span><div class="ct-card-body"><b>Grievance Officer</b><span data-site="grievance"></span></div></div>
</div>

<div class="ct-split">
  <div class="ct-form-card" id="box">
    <div class="ct-form-head">
      <h2>Send us a message</h2>
      <p>Fill out the form below — for error reports, include the official <code>.gov.in</code> or <code>.nic.in</code> source link if possible.</p>
    </div>
    <form id="cf">
      <div class="err" id="err" role="alert"></div>
      <div class="field-row">
        ${field('Your name','name','text',u?u.name:'','required maxlength="100"')}
        ${field('Email','email','email',u?u.email:'','required')}
      </div>
      <div class="field-row">
        <div class="field"><label for="f-topic">Topic</label><select id="f-topic" name="topic">${topics.map(t=>`<option value="${t[0]}" ${t[0]===t0?'selected':''}>${t[1]}</option>`).join('')}</select></div>
        <div class="field"><label for="f-scheme">Scheme (optional)</label><select id="f-scheme" name="scheme"><option value="">Not about a specific scheme</option>${S.schemes.map(s=>`<option value="${esc(s.id)}" ${String(s.id)===sc?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div>
      </div>
      ${area('Message','text','',6,'required minlength="5" maxlength="3000"')}
      <div class="ct-warn">${ic.warn}<span><b>Protect your privacy:</b> Do not share Aadhaar numbers, bank account details, OTPs or passwords in this message.</span></div>
      <button class="btn" id="cf-sub">Send message</button>
    </form>
  </div>

  <aside class="ct-side">
    <div class="ct-box">
      <h3>What happens next</h3>
      <ol class="ct-steps">
        <li><b>1</b><span>We read and categorise your message within <b>3 working days</b>.</span></li>
        <li><b>2</b><span>Scheme errors are verified directly against official government sources.</span></li>
        <li><b>3</b><span>Approved updates are published and recorded in our verification logs.</span></li>
      </ol>
    </div>
    <div class="ct-box">
      <h3>Helpful documents</h3>
      <div class="ct-links">
        ${relDocs.map(d=>`<a href="${d[0]}"><span>${d[1]}</span><span aria-hidden="true">→</span></a>`).join('')}
      </div>
    </div>
  </aside>
</div>`);

  Layout.fillSite();
  $('#cf').addEventListener('submit',async e=>{
    e.preventDefault();
    const errEl=$('#err'),btn=$('#cf-sub');
    errEl.textContent='';
    btn.disabled=true;btn.textContent='Sending…';
    const D=Object.fromEntries(new FormData(e.target));
    try{
      await API.post('/api/contact',D);
      $('#box').innerHTML=`<div class="ct-done">
        <div class="ct-done-ic">${ic.check}</div>
        <h2>Message received</h2>
        <p class="muted" style="margin:0 0 20px;max-width:500px">Thank you for writing to us. Our team has received your message and will reply to the email address you provided.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn" href="index.html">Back to home</a>
          <a class="btn o" href="contact.html">Send another message</a>
        </div>
      </div>`;
    }catch(err){
      errEl.textContent=err.message;
      btn.disabled=false;btn.textContent='Send message';
    }
  });
});
