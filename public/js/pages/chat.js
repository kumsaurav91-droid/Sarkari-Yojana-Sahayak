// chat.js: full-viewport app-style chatbot workspace. Shares session history with the floating assistant.
onReady(()=>{
  const topics=[
    ['cap','Students & scholarships','Mujhe scholarship chahiye'],
    ['bag','Skill training & jobs','Skill training schemes'],
    ['shop','Business & education loans','Loan for students'],
    ['plant','Farmers & agriculture','Kisan ke liye yojana'],
    ['heart','Health & family cover','Health insurance for family']
  ];
  const sendSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>';
  const plusSvg='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  mount(`
<div class="cw-shell">
  <aside class="cw-side" aria-label="Chat topics and info">
    <button type="button" class="btn full cw-new-btn" id="clr">${plusSvg}<span>New chat</span></button>

    <div class="cw-side-sec">
      <div class="cw-side-lbl">Ask by topic</div>
      <div class="cw-topics">
        ${topics.map(t=>`<button type="button" class="cw-topic-btn" data-q="${esc(t[2])}">
          <span class="cw-topic-ic">${icon(t[0])}</span>
          <span class="cw-topic-txt">${esc(t[1])}</span>
          <span class="cw-topic-arr" aria-hidden="true">→</span>
        </button>`).join('')}
      </div>
    </div>

    <div class="cw-side-sec cw-info">
      <div class="cw-side-lbl">How answers work</div>
      <ol class="chat-steps">
        <li><b>1</b><span>Searches published Central scheme records (typo-tolerant).</span></li>
        <li><b>2</b><span>Checks your saved profile automatically when logged in.</span></li>
        <li><b>3</b><span>Links come strictly from our verified database records.</span></li>
      </ol>
      <p class="chat-side-note">Rules decide eligibility — the assistant only explains results in plain language.</p>
    </div>

    <div class="cw-side-foot">
      <a href="schemes.html">Browse all schemes →</a>
      <a href="eligibility.html">Eligibility checker →</a>
    </div>
  </aside>

  <section class="cw-main" aria-label="Scheme assistant conversation">
    <header class="cw-head">
      <div class="cw-head-left">
        <span class="cw-dot" aria-hidden="true"></span>
        <div>
          <h1 class="cw-title">Scheme assistant</h1>
          <p class="cw-sub">Hindi · English · Hinglish · Grounded in scheme records</p>
        </div>
      </div>
      <div class="cw-head-actions">
        <button type="button" class="btn o sm cw-mob-new" id="clr-mob">New chat</button>
        <a class="btn o sm" href="index.html">Home</a>
      </div>
    </header>

    <div class="cw-msgs" id="msgs" aria-live="polite">
      <div class="cw-stream" id="cw-stream">${Chat.html()}</div>
    </div>

    <div class="cw-bottom">
      <div class="cw-bottom-in">
        <div class="cw-suggest" aria-label="Suggested questions">
          ${Chat.suggestions.map(x=>`<button type="button" class="chat-sug-btn" data-q="${esc(x)}">${esc(x)}</button>`).join('')}
        </div>
        <form class="cw-compose" id="cf">
          <input name="t" placeholder="Ask about a scheme in Hindi, English or Hinglish..." autocomplete="off" maxlength="500" aria-label="Your question">
          <button type="submit" class="btn cw-send" id="csend" aria-label="Send message">${sendSvg}<span>Send</span></button>
        </form>
        <p class="cw-hint">Initial information only. Always confirm eligibility and deadlines on the official government website.</p>
      </div>
    </div>
  </section>
</div>`);

  const msgs=$('#msgs'),stream=$('#cw-stream'),send=$('#csend'),input=$('#cf input');
  const draw=(smooth=true)=>{
    if(stream) stream.innerHTML=Chat.html();
    if(send) send.disabled=Chat.pending;
    if(msgs){
      if(smooth) msgs.scrollTo({top:msgs.scrollHeight,behavior:'smooth'});
      else msgs.scrollTop=msgs.scrollHeight;
    }
    I18n.apply();
  };
  Chat.onUpdate=()=>draw(true);
  const ask=t=>{const v=t.trim();if(!v||Chat.pending)return;Chat.ask(v)};
  const reset=()=>{Chat.clear();draw(false);input&&input.focus()};

  $('#cf').addEventListener('submit',e=>{
    e.preventDefault();
    const v=input.value;
    if(!v.trim()||Chat.pending)return;
    input.value='';
    ask(v);
  });
  document.addEventListener('click',e=>{
    const q=e.target.closest('[data-q]');
    if(q){ask(q.dataset.q);input&&input.focus();return}
    if(e.target.closest('#clr')||e.target.closest('#clr-mob')) reset();
  });
  draw(false);
});
