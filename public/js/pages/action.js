// action.js: custom Firebase email action handler (/auth/action?mode=...&oobCode=...).
// Handles verifyEmail, resetPassword and recoverEmail in the site's own design.

const FB_VER='10.14.1';
const CHECK_SVG='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M4 10.5l4 4 8-8.5"/></svg>';
const ERR_MSG={
  'auth/expired-action-code':'This link has expired. Please request a new email and try again.',
  'auth/invalid-action-code':'This link is invalid or has already been used.',
  'auth/user-disabled':'This account is currently disabled.',
  'auth/user-not-found':'No account was found for this link.',
  'auth/weak-password':'Password is too weak. Use at least 8 characters with a letter and a number.',
  'auth/network-request-failed':'Network error. Check your internet connection and try again.'
};
const validPassword=p=>typeof p==='string'&&p.length>=8&&p.length<=128&&/[A-Za-z]/.test(p)&&/\d/.test(p);
const errText=e=>ERR_MSG[e&&e.code]||(e&&e.message)||'Something went wrong. Please request a new link.';

const shell=inner=>`<div class="auth-shell">
  <aside class="auth-aside">
    <div class="auth-aside-top">
      <a class="auth-brand" href="/index.html" aria-label="Go to ${SITE.name} home">
        <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" fill="rgba(255,255,255,.16)"/><path d="M8 9h20v3H8zM8 15h12v3H8z" fill="#fff" opacity=".6"/><path d="M10 25l5 5 11-13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="square"/></svg>
        <span><b>${SITE.name}</b><small>${SITE.nameHi}</small></span>
      </a>
      <span class="auth-eyebrow">ACCOUNT SECURITY</span>
      <h2 class="auth-aside-title">Welcome back to your scheme discovery dashboard.</h2>
      <ul class="auth-points">
        <li><span class="auth-pt-ic">${CHECK_SVG}</span><div><b>Verified accounts</b><span>Email verification protects your saved schemes and history.</span></div></li>
        <li><span class="auth-pt-ic">${CHECK_SVG}</span><div><b>One-time links</b><span>Every verification and password reset link expires automatically.</span></div></li>
        <li><span class="auth-pt-ic">${CHECK_SVG}</span><div><b>Minimal data stored</b><span>We never ask for Aadhaar numbers, bank accounts or documents.</span></div></li>
      </ul>
    </div>
    <p class="auth-aside-foot">Free to use. Always verify final eligibility on the official government website.</p>
  </aside>
  <section class="auth-panel"><div class="auth-form-wrap">${inner}</div></section>
</div>`;

const stateCard=({badge,badgeCls='auth-badge-ok',title,body,notice='',noticeCls='ok',ctaHref='/login.html',ctaText='Go to login',secondary=''})=>
  shell(`<span class="${badgeCls}">${esc(badge)}</span>
    <h1 class="auth-title">${esc(title)}</h1>
    <p class="muted auth-sub">${body}</p>
    ${notice?`<div class="auth-notice ${noticeCls}">${esc(notice)}</div>`:''}
    <div class="stack" style="gap:10px;margin-top:var(--s4)">
      <a class="btn full auth-submit" href="${ctaHref}">${esc(ctaText)}</a>
      ${secondary}
    </div>`);

const pwField=(label,name,placeholder)=>
  `<div class="field"><label for="f-${name}">${label}</label><div class="pw-wrap"><input id="f-${name}" name="${name}" type="password" required minlength="8" autocomplete="new-password" placeholder="${placeholder}"><button type="button" class="pw-toggle" data-pw="f-${name}" aria-label="Show password">Show</button></div></div>`;

const bindPwToggles=root=>{
  $$('[data-pw]',root).forEach(btn=>btn.addEventListener('click',()=>{
    const input=$('#'+btn.dataset.pw);if(!input)return;
    const show=input.type==='password';
    input.type=show?'text':'password';
    btn.textContent=show?'Hide':'Show';
    btn.setAttribute('aria-label',show?'Hide password':'Show password');
  }));
};

async function loadFirebase(){
  const [{initializeApp},authMod]=await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`)
  ]);
  const app=initializeApp(S.firebase);
  return {auth:authMod.getAuth(app),...authMod};
}

function renderResetRequest(){
  mount(shell(`<span class="auth-badge-ok">Password reset</span>
    <h1 class="auth-title">Reset your password</h1>
    <p class="muted auth-sub">Enter your email address and we will send you a one-time link to set a new password.</p>
    <form id="reqf">
      ${field('Email address','email','email','','required autocomplete="email" placeholder="you@example.com"')}
      <div class="err" id="err" role="alert"></div>
      <div class="auth-notice ok" id="ok" hidden></div>
      <button class="btn full auth-submit" id="reqbtn">Send reset link</button>
    </form>
    <p class="small auth-foot"><a href="/login.html">← Back to login</a></p>`));
  $('#reqf').addEventListener('submit',async e=>{
    e.preventDefault();
    const email=String(new FormData(e.target).get('email')||'').trim();
    const errEl=$('#err'),okEl=$('#ok'),btn=$('#reqbtn');
    errEl.textContent='';okEl.hidden=true;
    btn.disabled=true;btn.textContent='Sending link...';
    try{
      const fb=await loadFirebase();
      await fb.sendPasswordResetEmail(fb.auth,email);
      okEl.textContent='If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.';
      okEl.hidden=false;
    }catch(err){
      if(err&&err.code==='auth/user-not-found'){
        okEl.textContent='If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.';
        okEl.hidden=false;
      }else{
        errEl.textContent=errText(err);
      }
    }finally{
      btn.disabled=false;btn.textContent='Send reset link';
    }
  });
}

onReady(async()=>{
  const isResetPath=/^\/(auth\/reset|reset-password)\/?$/.test(location.pathname);
  const mode=Q.get('mode')||(isResetPath?'resetPassword':'');
  const code=Q.get('oobCode')||'';

  if(!S.firebase){
    mount(stateCard({badge:'Not configured',badgeCls:'auth-badge-err',title:'Service unavailable',body:'Firebase authentication is not configured on this server yet.',noticeCls:'info'}));
    return;
  }
  if(!code){
    if(isResetPath||mode==='resetPassword'){renderResetRequest();return}
    mount(stateCard({badge:'Invalid link',badgeCls:'auth-badge-err',title:'Link is incomplete',body:'Please open the full link directly from your email inbox.',secondary:'<a class="btn o full" href="/index.html">Back to home</a>'}));
    return;
  }

  mount(shell(`<span class="auth-badge-ok">Please wait</span><h1 class="auth-title">Checking your link...</h1><p class="muted auth-sub">This only takes a moment.</p>`));

  let fb;
  try{fb=await loadFirebase()}
  catch(e){
    mount(stateCard({badge:'Error',badgeCls:'auth-badge-err',title:'Could not connect',body:esc(errText(e))}));
    return;
  }

  if(mode==='verifyEmail'){
    try{
      await fb.applyActionCode(fb.auth,code);
      mount(stateCard({
        badge:'Verified',
        title:'Email verified',
        body:'Your email address has been confirmed successfully. You can now log in to your account.',
        notice:'Use the same email and password (or Google) to sign in.',
        ctaHref:'/login.html',
        ctaText:'Continue to login'
      }));
    }catch(e){
      mount(stateCard({
        badge:'Link expired',
        badgeCls:'auth-badge-err',
        title:'Verification failed',
        body:esc(errText(e)),
        notice:'If you already clicked this link before, your email may already be verified — try logging in.',
        noticeCls:'info',
        ctaHref:'/login.html',
        ctaText:'Go to login'
      }));
    }
    return;
  }

  if(mode==='resetPassword'){
    let email='';
    try{email=await fb.verifyPasswordResetCode(fb.auth,code)}
    catch(e){
      mount(stateCard({
        badge:'Link expired',
        badgeCls:'auth-badge-err',
        title:'Reset link is not valid',
        body:esc(errText(e)),
        ctaHref:'/auth/reset',
        ctaText:'Request a new reset link'
      }));
      return;
    }

    mount(shell(`<span class="auth-badge-ok">Password reset</span>
      <h1 class="auth-title">Set a new password</h1>
      <p class="muted auth-sub">Choose a strong new password for <strong>${esc(email)}</strong>.</p>
      <form id="rf">
        ${pwField('New password','password','Enter new password')}
        <ul class="pw-rules" id="pw-rules" aria-live="polite">
          <li data-r="len">8+ characters</li>
          <li data-r="let">One letter</li>
          <li data-r="num">One number</li>
        </ul>
        ${pwField('Confirm new password','confirm','Re-enter new password')}
        <div class="err" id="err" role="alert"></div>
        <button class="btn full auth-submit" id="sbtn">Update password</button>
      </form>
      <p class="small auth-foot"><a href="/login.html">← Back to login</a></p>`));

    bindPwToggles($('#app'));
    const pwInput=$('#f-password'),rules=$('#pw-rules');
    pwInput.addEventListener('input',()=>{
      const v=pwInput.value;
      $('[data-r="len"]',rules).classList.toggle('ok',v.length>=8);
      $('[data-r="let"]',rules).classList.toggle('ok',/[A-Za-z]/.test(v));
      $('[data-r="num"]',rules).classList.toggle('ok',/\d/.test(v));
    });

    $('#rf').addEventListener('submit',async e=>{
      e.preventDefault();
      const D=Object.fromEntries(new FormData(e.target));
      const errEl=$('#err'),btn=$('#sbtn');
      errEl.textContent='';
      if(!validPassword(D.password)){
        errEl.textContent='Password must be at least 8 characters and contain both a letter and a number.';
        return;
      }
      if(D.password!==D.confirm){
        errEl.textContent='Passwords do not match.';
        return;
      }
      btn.disabled=true;btn.textContent='Updating password...';
      try{
        await fb.confirmPasswordReset(fb.auth,code,D.password);
        mount(stateCard({
          badge:'Updated',
          title:'Password changed',
          body:'Your password has been updated successfully. You can now sign in with your new password.',
          ctaHref:'/login.html',
          ctaText:'Go to login'
        }));
      }catch(err){
        errEl.textContent=errText(err);
        btn.disabled=false;btn.textContent='Update password';
      }
    });
    return;
  }

  if(mode==='recoverEmail'){
    try{
      const info=await fb.checkActionCode(fb.auth,code);
      await fb.applyActionCode(fb.auth,code);
      const restored=info.data&&info.data.email?info.data.email:'your original email';
      mount(stateCard({
        badge:'Recovered',
        title:'Email address restored',
        body:`Your account email has been restored to <strong>${esc(restored)}</strong>.`,
        notice:'We recommend changing your password immediately if you did not request that change.',
        noticeCls:'info',
        ctaHref:'/login.html',
        ctaText:'Go to login'
      }));
    }catch(e){
      mount(stateCard({badge:'Link expired',badgeCls:'auth-badge-err',title:'Recovery failed',body:esc(errText(e))}));
    }
    return;
  }

  mount(stateCard({badge:'Unknown action',badgeCls:'auth-badge-err',title:'Unsupported link',body:'This email action is not supported. Please return to login and try again.'}));
});
