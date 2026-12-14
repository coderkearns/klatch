export class ApiError extends Error {
  constructor(status, message, body = null) { super(message || `HTTP ${status}`); this.name='ApiError'; this.status=status; this.errors=body?.meta?.errors ?? []; this.body=body; }
}

function appendQuery(url, query) {
  if (!query) return url;
  const u=new URL(url);
  for (const [key,value] of Object.entries(query)) {
    if (value == null) continue;
    if (Array.isArray(value)) for (const item of value) u.searchParams.append(key,String(item));
    else u.searchParams.set(key,String(value));
  }
  return u.toString();
}
async function readBody(response) {
  const text=await response.text();
  if (!text || [202,204,304].includes(response.status)) return null;
  const type=response.headers?.get?.('content-type') ?? '';
  if (type.includes('json') || /^[\s]*[\[{]/.test(text)) { try { return JSON.parse(text); } catch { /* retain text */ } }
  return text;
}
function unwrap(body) {
  if (body && typeof body==='object' && !Array.isArray(body)) {
    if (Object.hasOwn(body,'response')) return body.response;
    if (Object.hasOwn(body,'payload')) return body.payload;
  }
  return body;
}

export function createHttp({token,fetch:fetchImpl,sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now}) {
  if (typeof fetchImpl!=='function') throw new TypeError('fetch is required');
  const starts=[]; let active=0; const waiters=[];
  async function acquire() {
    while (true) {
      const time=now(); while (starts.length && time-starts[0]>=1000) starts.shift();
      if (active<4 && starts.length<8) { active++; starts.push(time); return; }
      if (active>=4) await new Promise(resolve=>waiters.push(resolve));
      else await sleep(Math.max(1,1000-(time-starts[0])));
    }
  }
  function release() { active--; for (const wake of waiters.splice(0)) wake(); }
  async function request(method,url,{query,json,body,headers={},raw=false}={}) {
    const target=appendQuery(url,query), verb=method.toUpperCase();
    const requestHeaders={...headers,'X-Access-Token':token};
    let requestBody=body;
    if (json !== undefined) { requestBody=JSON.stringify(json); requestHeaders['Content-Type']='application/json'; }
    let retries=0;
    while (true) {
      await acquire();
      try {
        let response;
        try { response=await fetchImpl(target,{method:verb,headers:requestHeaders,...(requestBody!==undefined?{body:requestBody}:{})}); }
        catch (error) { if (verb==='GET' && retries<3) { await sleep([1000,2000,4000][retries++]+Math.floor(Math.random()*251)); continue; } throw error; }
        if (raw) return response;
        if ((response.status===429 || (verb==='GET' && response.status>=500)) && retries<3) { await response.text().catch(()=>{}); await sleep([1000,2000,4000][retries++]+Math.floor(Math.random()*251)); continue; }
        const bodyValue=await readBody(response);
        if ([202,204,304].includes(response.status)) return null;
        if (!response.ok) throw new ApiError(response.status,bodyValue?.meta?.errors?.join(', ') || response.statusText,bodyValue);
        return unwrap(bodyValue);
      } finally { release(); }
    }
  }
  return {request};
}

export async function executePrebuilt(request,{token,fetch:fetchImpl}) {
  try {
    const response=await fetchImpl(request.url,{method:request.method,headers:{'Content-Type':'application/json','X-Access-Token':token},...(request.body!==undefined?{body:request.body}:{})});
    let body=null; try { const text=await response.text(); body=text?JSON.parse(text):null; } catch { body=null; }
    if (!response.ok) return {ok:false,status:response.status,error:body?.meta?.errors?.join(', ') || response.statusText};
    const payload=body?.response ?? body?.payload ?? body;
    return {ok:true,status:response.status,messageId:payload?.message?.id ?? payload?.direct_message?.id ?? null};
  } catch (error) { return {ok:false,status:0,error:error?.message ?? String(error)}; }
}
