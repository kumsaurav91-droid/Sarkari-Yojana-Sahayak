// auth.js: login and register pages (Firebase Email/Password + Google Sign-In, with MongoDB fallback for local/admin accounts).
// One script serves several pages. <body data-page="..."> decides which function runs.

const FB_VER='10.14.1';
const FB_ERR={
  'auth/popup-closed-by-user':'Google sign-in popup was closed before completing.',
  'auth/cancelled-popup-request':'Google sign-in was cancelled. Please try again.',
  'auth/popup-blocked':'Popup was blocked by your browser. Please allow popups and try again.',
  'auth/unauthorized-domain':'This domain is not authorized in Firebase Console (Authentication → Settings → Authorized domains).',
  'auth/operation-not-allowed':'This sign-in method is not enabled in Firebase Console (Authentication → Sign-in method).',
  'auth/invalid-api-key':'Firebase API key is invalid. Check FIREBASE_API_KEY in .env.',
  'auth/email-already-in-use':'This email is already registered. Try logging in or resetting your password.',
  'auth/invalid-email':'Please enter a valid email address.',
  'auth/weak-password':'Password is too weak. Use at least 8 characters with a letter and a number.',
  'auth/invalid-credential':'Invalid email or password.',
  'auth/user-not-found':'Invalid email or password.',
  'auth/wrong-password':'Invalid email or password.',
  'auth/too-many-requests':'Too many attempts. Please wait a few minutes and try again.',
  'auth/user-disabled':'This account is currently disabled.',
  'auth/network-request-failed':'Network error. Check your internet connection and try again.'
};
const G_ICON='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.3C.5 8.2 0 10.1 0 12s.5 3.8 1.3 5.4l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>';

let fbReady=null;
const loadFirebase=()=>{
  if(!fbReady) fbReady=(async()=>{
    const [{initializeApp},authMod]=await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`)
    ]);
    const app=initializeApp(S.firebase);
    return {auth:authMod.getAuth(app),...authMod};
  })();
  return fbReady;
};

const safeNext=next=>next&&/^[a-z-]+\.html(\?[a-z0-9=&_-]*)?$/i.test(next)?next:'';
const afterLoginDest=(user,next,isNew)=>safeNext(next)||(user.role==='admin'?'admin.html':isNew?'account.html?tab=profile':'account.html');
const ensureAdminIfNeeded=async(r,admin)=>{
  if(admin&&r.user.role!=='admin'){
    API.csrf=r.csrf;
    try{await API.post('/api/auth/logout')}catch(e){}
    throw new Error('This account does not have administrator access.');
  }
};
const fbMsg=err=>FB_ERR[err&&err.code]||(err&&err.message)||'Something went wrong. Please try again.';

const pwField=(label,name,attrs='',rightHtml='')=>
  `<div class="field"><div class="field-top"><label for="f-${name}">${label}</label>${rightHtml}</div><div class="pw-wrap"><input id="f-${name}" name="${name}" type="password" ${attrs}><button type="button" class="pw-toggle" data-pw="f-${name}" aria-label="Show password">Show</button></div></div>`;

const bindPwToggles=root=>{
  $$('[data-pw]',root).forEach(btn=>btn.addEventListener('click',()=>{
    const input=$('#'+btn.dataset.pw);if(!input)return;
    const show=input.type==='password';
    input.type=show?'text':'password';
    btn.textContent=show?'Hide':'Show';
    btn.setAttribute('aria-label',show?'Hide password':'Show password');
  }));
};

const CHECK_SVG='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M4 10.5l4 4 8-8.5"/></svg>';
const authShell=(mode,inner)=>{
  const isAdmin=mode==='admin';
  const eyebrow=isAdmin?'ADMINISTRATION PORTAL':'CITIZEN PORTAL';
  const heading=isAdmin
    ? 'Manage and verify government scheme records.'
    : mode==='register'
      ? 'Check eligibility in minutes, save schemes for later.'
      : 'Welcome back to your scheme discovery dashboard.';
  const points=isAdmin
    ? [
        ['Verification workflow','Review deadlines, sources and scheme criteria before publishing.'],
        ['Audit history','Every edit and verification status change is logged permanently.'],
        ['Access control','Restricted strictly to authorized administrator accounts.']
      ]
    : [
        ['Explainable rule engine','Eligibility is evaluated transparently from official criteria.'],
        ['Personalized shortlist','Save schemes, view upcoming deadlines and revisit past checks.'],
        ['Minimal data stored','We never ask for Aadhaar numbers, bank accounts or documents.']
      ];
  return `<div class="auth-shell${isAdmin?' is-admin':''}">
    <aside class="auth-aside">
      <div class="auth-aside-top">
        <a class="auth-brand" href="index.html" aria-label="Go to ${SITE.name} home">
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" fill="rgba(255,255,255,.16)"/><path d="M8 9h20v3H8zM8 15h12v3H8z" fill="#fff" opacity=".6"/><path d="M10 25l5 5 11-13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="square"/></svg>
          <span><b>${SITE.name}</b><small>${SITE.nameHi}</small></span>
        </a>
        <span class="auth-eyebrow">${eyebrow}</span>
        <h2 class="auth-aside-title">${heading}</h2>
        <ul class="auth-points">
          ${points.map(p=>`<li><span class="auth-pt-ic">${CHECK_SVG}</span><div><b>${p[0]}</b><span>${p[1]}</span></div></li>`).join('')}
        </ul>
      </div>
      <p class="auth-aside-foot">${isAdmin?'All actions are tied to your authenticated admin session.':'Free to use. Always verify final eligibility on the official government website.'}</p>
    </aside>
    <section class="auth-panel"><div class="auth-form-wrap">${inner}</div></section>
  </div>`;
};
const authTabs=active=>`<div class="auth-tabs" role="tablist" aria-label="Authentication">
  <a href="login.html" class="auth-tab${active==='login'?' on':''}"${active==='login'?' aria-current="page"':''}>Login</a>
  <a href="register.html" class="auth-tab${active==='register'?' on':''}"${active==='register'?' aria-current="page"':''}>Create account</a>
</div>`;

const googleBlock=()=>S.firebase
  ? `<button type="button" id="gbtn" class="btn o full google-btn">${G_ICON} Continue with Google</button><div class="auth-sep"><span>or continue with email</span></div>`
  : `<button type="button" class="btn o full google-btn" disabled>${G_ICON} Continue with Google</button><p class="muted xs" style="margin:6px 0 0">Google sign-in is disabled until Firebase keys are set in <code>.env</code>.</p><div class="auth-sep"><span>or continue with email</span></div>`;

const setBusy=(btn,busy,label,idle)=>{
  if(!btn)return;
  btn.disabled=busy;
  btn.textContent=busy?label:idle;
};

const bindGoogle=(next,fallbackNew,admin=false)=>{
  const btn=$('#gbtn');if(!btn)return;
  btn.addEventListener('click',async()=>{
    const errEl=$('#err'),okEl=$('#ok');errEl.textContent='';if(okEl)okEl.hidden=true;
    setBusy(btn,true,'Connecting to Google...','Continue with Google');
    try{
      const {auth,GoogleAuthProvider,signInWithPopup,signOut}=await loadFirebase();
      const provider=new GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      const cred=await signInWithPopup(auth,provider);
      const idToken=await cred.user.getIdToken();
      await signOut(auth).catch(()=>{});
      const r=await API.post('/api/auth/firebase',{idToken,adminOnly:Boolean(admin)});
      await ensureAdminIfNeeded(r,admin);
      API.csrf=r.csrf;
      go(afterLoginDest(r.user,next,r.isNew||fallbackNew));
    }catch(err){
      errEl.textContent=fbMsg(err);
      btn.disabled=false;
      btn.innerHTML=`${G_ICON} Continue with Google`;
    }
  });
};

const validPassword=p=>typeof p==='string'&&p.length>=8&&p.length<=128&&/[A-Za-z]/.test(p)&&/\d/.test(p);

const renderVerifyCard=(email,onResend)=>{
  mount(authShell('register',`<div class="auth-state">
    <span class="auth-badge-ok">Email sent</span>
    <h1 class="auth-title">Verify your email</h1>
    <p class="muted auth-sub">We sent a verification link to <strong>${esc(email)}</strong>. Open that link to activate your account, then log in.</p>
    <div class="auth-notice ok">Check your spam or promotions folder if you do not see the email within a minute.</div>
    <div class="err" id="err" role="alert"></div>
    <div class="auth-notice ok" id="resent" hidden>Verification email sent again.</div>
    <div class="stack" style="gap:10px;margin-top:var(--s4)">
      <a class="btn full" href="login.html">Go to login</a>
      <button type="button" class="btn o full" id="resend-btn">Resend verification email</button>
    </div>
  </div>`));
  const rb=$('#resend-btn');
  if(rb&&onResend){
    rb.addEventListener('click',async()=>{
      $('#err').textContent='';$('#resent').hidden=true;
      setBusy(rb,true,'Sending...','Resend verification email');
      try{await onResend();$('#resent').hidden=false}
      catch(e){$('#err').textContent=fbMsg(e)}
      finally{setBusy(rb,false,'Sending...','Resend verification email')}
    });
  }else if(rb){rb.hidden=true}
};

const renderForgotView=(prefillEmail,backFn,isAdmin=false)=>{
  mount(authShell(isAdmin?'admin':'login',`
    <h1 class="auth-title">Reset password</h1>
    <p class="muted auth-sub">Enter your email address and we will send you a link to set a new password.</p>
    <form id="ff">
      ${field('Email address','email','email',prefillEmail||'','required autocomplete="email" placeholder="you@example.com"')}
      <div class="err" id="err" role="alert"></div>
      <div class="auth-notice ok" id="ok" hidden></div>
      <button class="btn full" id="fbtn">Send reset link</button>
    </form>
    <p class="small auth-foot"><button type="button" class="link" id="back-login">← Back to login</button></p>
  `));
  $('#back-login').addEventListener('click',backFn);
  $('#ff').addEventListener('submit',async e=>{
    e.preventDefault();
    const email=String(new FormData(e.target).get('email')||'').trim();
    const errEl=$('#err'),okEl=$('#ok'),btn=$('#fbtn');
    errEl.textContent='';okEl.hidden=true;
    setBusy(btn,true,'Sending link...','Send reset link');
    try{
      const {auth,sendPasswordResetEmail}=await loadFirebase();
      await sendPasswordResetEmail(auth,email);
      okEl.textContent='If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.';
      okEl.hidden=false;
    }catch(err){
      if(err&&err.code==='auth/user-not-found'){
        okEl.textContent='If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.';
        okEl.hidden=false;
      }else{
        errEl.textContent=fbMsg(err);
      }
    }finally{
      setBusy(btn,false,'Sending link...','Send reset link');
    }
  });
};

// ======================================================================
// login page
// ======================================================================
const login=()=>{
  const admin=Q.get('admin'),next=Q.get('next');
  if(me()){go(safeNext(next)||(me().role==='admin'?'admin.html':'account.html'));return}
  const canForgot=Boolean(S.firebase);
  mount(authShell(admin?'admin':'login',`
    ${admin?'<span class="auth-role-tag">Restricted access</span>':authTabs('login')}
    <h1 class="auth-title">${admin?'Admin sign in':'Sign in'}</h1>
    <p class="muted auth-sub">${admin?'Only authorized administrator accounts can access the admin panel.':'Access your saved schemes, checks and recommendations.'}</p>
    ${admin?'':googleBlock()}
    <form id="lf">
      ${field('Email address','email','email','','required autocomplete="email" placeholder="you@example.com"')}
      ${pwField('Password','password','required autocomplete="current-password" placeholder="Enter your password"',canForgot?'<button type="button" class="link xs" id="forgot-link">Forgot password?</button>':'')}
      <div class="err" id="err" role="alert"></div>
      <div class="auth-notice info" id="verify-box" hidden>
        <span>Please verify your email address before logging in.</span>
        <button type="button" class="link xs" id="resend-inline">Resend verification email</button>
      </div>
      <button class="btn full auth-submit" id="lbtn">${admin?'Sign in to Admin':'Sign in'}</button>
    </form>
    <p class="small auth-foot">${admin?'<a href="login.html">← Back to citizen login</a>':'Need an account? <a href="register.html">Create one for free</a>'}</p>
  `));
  bindPwToggles($('#app'));
  if(!admin) bindGoogle(next,false,false);

  const forgot=$('#forgot-link');
  if(forgot) forgot.addEventListener('click',()=>renderForgotView($('#lf input[name="email"]').value,login,Boolean(admin)));

  let resendAction=null;
  const resendBtn=$('#resend-inline');
  if(resendBtn) resendBtn.addEventListener('click',async()=>{
    if(!resendAction)return;
    resendBtn.disabled=true;resendBtn.textContent='Sending...';
    try{await resendAction();$('#err').textContent='';$('#verify-box span').textContent='Verification email sent. Check your inbox, then log in.'}
    catch(e){$('#err').textContent=fbMsg(e)}
    finally{resendBtn.disabled=false;resendBtn.textContent='Resend verification email'}
  });

  const idleLabel=admin?'Sign in to Admin':'Sign in';
  $('#lf').addEventListener('submit',async e=>{
    e.preventDefault();
    const D=Object.fromEntries(new FormData(e.target));
    const errEl=$('#err'),vbox=$('#verify-box'),btn=$('#lbtn');
    errEl.textContent='';vbox.hidden=true;resendAction=null;
    setBusy(btn,true,'Logging in...',idleLabel);
    try{
      if(S.firebase){
        const fb=await loadFirebase();
        try{
          const cred=await fb.signInWithEmailAndPassword(fb.auth,D.email.trim(),D.password);
          if(!cred.user.emailVerified){
            const em=D.email.trim(),pw=D.password;
            resendAction=async()=>{
              const c2=await fb.signInWithEmailAndPassword(fb.auth,em,pw);
              await fb.sendEmailVerification(c2.user);
              await fb.signOut(fb.auth).catch(()=>{});
            };
            await fb.signOut(fb.auth).catch(()=>{});
            vbox.hidden=false;
            return;
          }
          const idToken=await cred.user.getIdToken();
          await fb.signOut(fb.auth).catch(()=>{});
          const r=await API.post('/api/auth/firebase',{idToken,adminOnly:Boolean(admin)});
          await ensureAdminIfNeeded(r,Boolean(admin));
          API.csrf=r.csrf;
          go(afterLoginDest(r.user,next,r.isNew));
          return;
        }catch(fbErr){
          // Allow existing local MongoDB accounts (demo/admin/seeded users) to sign in seamlessly.
          const fallback=['auth/invalid-credential','auth/user-not-found','auth/wrong-password','auth/operation-not-allowed'];
          if(!fallback.includes(fbErr&&fbErr.code)) throw fbErr;
        }
      }
      const r=await API.post('/api/auth/login',{email:D.email,password:D.password,adminOnly:Boolean(admin)});
      await ensureAdminIfNeeded(r,Boolean(admin));
      API.csrf=r.csrf;
      go(afterLoginDest(r.user,next,false));
    }catch(err){
      errEl.textContent=fbMsg(err);
    }finally{
      setBusy(btn,false,'Logging in...',idleLabel);
    }
  });
};

// ======================================================================
// register page
// ======================================================================
const register=()=>{
  if(me()){go('account.html');return}
  mount(authShell('register',`
    ${authTabs('register')}
    <h1 class="auth-title">Create account</h1>
    <p class="muted auth-sub">Free forever. We collect only the details needed for eligibility checks.</p>
    ${googleBlock()}
    <form id="rf">
      ${field('Full name','name','text','','required maxlength="100" autocomplete="name" placeholder="Enter your full name"')}
      ${field('Email address','email','email','','required autocomplete="email" placeholder="you@example.com"')}
      ${pwField('Password','password','required minlength="8" autocomplete="new-password" placeholder="Create a strong password"')}
      <ul class="pw-rules" id="pw-rules" aria-live="polite">
        <li data-r="len">8+ characters</li>
        <li data-r="let">One letter</li>
        <li data-r="num">One number</li>
      </ul>
      <label class="check auth-check"><input type="checkbox" name="tc" required> <span>I agree to the <a href="terms.html" target="_blank">Terms and Conditions</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</span></label>
      <div class="err" id="err" role="alert"></div>
      <button class="btn full auth-submit" id="rbtn">Create account</button>
    </form>
    <p class="small auth-foot">Already have an account? <a href="login.html">Sign in</a></p>
  `));
  bindPwToggles($('#app'));
  bindGoogle(null,true);

  const pwInput=$('#f-password'),rules=$('#pw-rules');
  if(pwInput&&rules){
    pwInput.addEventListener('input',()=>{
      const val=pwInput.value;
      $('[data-r="len"]',rules).classList.toggle('ok',val.length>=8);
      $('[data-r="let"]',rules).classList.toggle('ok',/[A-Za-z]/.test(val));
      $('[data-r="num"]',rules).classList.toggle('ok',/\d/.test(val));
    });
  }

  $('#rf').addEventListener('submit',async e=>{
    e.preventDefault();
    const D=Object.fromEntries(new FormData(e.target));
    const errEl=$('#err'),btn=$('#rbtn');
    errEl.textContent='';
    if(!validPassword(D.password)){
      errEl.textContent='Password must be at least 8 characters and contain both a letter and a number.';
      return;
    }
    setBusy(btn,true,'Creating account...','Create account');
    try{
      if(S.firebase){
        const fb=await loadFirebase();
        const em=D.email.trim(),pw=D.password,name=D.name.trim();
        const cred=await fb.createUserWithEmailAndPassword(fb.auth,em,pw);
        await fb.updateProfile(cred.user,{displayName:name}).catch(()=>{});
        await fb.sendEmailVerification(cred.user);
        await fb.signOut(fb.auth).catch(()=>{});
        renderVerifyCard(em,async()=>{
          const c2=await fb.signInWithEmailAndPassword(fb.auth,em,pw);
          await fb.sendEmailVerification(c2.user);
          await fb.signOut(fb.auth).catch(()=>{});
        });
        return;
      }
      const r=await API.post('/api/auth/register',{name:D.name,email:D.email,password:D.password});
      API.csrf=r.csrf;
      go('account.html?tab=profile');
    }catch(err){
      errEl.textContent=fbMsg(err);
    }finally{
      setBusy(btn,false,'Creating account...','Create account');
    }
  });
};

const PAGES={'login':login,'register':register};
onReady(()=>PAGES[document.body.dataset.page]());
