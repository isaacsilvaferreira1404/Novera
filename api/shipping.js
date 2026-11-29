// Vercel Serverless Function. Configure OPENROUTESERVICE_API_KEY nas variáveis de ambiente.
// A origem é o CEP 06361-410. Para distância real, configure também STORE_LAT e STORE_LON
// com as coordenadas EXATAS da loja (não apenas o centro do CEP).
export default async function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Método não permitido'});
  const key=process.env.OPENROUTESERVICE_API_KEY;
  const lat=Number(process.env.STORE_LAT),lon=Number(process.env.STORE_LON);
  if(!key||!process.env.STORE_LAT||!process.env.STORE_LON||!Number.isFinite(lat)||!Number.isFinite(lon))
    return res.status(503).json({error:'Configure OPENROUTESERVICE_API_KEY, STORE_LAT e STORE_LON'});
  const destination=String(req.query.destination||'').slice(0,300);
  if(destination.length<15)return res.status(400).json({error:'Endereço incompleto'});
  try{
    const geo=await fetch('https://api.openrouteservice.org/geocode/search?api_key='+encodeURIComponent(key)+'&text='+encodeURIComponent(destination)+'&size=1&boundary.country=BRA');
    if(!geo.ok)throw Error('Falha ao localizar o endereço');
    const place=await geo.json(),coords=place.features?.[0]?.geometry?.coordinates;
    if(!coords)throw Error('Endereço não localizado');
    const route=await fetch('https://api.openrouteservice.org/v2/directions/driving-car',{
      method:'POST',headers:{Authorization:key,'Content-Type':'application/json'},
      body:JSON.stringify({coordinates:[[lon,lat],coords]})
    });
    if(!route.ok)throw Error('Rota não disponível');
    const result=await route.json(),meters=result.routes?.[0]?.summary?.distance;
    if(!Number.isFinite(meters))throw Error('Distância não encontrada');
    const km=meters/1000,fee=7+2*Math.max(0,Math.ceil(km-3-1e-9));
    res.setHeader('Cache-Control','no-store');
    return res.status(200).json({km,fee});
  }catch(e){return res.status(502).json({error:e.message})}
}
