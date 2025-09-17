const express=require('express'); const fs=require('fs'); const path=require('path');
const app=express(); const PORT=process.env.PORT||3009; const ROOT=__dirname;
app.use(express.json({limit:'10mb'})); app.use(express.static(ROOT,{extensions:['html']}));
const LB=path.join(ROOT,'leaderboard.json'); if(!fs.existsSync(LB)) fs.writeFileSync(LB,'[]','utf-8');
app.get('/api/leaderboard',(req,res)=>{ const data=JSON.parse(fs.readFileSync(LB,'utf-8')); res.json(data); });
app.post('/api/score',(req,res)=>{ try{ const row=Object.assign({},req.body,{timestamp:req.body.timestamp||new Date().toISOString()}); const data=JSON.parse(fs.readFileSync(LB,'utf-8')); data.push(row); fs.writeFileSync(LB,JSON.stringify(data,null,2),'utf-8'); res.json({ok:true}); } catch(e){ res.status(500).json({ok:false,error:String(e)});} });

const ASSETS_DIR = path.join(ROOT,'assets'); if(!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR);
app.post('/api/upload_base64',(req,res)=>{ try{ const {slot,filename,dataURL}=req.body||{}; if(!slot||!filename||!dataURL) return res.status(400).json({ok:false,error:'Missing fields'});
  const safe=String(filename).replace(/[^a-zA-Z0-9._-]/g,'_'); const m=String(dataURL).match(/^data:(image\/[^;]+);base64,(.+)$/); if(!m) return res.status(400).json({ok:false,error:'Bad data URL'});
  const ext=(safe.includes('.')?safe.split('.').pop():'png'); const name=`${slot}.${ext}`; const dest=path.join(ASSETS_DIR,name); const buf=Buffer.from(m[2],'base64'); fs.writeFileSync(dest,buf); res.json({ok:true,path:'assets/'+name}); } catch(e){ res.status(500).json({ok:false,error:String(e)}); } });

app.listen(PORT,()=>console.log('Server on http://0.0.0.0:'+PORT));