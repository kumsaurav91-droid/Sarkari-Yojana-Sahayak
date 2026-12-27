// home.js: landing page.
onReady(()=>{
  const L=published();
  const soon=L.filter(s=>s.deadline&&daysLeft(s)>=0&&daysLeft(s)<=60).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,4);
  const popular=L.slice(0,6);
  const how=[['Search or ask','Use search and filters, or ask the chatbot in Hindi, English or Hinglish.'],['Check eligibility','Answer one question at a time. We show what matched, what did not and what is unknown.'],['See ranked options','Schemes are ordered by relevance, eligibility and how complete the information is.'],['Apply officially','Open the official website, follow the steps and prepare your documents.']];
  mount(`
<section class="hero">
  <span class="tag">Central Government schemes</span>
  <h1>Find the government schemes you may qualify for</h1>
  <p class="lead">Search ${L.length} Central Government schemes, see why you may or may not qualify, and go straight to the official application page. Hindi, English and Hinglish.</p>
  <form data-act="hsearch" class="sbar" role="search"><input name="q" aria-label="Search schemes" placeholder="Search: scholarship, loan, kisan, solar..."><button class="btn">Search</button></form>
  <div class="hero-actions"><a class="btn" href="eligibility.html">Check my eligibility</a><a class="btn o" href="chat.html">Ask the chatbot</a></div>
  <div class="tags">${OPT.target.map(t=>`<a class="tag" href="schemes.html?t=${encodeURIComponent(t)}">${t}</a>`).join('')}</div>
</section>
<div class="trust"><span>✔ Official sources only</span><span>✔ Verification status on every record</span><span>✔ Hindi · English · Hinglish</span><span>✔ No identity documents needed</span><span>✔ Explainable results</span></div>
<div class="section"><div class="stats"><div class="stat"><b>${L.length}</b><span>Schemes listed</span></div><div class="stat"><b>${CATS.length}</b><span>Categories</span></div><div class="stat"><b>3</b><span>Languages understood</span></div><div class="stat"><b>0</b><span>Identity documents asked</span></div></div></div>
<div class="section"><div class="section-head"><h2>Browse by category</h2><a href="schemes.html">All schemes →</a></div><div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${CATS.map(c=>`<a class="catcard" href="${href.cat(c)}">${catArt(c)}<b>${c}</b><span>${L.filter(s=>s.cat===c).length} schemes</span></a>`).join('')}</div></div>
<div class="section"><div class="section-head"><h2>Who is it for?</h2><a href="schemes.html">All schemes →</a></div><div class="grid who-grid">${GROUPS.map(g=>whoCard(g,L)).join('')}</div></div>
${soon.length?`<div class="section"><div class="section-head"><h2>Closing soon</h2></div><div class="grid g2">${soon.map(card).join('')}</div></div>`:''}
<div class="section"><div class="section-head"><h2>Popular schemes</h2><a href="schemes.html">View all →</a></div><div class="grid g2">${popular.map(card).join('')}</div></div>
<div class="section"><h2>How it works</h2><div class="grid g4">${how.map((x,i)=>`<div class="card"><span class="num">${i+1}</span><h3>${x[0]}</h3><p class="muted small">${x[1]}</p></div>`).join('')}</div></div>
<div class="section"><div class="cta"><div><h2>Get personalised results</h2><p>Create an account to save schemes, keep your profile and see your history. We ask only for what a scheme needs.</p></div><a class="btn" href="register.html">Create account</a></div></div>`);
});
