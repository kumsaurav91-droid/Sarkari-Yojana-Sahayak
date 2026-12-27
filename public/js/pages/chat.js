// chat.js: full-page chatbot. The conversation is kept for the browser session and shared with the floating assistant.
onReady(()=>{
  mount(pageHead({trail:[['Home','index.html'],['Chatbot','chat.html']],title:'Scheme chatbot',lead:'Ask in Hindi, English or Hinglish. Answers come only from our scheme records.'})+`
<div class="split"><section class="card chat"><div class="msgs" id="msgs" aria-live="polite">${Chat.html()}</div>
<div class="chips">${Chat.suggestions.map(x=>`<button type="button" class="tag" data-q="${esc(x)}">${esc(x)}</button>`).join('')}<button type="button" class="tag" id="clr">Clear chat</button></div>
<form class="chatform" id="cf"><input name="t" placeholder="Type in Hindi, English or Hinglish" autocomplete="off" maxlength="500" aria-label="Your question"><button class="btn">Send</button></form></section>
<aside class="card"><h3>How this works</h3><ol class="small muted"><li>We find matching scheme records.</li><li>If you are logged in, we use your saved profile.</li><li>The answer comes with links to our records. Links never come from free text.</li></ol><p class="small muted">Eligibility is always decided by our rule engine. If an AI service is switched on, it only phrases the answer.</p></aside></div>`);
  const draw=()=>{$('#msgs').innerHTML=Chat.html();$('#msgs').scrollTop=1e6;I18n.apply()};
  Chat.onUpdate=draw;
  const ask=t=>{if(t.trim())Chat.ask(t.trim())};
  $('#cf').addEventListener('submit',e=>{e.preventDefault();ask(e.target.t.value);e.target.t.value=''});
  document.addEventListener('click',e=>{const q=e.target.closest('[data-q]');if(q)ask(q.dataset.q);if(e.target.id==='clr'){Chat.clear();draw()}});
  $('#msgs').scrollTop=1e6;
});
