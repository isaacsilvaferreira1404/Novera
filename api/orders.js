import {database,identity,fail} from './_lib.js';
export default async function handler(req,res){try{if(req.method!=='POST')return res.status(405).json({error:'Método inválido'});const u=await identity(req);if(!u)return res.status(401).json({error:'Faça login para continuar'});
const b=req.body||{},items=Array.isArray(b.items)?b.items:[];if(!items.length||items.length>40||items.some(x=>!x.id||!Number.isSafeInteger(x.qty)||x.qty<1||x.qty>50))throw Error('Carrinho inválido');
const a=b.address||{},cep=String(a.cep||'').replace(/\D/g,'');if(cep.length!==8||!String(a.number||'').trim())throw Error('Endereço incompleto');
const dest=[a.street,a.number,a.district,a.city,a.state,'Brasil'].filter(Boolean).join(', ');
const origin=process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:null;
if(!origin)throw Error('Domínio de implantação indisponível');
const shippingResponse=await fetch(origin+'/api/shipping?destination='+encodeURIComponent(dest));const shippingData=await shippingResponse.json();if(!shippingResponse.ok)throw Error(shippingData.error||'Não foi possível calcular o frete');
const fee=Number(shippingData.fee);if(!Number.isFinite(fee))throw Error('Frete inválido');
const db=database(),refs=items.map(x=>db.collection('products').doc(String(x.id)));const orderRef=db.collection('orders').doc();
let total;
await db.runTransaction(async tx=>{const snaps=await Promise.all(refs.map(ref=>tx.get(ref)));let subtotal=0;const details=snaps.map((s,i)=>{if(!s.exists||s.data().stock<items[i].qty)throw Error('Estoque insuficiente');subtotal+=s.data().price*items[i].qty;return{id:s.id,name:s.data().name,qty:items[i].qty,price:s.data().price}});snaps.forEach((s,i)=>tx.update(refs[i],{stock:s.data().stock-items[i].qty}));total=subtotal+fee;tx.create(orderRef,{uid:u.uid,email:u.email,items:details,subtotal,shipping:fee,total,address:{...a,cep},status:'pending',createdAt:new Date()})});
return res.status(200).json({id:orderRef.id,total});
}catch(e){return fail(res,e)}}
