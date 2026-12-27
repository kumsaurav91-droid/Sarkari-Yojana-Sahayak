// auth.js: login and register pages.
// One script serves several pages. <body data-page="..."> decides which function runs.

// ======================================================================
// login page
// ======================================================================
const login=()=>{
  const admin=Q.get('admin'),next=Q.get('next');
  if(me()){go(next&&/^[a-z-]+\.html/.test(next)?next:'account.html');return}
  mount(`<div class="card auth-card"><h1 style="font-size:26px">${admin?'Admin login':'Login'}</h1><p class="muted">Welcome back. Log in to see your saved schemes and history.</p>
<form id="lf">${field('Email','email','email','','required autocomplete="email"')}${field('Password','password','password','','required autocomplete="current-password"')}<div class="err" id="err" role="alert"></div><button class="btn full">Login</button></form>
<p class="small" style="margin:var(--s4) 0 0">No account? <a href="register.html">Register</a></p></div>`);
  $('#lf').addEventListener('submit',async e=>{e.preventDefault();const D=Object.fromEntries(new FormData(e.target));
    try{const r=await API.post('/api/auth/login',{email:D.email,password:D.password});API.csrf=r.csrf;
      go(next&&/^[a-z-]+\.html/.test(next)?next:r.user.role==='admin'?'admin.html':'account.html')}
    catch(err){$('#err').textContent=err.message}});
};

// ======================================================================
// register page
// ======================================================================
const register=()=>{
  if(me()){go('account.html');return}
  mount(`<div class="card auth-card"><h1 style="font-size:26px">Create account</h1><p class="muted">Free. We ask only for the minimum needed.</p>
<form id="rf">${field('Full name','name','text','','required maxlength="100" autocomplete="name"')}${field('Email','email','email','','required autocomplete="email"')}${field('Password','password','password','','required minlength="8" autocomplete="new-password"','At least 8 characters, with a letter and a number.')}
<label class="check"><input type="checkbox" name="tc" required> <span>I agree to the <a href="terms.html" target="_blank">Terms and Conditions</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.</span></label>
<div class="err" id="err" role="alert"></div><button class="btn full">Register</button></form>
<p class="small" style="margin:var(--s4) 0 0">Already registered? <a href="login.html">Login</a></p></div>`);
  $('#rf').addEventListener('submit',async e=>{e.preventDefault();const D=Object.fromEntries(new FormData(e.target));
    try{const r=await API.post('/api/auth/register',{name:D.name,email:D.email,password:D.password});API.csrf=r.csrf;go('account.html?tab=profile')}
    catch(err){$('#err').textContent=err.message}});
};

const PAGES={'login':login,'register':register};
onReady(()=>PAGES[document.body.dataset.page]());
