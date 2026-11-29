import crypto from 'node:crypto';
import {identity} from './_lib.js';
export default async function handler(req,res){
 try{
 if(req.method!=='POST')return res.status(405).json({error:'Método inválido'});
 const user=await identity(req);if(!user?.admin)return res.status(403).json({error:'Apenas administradores podem enviar imagens'});
 const token=process.env.GITHUB_UPLOAD_TOKEN;if(!token)return res.status(503).json({error:'Configure GITHUB_UPLOAD_TOKEN nas variáveis da Vercel'});
 const {data,mime}=req.body||{};
 if(!['image/jpeg','image/png','image/webp'].includes(mime))return res.status(400).json({error:'Use JPG, PNG ou WebP'});
 if(typeof data!=='string'||data.length>5500000||!/^[-A-Za-z0-9+/=]+$/.test(data))return res.status(400).json({error:'Imagem inválida ou muito grande (máximo 4 MB)'});
 const bytes=Buffer.from(data,'base64');if(bytes.length>4*1024*1024)return res.status(400).json({error:'Imagem maior que 4 MB'});
 const valid=mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!valid)return res.status(400).json({error:'Formato de imagem inválido'});
 const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mime];
 const path='public/products/'+Date.now()+'-'+crypto.randomBytes(10).toString('hex')+'.'+ext;
 const owner='isaacsilvaferreira1404',repo='Novera';
 const response=await fetch('https://api.github.com/repos/'+owner+'/'+repo+'/contents/'+path,{method:'PUT',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json','User-Agent':'Novera-Store'},body:JSON.stringify({message:'Add product photo',content:data,branch:'main'})});
 const result=await response.json();if(!response.ok)throw Error('Falha ao enviar ao GitHub: '+(result.message||response.status));
 return res.status(200).json({url:'https://raw.githubusercontent.com/'+owner+'/'+repo+'/main/'+path});
 }catch(e){return res.status(400).json({error:e.message||'Falha no upload'})}
}