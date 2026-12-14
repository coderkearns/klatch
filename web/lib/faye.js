export function createFayeClient({url,token,WebSocketImpl,setTimeout:setTimer=setTimeout,clearTimeout:clearTimer=clearTimeout,onMessage=()=>{},onStatus=()=>{}}) {
  let socket=null, clientId=null, counter=0, reconnectTimer=null, reconnectAttempt=0, closed=false, handshakePending=false;
  const channels=new Set(); let status='offline';
  const id=()=> (counter++).toString(36);
  function setStatus(next){if(status!==next){status=next;onStatus(next);}}
  function send(messages){if(socket?.readyState===1)socket.send(JSON.stringify(messages));}
  function reconnect(delay) { if(closed||reconnectTimer!=null)return;setStatus('offline');const waits=[1000,2000,5000,10000,30000];const ms=delay??waits[Math.min(reconnectAttempt++,waits.length-1)];reconnectTimer=setTimer(()=>{reconnectTimer=null;connect();},ms); }
  function handshake(){if(!socket||socket.readyState!==1||handshakePending)return;handshakePending=true;setStatus('connecting');send([{channel:'/meta/handshake',version:'1.0',supportedConnectionTypes:['websocket'],id:id()}]);}
  function subscribeAll(){for(const channel of channels)send([{channel:'/meta/subscribe',clientId,subscription:channel,id:id(),ext:{access_token:token}}]);}
  function connectRequest(){if(clientId)send([{channel:'/meta/connect',clientId,connectionType:'websocket',id:id()}]);}
  function handleFrame(raw){let frames;try{frames=Array.isArray(raw)?raw:JSON.parse(typeof raw==='string'?raw:raw.data);}catch{return;}
    for(const frame of Array.isArray(frames)?frames:[frames]){
      if(!frame||typeof frame!=='object')continue;
      if(frame.channel!=='/meta/handshake' && (frame.successful===false || frame.advice?.reconnect==='handshake')){clientId=null;handshake();continue;}
      if(frame.channel==='/meta/handshake'){
        handshakePending=false;
        if(frame.successful===false||!frame.clientId){clientId=null;handshake();continue;}
        clientId=frame.clientId;connectRequest();subscribeAll();continue;
      }
      if(frame.channel==='/meta/connect'){
        if(frame.successful===false||frame.advice?.reconnect==='handshake'){clientId=null;handshake();continue;}
        setStatus('online');reconnectAttempt=0;connectRequest();continue;
      }
      if(frame.channel?.startsWith('/meta/')){
        if(frame.successful===false||frame.advice?.reconnect==='handshake'){clientId=null;handshake();}
        continue;
      }
      onMessage(frame.channel,frame.data);
    }
  }
  function connect(){if(closed)return; if(reconnectTimer!=null){clearTimer(reconnectTimer);reconnectTimer=null;} if(socket?.readyState===1||socket?.readyState===0)return;
    setStatus('connecting');
    try{socket=new WebSocketImpl(url);}catch{reconnect();return;}
    socket.onopen=()=>handshake();
    socket.onmessage=event=>handleFrame(event.data);
    socket.onerror=()=>{try{socket?.close();}catch{};};
    socket.onclose=()=>{socket=null;clientId=null;handshakePending=false;reconnect();};
  }
  function close(){closed=true;if(reconnectTimer!=null)clearTimer(reconnectTimer);reconnectTimer=null;try{socket?.close();}catch{}socket=null;clientId=null;setStatus('offline');}
  return {connect,close,subscribe(ch){channels.add(ch);if(clientId)send([{channel:'/meta/subscribe',clientId,subscription:ch,id:id(),ext:{access_token:token}}]);},unsubscribe(ch){channels.delete(ch);if(clientId)send([{channel:'/meta/unsubscribe',clientId,subscription:ch,id:id()}]);},publish(ch,data){if(clientId)send([{channel:ch,clientId,data,ext:{access_token:token},id:id()}]);}};
}
