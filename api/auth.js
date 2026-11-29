import crypto from 'node:crypto';import {promisify} from 'node:util';import {database,identity,setSession,clearSession,fail} from './_lib.js';
const scrypt=promisify(crypto.scrypt);
export default async function handler(req,res){res.setHeader('Cache-Control','no-store');try{
const action=req.query.action||'me';
if(action==='me'){const u=await identity(req);return res.status(200).json({user:u})}
if(action==='logout'){clearSession(res);return res.status(200).json({user:null})}
if(req.method!=='POST')return res.status(405).json({error:'Método inválido'});
const email=String(req.body?.email||'').trim().toLowerCase(),password=String(req.body?.password||'');
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>128)return res.status(400).json({error:'E-mail válido e senha de 8 a 128 caracteres são obrigatórios'});
const db=database(),id=crypto.createHash('sha256').update(email).digest('hex'),ref=db.collection('users').doc(id);
if(action==='register'){
const salt=crypto.randomBytes(16).toString('hex'),hash=(await scrypt(password,salt,64)).toString('hex');
await db.runTransaction(async tx=>{const old=await tx.get(ref);if(old.exists)throw Error('E-mail já cadastrado');tx.create(ref,{email,admin:false,passwordHash:hash,passwordSalt:salt,createdAt:new Date()})});
setSession(res,id);return res.status(200).json({user:{uid:id,email,admin:false}});
}
if(action==='login'){
const snap=await ref.get();if(!snap.exists)return res.status(401).json({error:'E-mail ou senha inválidos'});
const u=snap.data();if(!u.passwordSalt||!u.passwordHash)return res.status(401).json({error:'Conta sem senha cadastrada'});
const hash=await scrypt(password,u.passwordSalt,64);const expected=Buffer.from(u.passwordHash,'hex');
if(hash.length!==expected.length||!crypto.timingSafeEqual(hash,expected))return res.status(401).json({error:'E-mail ou senha inválidos'});
setSession(res,id);return res.status(200).json({user:{uid:id,email,admin:u.admin===true}});
}
return res.status(400).json({error:'Ação desconhecida'});
}catch(e){return fail(res,e)}}
