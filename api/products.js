import {database,identity,fail} from './_lib.js';
export default async function handler(req,res){try{const db=database(),u=await identity(req);
if(req.method==='GET'){const docs=await db.collection('products').limit(200).get();return res.status(200).json({products:docs.docs.map(d=>({id:d.id,...d.data(),createdAt:undefined}))})}
if(!u?.admin)return res.status(403).json({error:'Acesso restrito ao administrador'});
if(req.method==='DELETE'){const id=String(req.query.id||'');if(!/^[a-zA-Z0-9_-]{1,150}$/.test(id))throw Error('ID inválido');await db.collection('products').doc(id).delete();return res.status(200).json({ok:true})}
if(req.method==='POST'){const p=req.body||{},name=String(p.name||'').trim(),category=String(p.category||'').trim(),description=String(p.description||'').trim(),image=String(p.image||'').trim(),price=Number(p.price),stock=Number(p.stock);
if(!name||name.length>120||!category||category.length>80||description.length>2000||!/^https:\/\//.test(image)||!Number.isFinite(price)||price<0||!Number.isSafeInteger(stock)||stock<0)throw Error('Dados de produto inválidos');
const doc=await db.collection('products').add({name,category,description,image,price,stock,createdAt:new Date()});return res.status(200).json({id:doc.id})}
return res.status(405).json({error:'Método inválido'})
}catch(e){return fail(res,e)}}
