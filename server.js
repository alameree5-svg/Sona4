
const express=require('express'),session=require('express-session'),SQLiteStore=require('connect-sqlite3')(session),bodyParser=require('body-parser'),bcrypt=require('bcrypt'),path=require('path');
const {run,get,all,DATA_DIR}=require('./src/db');
const app=express(),PORT=process.env.PORT||3000;

app.set('view engine','ejs'); app.set('views',path.join(__dirname,'views'));
app.use(express.static(path.join(__dirname,'public')));
app.use(bodyParser.urlencoded({extended:true}));
app.use(session({store:new SQLiteStore({ db:'sessions.sqlite', dir: DATA_DIR }), secret: process.env.SESSION_SECRET||'sona-secret', resave:false, saveUninitialized:false}));

// bootstrap tables (empty but ready)
(async()=>{
  await run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password_hash TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT, amount REAL)`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_temp (id INTEGER PRIMARY KEY AUTOINCREMENT, contract_no TEXT, party2_employee_name TEXT, date_to TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_perm (id INTEGER PRIMARY KEY AUTOINCREMENT, contract_no TEXT, sponsor_name TEXT, employee_name TEXT, date_to TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_trial (id INTEGER PRIMARY KEY AUTOINCREMENT, contract_no TEXT, sponsor_name TEXT, worker_name TEXT, date_to TEXT, created_at TEXT DEFAULT (datetime('now')))`);
  const admin=await get("SELECT id FROM users WHERE username='sona'"); if(!admin){ const h=await bcrypt.hash('sona',10); await run("INSERT INTO users(username,password_hash) VALUES(?,?)",['sona',h]); }
})();

function requireAuth(req,res,next){ if(!req.session.user) return res.redirect('/login'); next(); }

app.get('/login',(req,res)=> res.render('auth/login',{error:null}));
app.post('/login', async (req,res)=>{
  const {username,password} = req.body;
  const u = await get("SELECT * FROM users WHERE username=?",[username]);
  if(!u) return res.render('auth/login',{error:'بيانات الدخول غير صحيحة'});
  const ok = await bcrypt.compare(password,u.password_hash);
  if(!ok) return res.render('auth/login',{error:'بيانات الدخول غير صحيحة'});
  req.session.user={id:u.id,username:u.username}; res.redirect('/');
});
app.get('/logout',(req,res)=> req.session.destroy(()=>res.redirect('/login')));

app.get('/', requireAuth, async (req,res)=>{
  const paymentsToday= await get("SELECT COUNT(*) c, IFNULL(SUM(amount),0) t FROM payments WHERE date(date)=date('now')") || {c:0,t:0};
  const tempToday    = await get("SELECT COUNT(*) c FROM contracts_temp  WHERE date(created_at)=date('now')") || {c:0};
  const permToday    = await get("SELECT COUNT(*) c FROM contracts_perm  WHERE date(created_at)=date('now')") || {c:0};
  const trialToday   = await get("SELECT COUNT(*) c FROM contracts_trial WHERE date(created_at)=date('now')") || {c:0};
  const nearing=[];
  const tmp=await all("SELECT id,contract_no,party2_employee_name name,date_to FROM contracts_temp  WHERE date_to IS NOT NULL AND date(date_to) <= date('now','+7 day')");
  const prm=await all("SELECT id,contract_no,employee_name name,date_to FROM contracts_perm  WHERE date_to IS NOT NULL AND date(date_to) <= date('now','+7 day')");
  const trl=await all("SELECT id,contract_no,worker_name   name,date_to FROM contracts_trial WHERE date_to IS NOT NULL AND date(date_to) <= date('now','+7 day')");
  tmp.forEach(r=>nearing.push({...r,type:'TMP'})); prm.forEach(r=>nearing.push({...r,type:'PRM'})); trl.forEach(r=>nearing.push({...r,type:'TRL'}));
  res.render('dashboard',{paymentsToday,tempToday,permToday,trialToday,nearing});
});

// simple routes (empty pages)
app.get('/contracts/temp',  requireAuth, (req,res)=> res.render('contracts_temp'));
app.get('/contracts/perm',  requireAuth, (req,res)=> res.render('contracts_perm'));
app.get('/contracts/trial', requireAuth, (req,res)=> res.render('contracts_trial'));
app.get('/payments',        requireAuth, (req,res)=> res.render('payments'));
app.get('/reports/contracts',requireAuth, async (req,res)=>{
  const q=(req.query.q||'').trim(); const results=[]; // empty search placeholder
  res.render('reports_contracts',{results});
});
app.get('/settings',        requireAuth, (req,res)=> res.render('settings', {brand:'سونا للتوظيف - العين', vat_rate:'5'}));

app.listen(PORT,()=>console.log('Sona v4 Dashboard running http://localhost:'+PORT));
