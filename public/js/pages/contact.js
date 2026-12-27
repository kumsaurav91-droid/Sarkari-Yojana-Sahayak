// contact.js: contact form, error reports and privacy requests. Messages go to the admin panel.
onReady(()=>{
  const topics=[['general','General question'],['error','Report an error in a scheme'],['suggest','Suggest a scheme to add'],['privacy','Privacy or data request'],['grievance','Complaint / grievance'],['partner','Partnership or media']];
  const u=me(),t0=Q.get('topic')||'general',sc=Q.get('scheme')||'';
  mount(pageHead({trail:[['Home','index.html'],['Contact us','contact.html']],title:'Contact us',lead:'Questions, corrections and feedback are welcome. We read every message.'})+`
<div class="contact-cards"><div class="card"><b>Email</b><span data-site="email"></span></div><div class="card"><b>Phone</b><span data-site="phone"></span></div><div class="card"><b>Address</b><span data-site="address"></span></div><div class="card"><b>Grievance Officer</b><span data-site="grievance"></span></div></div>
<div class="split"><div class="card" id="box"><h2>Send us a message</h2><form id="cf"><div class="err" id="err" role="alert"></div>
<div class="field-row">${field('Your name','name','text',u?u.name:'','required maxlength="100"')}${field('Email','email','email',u?u.email:'','required')}</div>
<div class="field-row"><div class="field"><label for="f-topic">Topic</label><select id="f-topic" name="topic">${topics.map(t=>`<option value="${t[0]}" ${t[0]===t0?'selected':''}>${t[1]}</option>`).join('')}</select></div>
<div class="field"><label for="f-scheme">Scheme (optional)</label><select id="f-scheme" name="scheme"><option value="">Not about a specific scheme</option>${S.schemes.map(s=>`<option value="${esc(s.id)}" ${String(s.id)===sc?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div></div>
${area('Message','text','',6,'required minlength="5" maxlength="3000"')}<p class="small muted">For an error report, please tell us what is wrong and, if you can, paste the link of the official page that shows the correct information. Do not send Aadhaar, bank or password details.</p><button class="btn">Send message</button></form></div>
<aside class="stack"><div class="card"><h3>What happens next</h3><ol class="small muted"><li>We read your message within 3 working days.</li><li>Errors are re-checked against the official source.</li><li>Corrections are published and logged.</li></ol></div><div class="card"><h3>Quick links</h3><p class="small" style="margin:0"><a href="faq.html">Frequently asked questions</a><br><a href="policy.html">Data and verification policy</a><br><a href="privacy.html">Privacy Policy</a></p></div></aside></div>`);
  Layout.fillSite();
  $('#cf').addEventListener('submit',async e=>{e.preventDefault();const D=Object.fromEntries(new FormData(e.target));
    try{await API.post('/api/contact',D);$('#box').innerHTML='<h2>Thank you</h2><p class="muted">Your message was sent. We will reply to the email you gave.</p><a class="btn" href="index.html">Back to home</a>'}
    catch(err){$('#err').textContent=err.message}});
});
