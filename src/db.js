
const sqlite3=require('sqlite3').verbose();
const path=require('path'); const fs=require('fs');
const DATA_DIR=process.env.DATA_DIR||path.join(__dirname,'..','storage');
if(!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR,{recursive:true});
const DB_FILE = path.join(DATA_DIR,'data.db');
const db= new sqlite3.Database(DB_FILE);
const run=(s,p=[])=>new Promise((res,rej)=>db.run(s,p,function(e){e?rej(e):res(this)}));
const get=(s,p=[])=>new Promise((res,rej)=>db.get(s,p,(e,r)=>e?rej(e):res(r)));
const all=(s,p=[])=>new Promise((res,rej)=>db.all(s,p,(e,r)=>e?rej(e):res(r)));
module.exports={db,run,get,all,DATA_DIR};
