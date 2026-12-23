const fs=require('fs'),path=require('path')
const source=process.argv[2]||'node_modules/electron/dist'
if(!fs.existsSync(path.join(source,'electron.exe')))throw Error('Supply extracted Windows Electron directory')
fs.cpSync(source,'stage',{recursive:true,errorOnExist:true,force:false})
fs.renameSync('stage/electron.exe','stage/MANU AI.exe')
fs.rmSync('stage/resources/default_app.asar',{force:true})
fs.copyFileSync('manu.ico','stage/manu.ico')
const dest='stage/resources/app/'
fs.mkdirSync(dest,{recursive:true})
for(const f of ['main.cjs','core.cjs','preload.cjs','package.json','dist'])fs.cpSync(f,dest+f,{recursive:true})
const list=fs.readdirSync('stage',{recursive:true}).sort((a,b)=>b.length-a.length)
fs.writeFileSync('remove.nsh',list.map(f=>(fs.statSync(path.join('stage',f)).isDirectory()?'RMDir':'Delete')+' "$INSTDIR\\'+f.replaceAll('/','\\')+'"').join('\n'))
