// info.js: FAQ and How it works pages.
// One script serves several pages. <body data-page="..."> decides which function runs.

// ======================================================================
// faq page
// ======================================================================
const faq=()=>{
  const G=[
    ['About the service',[
      ['Is this an official government website?','No. Sarkari Yojana Sahayak is an independent service. It links to official websites and never submits applications for you.'],
      ['Is it free to use?','Yes, searching schemes, checking eligibility and using the chatbot are free. We will never ask you to pay to apply for a government scheme.'],
      ['Which schemes are covered?','Central Government schemes only, grouped into five categories: education, employment and business, financial inclusion, women and health, and agriculture and housing. State schemes are not covered yet.'],
      ['Which languages can I use?','The chatbot understands Hindi, English and Hinglish. Menus and labels can be switched between Hindi and English. Scheme records are written in English.']]],
    ['Eligibility and results',[
      ['Does "criteria matched" mean I will get the scheme?','No. It is an initial assessment based on the information you entered. Only the government authority decides.'],
      ['Why does it say "More information required"?','Some criteria could not be checked automatically, either because you skipped a question or because the rule needs a document-based check (for example a BPL card). Missing information is never counted as a failure.'],
      ['What does "Unable to assess" mean?','The scheme\'s rules are incomplete, unverified or currently changing. Please read the official source.'],
      ['What are the ranking labels?','Strong potential match, Potential match requiring additional information, Lower-priority alternative and Criteria not met. The ranking is an internal ordering, not a percentage chance.'],
      ['Why are some schemes not listed in my recommendations?','Schemes where a known criterion does not match you are not recommended. You can still open them and see the reasons on their eligibility result page.']]],
    ['Information and accuracy',[
      ['Where does the scheme information come from?','From official government sources such as ministry websites and scheme guidelines. Each record shows its verification status, last-verified date and official link.'],
      ['What do "Under review" and "Needs review" mean?','"Under review" means the record was compiled but not yet checked line by line by our team. "Needs review" means a verified record has passed its review date. In both cases, please confirm on the official website.'],
      ['I found a mistake. What should I do?','Use "Report an error" on the scheme page or the contact page. We re-check the record against the official source and log the correction.'],
      ['Does the chatbot make decisions?','No. It finds and explains records. Eligibility is calculated by fixed rules, not by AI.']]],
    ['Accounts and privacy',[
      ['Do I need an account?','No. You can browse, search and use the chatbot without one. An account lets you save schemes and keep your profile and history.'],
      ['What data do you keep?','Only the profile details you choose to give, plus your saved schemes and history. We never ask for identity documents. See the Privacy Policy.'],
      ['How do I delete my data?','Go to My account, then Settings, and choose "Delete my account". You can also write to us from the contact page.'],
      ['Is my information shared with the AI service?','Only the minimum text needed to answer is sent. Your name, email and other identifiers are not sent.']]],
    ['Applying',[
      ['How do I apply for a scheme?','Open the scheme page, read "How to apply" and follow the link to the official website. You submit the application yourself.'],
      ['Should I pay an agent?','No. Official government applications are free. Be careful with agents or websites that ask for money or Aadhaar and bank details outside the official portal.']]]
  ];
  mount(pageHead({trail:[['Home','index.html'],['FAQ','faq.html']],title:'Frequently asked questions',lead:'Straight answers about how the service works.'})+`<div class="field" style="max-width:460px"><label for="fq">Search the FAQ</label><input id="fq" type="search" placeholder="e.g. privacy, eligibility, free"></div><div id="faq"></div><div class="card soft" style="margin-top:var(--s6)"><b>Did not find your answer?</b><p style="margin:6px 0 12px" class="muted">Write to us and we will reply.</p><a class="btn sm" href="contact.html">Contact us</a></div>`);
  const draw=()=>{const t=$('#fq').value.toLowerCase();
    $('#faq').innerHTML=G.map(([h,qs])=>{const m=qs.filter(q=>(q[0]+q[1]).toLowerCase().includes(t));return m.length?`<h2 style="margin-top:var(--s5)">${h}</h2>${m.map(q=>`<details><summary>${q[0]}</summary><p class="muted">${q[1]}</p></details>`).join('')}`:''}).join('')||empty('No matching question.');I18n.apply()};
  $('#fq').addEventListener('input',draw);draw();
};

// ======================================================================
// how-it-works page
// ======================================================================
const how_it_works=()=>{
  mount(pageHead({trail:[['Home','index.html'],['How it works','how-it-works.html']],title:'How it works',lead:'Four steps from search to the official application page.'})+`
<div class="grid g4">${[['Search or ask','Use search and filters, or ask the chatbot in Hindi, English or Hinglish.'],['We check the rules','Your details are compared with each criterion of the scheme, one by one.'],['See ranked options','Schemes are ordered by relevance, eligibility and how complete the record is.'],['Apply officially','Open the official website, follow the steps and keep your documents ready.']].map((x,i)=>`<div class="card"><span class="num">${i+1}</span><h3>${x[0]}</h3><p class="muted small">${x[1]}</p></div>`).join('')}</div>
<div class="section"><h2>What each criterion result means</h2><div class="table-wrap"><table><tr><th>Result</th><th>Meaning</th></tr><tr><td>${chip('ok','Matched')}</td><td>Your value satisfies the criterion.</td></tr><tr><td>${chip('no','Not met')}</td><td>Your value is known and does not satisfy it.</td></tr><tr><td>${chip('info','Unknown')}</td><td>We do not have that detail, or it can only be checked on the official site. This is never counted as a failure.</td></tr></table></div></div>
<div class="section"><h2>Overall eligibility messages</h2><div class="table-wrap"><table><tr><th>Message</th><th>When it appears</th></tr>${[['MATCHED','Every mandatory criterion matched.'],['MORE_INFO','Nothing failed, but some criteria are unknown.'],['NOT_MET','At least one mandatory criterion is known not to match.'],['UNABLE','The scheme\'s rules are incomplete, unverified or changing.']].map(x=>`<tr><td>${chip(OV[x[0]][0],OV[x[0]][1])}</td><td>${x[1]}</td></tr>`).join('')}</table></div></div>
<div class="section"><h2>Recommendation labels</h2><div class="table-wrap"><table><tr><th>Label</th><th>Meaning</th></tr>${Object.keys(LC).map(l=>`<tr><td>${chip(LC[l],l)}</td><td>${LC_TEXT[l]}</td></tr>`).join('')}</table></div><p class="muted small" style="margin-top:12px">Ranking is an internal ordering. It is not a percentage or a chance of approval.</p></div>
<div class="section"><div class="grid g2"><div class="card"><h3>What we do</h3><ul class="muted"><li>Explain eligibility criterion by criterion.</li><li>Show source, status and last-verified date.</li><li>Link you to the official application page.</li></ul></div><div class="card"><h3>What we cannot do</h3><ul class="muted"><li>Approve, certify or guarantee eligibility.</li><li>Submit applications for you.</li><li>Store identity documents.</li></ul></div></div></div>
<div class="section"><div class="cta"><div><h2>Ready to start?</h2><p>Pick a scheme and answer a few questions.</p></div><a class="btn" href="eligibility.html">Check eligibility</a></div></div>`);
};

const PAGES={'faq':faq,'how-it-works':how_it_works};
onReady(()=>PAGES[document.body.dataset.page]());
