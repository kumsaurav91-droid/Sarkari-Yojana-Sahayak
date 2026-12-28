// core.js: shared data and helpers for every page: constants (labels, dropdown lists), the in-memory cache of server data, and the API client.

// ======================================================================
// constants: labels and vocabularies (keep in sync with src/lists.js; tests check this)
// ======================================================================
// @@constants-start
const CATS=['Education and scholarships','Employment and business','Financial inclusion and security','Women and health','Agriculture and housing'];
const OPT={
  state:['Andhra Pradesh','Bihar','Chhattisgarh','Delhi','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Odisha','Punjab','Rajasthan','Tamil Nadu','Telangana','Uttar Pradesh','Uttarakhand','West Bengal','Other'],
  educationLevel:['Class 8','Class 9 to 11','Class 12','Diploma','Undergraduate','Postgraduate','Not studying'],
  occupation:['Student','Job seeker','Self-employed','Farmer','Street vendor','Homemaker','Other'],
  gender:['Female','Male','Other'],
  areaType:['Rural','Urban'],
  rationCard:['Yes','No','Not sure'],
  socialCategory:['General','OBC','SC','ST','EWS','Prefer not to say'],
  disabilityStatus:['Yes','No','Prefer not to say'],
  target:['Student','Job seeker','Entrepreneur','Women','Farmer','Everyone']
};
const LBL={age:'Date of birth',state:'State',educationLevel:'Education level',occupation:'Occupation',gender:'Gender',annualFamilyIncome:'Annual family income',note:'Manual check'};
const RULE_KEYS=['age','state','educationLevel','occupation','annualFamilyIncome','gender','note'];
const ST={MATCHED:['ok','Matched'],NOT_MET:['no','Not met'],UNKNOWN:['info','Unknown']};
const OV={MATCHED:['ok','Criteria matched based on available information'],NOT_MET:['no','One or more criteria not met'],MORE_INFO:['info','More information required'],UNABLE:['na','Unable to assess: scheme rules incomplete or unverified']};
const OV_SHORT={MATCHED:'Criteria matched',NOT_MET:'Criteria not met',MORE_INFO:'More info needed',UNABLE:'Unable to assess'};
const LC={'Strong potential match':'ok','Potential match requiring additional information':'info','Lower-priority alternative':'na','Criteria not met':'no'};
const LC_TEXT={'Strong potential match':'All checked criteria matched and the record is verified and current.','Potential match requiring additional information':'Some details are missing, or the record still needs review.','Lower-priority alternative':'A related option with weaker relevance.','Criteria not met':'A known criterion does not match. Shown only on that scheme\'s result page.'};
// which profile questions a scheme needs (used only to build the question list)
const needKeys=s=>[...new Set(s.rules.filter(r=>r.op!=='NOTE').map(r=>r.k))];
// "Who is it for?" groups shown on the home page and used by the scheme filter (?g=)
const GROUPS=[
  {id:'student',title:'Students',sub:'Scholarships, education loans and training while you study.',desc:'Scholarships, education loans and training while you study.',icon:'cap',target:'Student',test:s=>(s.target||[]).includes('Student')},
  {id:'job',title:'Job seekers',sub:'Skill training and apprenticeships to get work-ready.',desc:'Skill training and apprenticeships to get work-ready.',icon:'bag',target:'Job seeker',test:s=>(s.target||[]).includes('Job seeker')},
  {id:'business',title:'Entrepreneurs',sub:'Loans and support to start or grow a business.',desc:'Loans and support to start or grow a business.',icon:'shop',target:'Entrepreneur',test:s=>(s.target||[]).includes('Entrepreneur')},
  {id:'farmer',title:'Farmers',sub:'Income support, crop insurance and easy credit.',desc:'Income support, crop insurance and easy credit.',icon:'plant',target:'Farmer',test:s=>(s.target||[]).includes('Farmer')},
  {id:'women',title:'Women',sub:'Savings, maternity and health support for women and girls.',desc:'Savings, maternity and health support for women and girls.',icon:'heart',target:'Women',test:s=>(s.target||[]).includes('Women')},
  {id:'senior',title:'Senior citizens',sub:'Pensions, social security and medical healthcare cover.',desc:'Pensions, social security and medical healthcare cover.',icon:'shield',test:s=>/Pension|Ayushman|Jeevan Jyoti|Suraksha Bima|senior/i.test(s.name+' '+(s.kw||''))},
  {id:'home',title:'Housing & solar',sub:'Pucca houses, rooftop solar panels and clean cooking gas.',desc:'Pucca houses, rooftop solar panels and clean cooking gas.',icon:'home',test:s=>/Awas|Surya Ghar|Ujjwala/i.test(s.name)},
  {id:'everyone',title:'Everyone',sub:'Banking, insurance, pension, health cover and housing.',desc:'Banking, insurance, pension, health cover and housing.',icon:'users',target:'Everyone',test:s=>(s.target||[]).includes('Everyone')}
];
const groupById=id=>{
  if(id==='health') return GROUPS.find(g=>g.id==='women')||GROUPS.find(g=>g.id==='senior');
  return GROUPS.find(g=>g.id===id);
};
// @@constants-end

// ======================================================================
// store: cache of what the server sent at page load, plus small helpers
// ======================================================================
const S={schemes:[],user:null,firebase:null,siteImages:{categories:{},banners:{}},elig:{},offline:false};
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const Q=new URLSearchParams(location.search);
const TODAY=new Date().toISOString().slice(0,10);
const me=()=>S.user;
const fmtDate=d=>d?new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'';
const daysLeft=s=>s.deadline?Math.ceil((new Date(s.deadline)-new Date(TODAY))/864e5):null;
const published=()=>S.schemes.filter(s=>s.pub);
const schemeById=id=>S.schemes.find(s=>String(s.id)===String(id));
const nextRev=s=>s.nextReview||null;
const overdue=s=>!!(s.nextReview&&s.nextReview<TODAY);
const go=url=>{location.href=url};

// ======================================================================
// api: talks to the Express backend and loads the page data once (bootstrap)
// ======================================================================
const API={
  csrf:'',
  async req(method,url,body){
    const r=await fetch(url,{method,credentials:'same-origin',headers:{'Content-Type':'application/json','x-csrf-token':this.csrf},body:body===undefined?undefined:JSON.stringify(body)});
    let d={};try{d=await r.json()}catch(e){}
    if(!r.ok){const e=new Error(d.error||'Something went wrong. Please try again.');e.status=r.status;throw e}
    return d;
  },
  get(u){return this.req('GET',u)},post(u,b={}){return this.req('POST',u,b)},put(u,b={}){return this.req('PUT',u,b)},del(u,b={}){return this.req('DELETE',u,b)},
  async boot(){
    try{const d=await this.req('GET','/api/bootstrap');this.csrf=d.csrf;S.schemes=d.schemes;S.user=d.user;S.firebase=d.firebase||null;S.siteImages=d.siteImages||{categories:{},banners:{}};S.elig=d.elig||{}}
    catch(e){S.offline=true}
  }
};
// Every page script runs inside onReady, after the server data has arrived.
const ready=API.boot();
const onReady=fn=>ready.then(()=>fn());
