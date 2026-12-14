import { fixtures as defaultFixtures } from './fixtures.js';

const jsonResponse=(body,status=200,headers={'content-type':'application/json'})=>new Response(body==null?null:JSON.stringify(body),{status,headers});
const envelope=(response,status=200)=>jsonResponse({response},status);
const last=(arr)=>arr?.[0]??null;
export function createDemoFetch(fixtures=defaultFixtures) {
  return async function demoFetch(input,init={}) {
    const url=new URL(input),path=url.pathname,method=(init.method??'GET').toUpperCase();
    let body={};try{body=init.body?JSON.parse(init.body):{};}catch{}
    const groups=fixtures.groups,chats=fixtures.chats;
    const groupMessages=gid=>groups.find(g=>g.id===gid)?.messages??[];
    const pickPage=(items)=>items.slice(Math.max(0,(Number(url.searchParams.get('page')??1)-1)*Number(url.searchParams.get('per_page')??100)),Number(url.searchParams.get('page')??1)*Number(url.searchParams.get('per_page')??100));
    if(path==='/users/20000002')return envelope({user:{id:'20000002',name:'Alex Rivera',shared_groups:[]}});
    if(path==='/v3/users/me')return envelope(fixtures.me);
    if(path==='/v3/users/update'){Object.assign(fixtures.me.user,body);return envelope(fixtures.me);}
    if(path==='/v3/web_pings')return envelope({});
    if(path==='/v4/relationships')return envelope(fixtures.relationships);
    if(path==='/v3/groups'&&method==='GET')return envelope(pickPage(groups));
    if(path==='/v3/groups'&&method==='POST'){const group={id:String(30000000+groups.length+1),...body,messages:[],members:[]};groups.push(group);return envelope({group});}
    if(path==='/v3/groups/former')return envelope(fixtures.formerGroups);
    if(path==='/v3/chats')return envelope(pickPage(chats));
    if(path==='/v4/pinned_conversations')return envelope({pinned_conversation_ids:fixtures.pinned_conversation_ids});
    if(path==='/v4/read_receipts')return envelope({receipts:fixtures.read_receipts});
    if(path==='/v3/blocks'&&method==='GET')return envelope(fixtures.blocks);
    if(path==='/v3/blocks'&&method==='POST'){const user=url.searchParams.get('otherUser');if(user&&!fixtures.blocks.some(item=>String(item.user_id??item.id)===user))fixtures.blocks.push({user_id:user});return envelope(fixtures.blocks);}
    if(path==='/v3/blocks'&&method==='DELETE'){const user=url.searchParams.get('otherUser');fixtures.blocks=fixtures.blocks.filter(item=>String(item.user_id??item.id)!==user);return envelope(fixtures.blocks);}
    if(path==='/v3/bots'&&method==='GET')return envelope(fixtures.bots);
    if(path==='/v3/bots'&&method==='POST'){const bot={id:`bot-${fixtures.bots.length+1}`,...body.bot};fixtures.bots.push(bot);return envelope({bot});}
    if(path==='/v3/bots/destroy'&&method==='POST'){fixtures.bots=fixtures.bots.filter(bot=>String(bot.id)!==String(body.bot_id));return envelope({});}
    if(path==='/v3/bots/post'&&method==='POST')return envelope({message:{id:'bot-message',text:body.text}});
    if(path==='/powerups')return envelope(fixtures.powerups);
    if(path==='/v1/urls/preview')return jsonResponse({title:'Example Domain',description:'Demo preview',site_name:'example.com',image:null});
    let match;
    if((match=/^\/v4\/groups\/([^/]+)\/messages\/([^/]+)$/.exec(path))&&method==='PUT'){const group=groups.find(g=>g.id===decodeURIComponent(match[1]));const msg=group?.messages.find(m=>m.id===decodeURIComponent(match[2]));if(msg){Object.assign(msg,body,{updated_at:new Date().toISOString()});return envelope({message:msg});}}
    if((match=/^\/v3\/conversations\/([^/]+)\/messages\/([^/]+)$/.exec(path))&&method==='DELETE'){const lists=[...groups.map(g=>g.messages),...Object.values(fixtures.threads)];const msg=lists.flat().find(m=>m.id===decodeURIComponent(match[2]));if(msg){msg.deleted_at=new Date().toISOString();msg.text=null;msg.attachments=[];}return jsonResponse(null,204);}
    if((match=/^\/v3\/conversations\/([^/]+)\/messages\/([^/]+)\/(pin|unpin)$/.exec(path))&&method==='POST'){const msg=[...groups.flatMap(g=>g.messages),...Object.values(fixtures.threads).flat()].find(m=>m.id===decodeURIComponent(match[2]));if(msg){if(match[3]==='pin'){msg.pinned_at=new Date().toISOString();msg.pinned_by='20000001';}else{delete msg.pinned_at;delete msg.pinned_by;}}return envelope({});}
    if((match=/^\/v3\/messages\/([^/]+)\/([^/]+)\/(like|unlike)$/.exec(path))&&method==='POST'){const msg=[...groups.flatMap(g=>g.messages),...Object.values(fixtures.threads).flat()].find(m=>m.id===decodeURIComponent(match[2]));if(msg){msg.reactions=msg.reactions??[];}return envelope({reactions:msg?.reactions??[]});}
    if((match=/^\/v3\/groups\/([^/]+)\/update$/.exec(path))&&method==='POST'){const group=groups.find(g=>g.id===decodeURIComponent(match[1]));if(group)Object.assign(group,body);return envelope({group});}
    if((match=/^\/v3\/groups\/([^/]+)$/.exec(path))&&method==='GET')return envelope(groups.find(g=>g.id===decodeURIComponent(match[1]))??{});
    if((match=/^\/v3\/groups\/([^/]+)\/subgroups$/.exec(path)))return envelope([]);
    if((match=/^\/v3\/groups\/([^/]+)\/messages$/.exec(path))&&method==='GET') {const list=groupMessages(decodeURIComponent(match[1]));const before=url.searchParams.get('before_id');const page=before?list.filter(message=>BigInt(message.id)<BigInt(before)):list;return envelope({count:list.length,messages:page.slice(0,Number(url.searchParams.get('limit')??50))});}
    if(path==='/v3/direct_messages'&&method==='GET') {const id=url.searchParams.get('other_user_id'),list=fixtures.threads[id]??[];const before=url.searchParams.get('before_id');const page=before?list.filter(message=>BigInt(message.id)<BigInt(before)):list;return envelope({count:list.length,direct_messages:page.slice(0,Number(url.searchParams.get('limit')??50)),read_receipt:null});}
    if((match=/^\/v3\/pinned\/groups\/([^/]+)\/messages$/.exec(path)))return envelope(groupMessages(decodeURIComponent(match[1])).filter(m=>m.pinned_at));
    if(path==='/v3/pinned/direct_messages')return envelope((fixtures.threads[url.searchParams.get('other_user_id')]??[]).filter(m=>m.pinned_at));
    if((match=/^\/v3\/conversations\/([^/]+)\/gallery$/.exec(path)))return envelope([]);
    if((match=/^\/v3\/poll\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path))&&method==='POST'){const poll=fixtures.polls[decodeURIComponent(match[2])];if(poll){const option=poll.options.find(item=>String(item.id)===decodeURIComponent(match[3]));if(option)option.votes=(option.votes??0)+1;}return envelope({data:{poll}});}
    if((match=/^\/v3\/poll\/([^/]+)\/([^/]+)$/.exec(path))&&method==='GET')return envelope({data:{poll:fixtures.polls[decodeURIComponent(match[2])]}});
    if((match=/^\/v3\/poll\/([^/]+)$/.exec(path))&&method==='POST'){const id=`poll-${Object.keys(fixtures.polls).length+1}`,poll={id,subject:body.subject,options:(body.options??[]).map((option,index)=>({id:`option-${index+1}`,title:option.title,votes:0})),status:'active'};fixtures.polls[id]=poll;return envelope({data:{poll,message:{id:`poll-message-${id}`,text:poll.subject,attachments:[{type:'poll',poll_id:id}]}}});}
    if((match=/^\/v3\/poll\/([^/]+)$/.exec(path))&&method==='GET')return envelope({data:{polls:Object.values(fixtures.polls)}});
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/create$/.exec(path))&&method==='POST'){const id=`event-${Object.keys(fixtures.events).length+1}`,event={id,...body};fixtures.events[id]=event;return envelope({event});}
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/delete$/.exec(path))&&method==='DELETE'){delete fixtures.events[url.searchParams.get('event_id')];return envelope({});}
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/rsvp\/delete$/.exec(path))&&method==='DELETE'){const event=fixtures.events[url.searchParams.get('event_id')];if(event)event.going=(event.going??[]).filter(user=>user!=='20000001');return envelope({event});}
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/rsvp$/.exec(path))&&method==='POST'){const event=fixtures.events[url.searchParams.get('event_id')];if(event){const going=url.searchParams.get('going')==='true';event.going=event.going??[];event.not_going=event.not_going??[];event.going=event.going.filter(user=>user!=='20000001');event.not_going=event.not_going.filter(user=>user!=='20000001');(going?event.going:event.not_going).push('20000001');}return envelope({event});}
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/show$/.exec(path))&&method==='GET')return envelope({event:fixtures.events[url.searchParams.get('event_id')]});
    if((match=/^\/v3\/conversations\/([^/]+)\/events\/list$/.exec(path))&&method==='GET')return envelope({events:Object.values(fixtures.events)});
    if(path.includes('/fileData'))return jsonResponse(Object.values(fixtures.files));
    if((match=/\/files\/([^/]+)$/.exec(path)))return new Response('Demo file content',{status:200,headers:{'content-type':'application/octet-stream'}});
    if(path.endsWith('/pictures'))return envelope({url:'blob:demo-image'});
    if(path.endsWith('/transcode'))return envelope({status_url:'https://video.groupme.com/demo-status'});
    if(path.includes('/files')&&method==='POST')return envelope({status_url:'https://file.groupme.com/demo-status'});
    if(path.includes('demo-status'))return url.hostname==='video.groupme.com'?jsonResponse({url:'blob:demo-upload',thumbnail_url:'blob:demo-thumb'},201):jsonResponse({file_id:'file-demo',name:'demo.txt'});
    if(path.includes('/messages')&&path.endsWith('/like'))return envelope({reactions:[]});
    if(path.includes('/messages')&&path.endsWith('/unlike'))return envelope({reactions:[]});
    if(path.includes('/messages')&&path.endsWith('/pin'))return envelope({});
    if(path.includes('/messages')&&path.endsWith('/unpin'))return envelope({});
    if((path.endsWith('/messages')||path==='/v3/direct_messages')&&method==='POST'){
      let msg;try{const data=JSON.parse(init.body);msg=data.message??data.direct_message;}catch{msg={};}
      const groupId=path.match(/^\/v3\/groups\/([^/]+)/)?.[1];
      const target=decodeURIComponent(groupId??String(msg.recipient_id??url.searchParams.get('other_user_id')??'20000002'));
      const ids=[...groups.flatMap(g=>g.messages),...Object.values(fixtures.threads).flat()].map(item=>BigInt(item.id));
      const max=ids.reduce((value,item)=>item>value?item:value,90000000n);
      const id=String(max+1n);
      msg={id,source_guid:msg.source_guid,user_id:'20000001',name:'Casey Demo',text:msg.text,attachments:msg.attachments??[],created_at:new Date().toISOString(),...(groupId?{group_id:target}:{conversation_id:target})};
      const list=fixtures.threads[target]??(fixtures.threads[target]=[]);list.unshift(msg);const group=groups.find(g=>g.id===target);if(group){group.messages.unshift(msg);group.updated_at=msg.created_at;}const chat=chats.find(item=>String(item.other_user.id)===target);if(chat)chat.last_message=msg;
      return envelope(path.includes('/direct_messages')?{direct_message:msg}:{message:msg});
    }
    if(path==='/v4/conversations/mark_all_read'&&method==='POST'){fixtures.read_receipts=[];return envelope({});}
    if((match=/^\/v4\/read_receipts\/(.+)$/.exec(path))&&method==='POST'){const conversationId=decodeURIComponent(match[1]);const receipt={conversation_id:conversationId,last_read_message_id:body.last_read_message_id};const index=fixtures.read_receipts.findIndex(item=>item.conversation_id===conversationId);if(index<0)fixtures.read_receipts.push(receipt);else fixtures.read_receipts[index]=receipt;return envelope(receipt);}
    if(path.includes('/read_receipts')||path.includes('/read_receipt'))return envelope({});
    if((path.startsWith('/v3/groups/')||path.startsWith('/groups/'))&&method==='POST')return envelope({data:{},message:{id:'90001000',text:'Demo action'}});
    if(path.includes('/members')||path.includes('/memberships')||path.includes('/groups/join')||path.includes('/groups/change_owners')||path.endsWith('/destroy')||path.includes('/events/')||path.includes('/poll/'))return envelope({data:{},message:{id:'90001000',text:'Demo action'}});
    if(path==='/v3/blocks'&&method!=='GET')return envelope({});
    if(path==='/v3/bots'&&method!=='GET')return envelope({bot:body.bot??{id:'bot-demo'}});
    if(path==='/v2/users/20000002')return envelope({user:{id:'20000002',name:'Alex Rivera',shared_groups:[]}});
    if(method==='DELETE'||method==='PUT')return jsonResponse(null,204);
    return jsonResponse({meta:{errors:[`No demo route: ${method} ${path}`]}},404);
  };
}

export function createDemoWebSocket(fixtures=defaultFixtures) {
  const timers=new Set();
  return class DemoWebSocket {
    static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
    constructor(){this.readyState=0;queueMicrotask(()=>{if(this.readyState!==0)return;this.readyState=1;this.onopen?.({});});}
    send(raw){let frames;try{frames=JSON.parse(raw);}catch{return;}for(const frame of frames){if(frame.channel==='/meta/handshake')this.message([{channel:'/meta/handshake',successful:true,clientId:'demo-client',id:frame.id}]);else if(frame.channel==='/meta/connect'){const timer=setTimeout(()=>{this.message([{channel:'/meta/connect',successful:true,id:frame.id}]);timers.delete(timer);},0);timers.add(timer);}else if(frame.channel==='/meta/subscribe')this.message([{channel:'/meta/subscribe',successful:true,id:frame.id}]);else if(frame.channel?.startsWith('/group/')||frame.channel?.startsWith('/direct_message/')){const data=frame.data??{};const type=data.type??data.event??'';if(/line\.create|direct_message\.create/.test(type)){const msg=data.subject??data.message??data;this.message([{channel:frame.channel,data:{type:type.includes('direct')?'direct_message.create':'line.create',subject:msg}}]);if(frame.channel.includes('/direct_message/')){const timer=setTimeout(()=>{this.message([{channel:frame.channel,data:{type:'typing',user_id:'20000002',started:Date.now()}},{channel:frame.channel,data:{type:'direct_message.create',subject:{id:'90002000',user_id:'20000002',name:'Alex Rivera',text:'👋 (demo reply)',created_at:new Date().toISOString(),attachments:[]}}}]);timers.delete(timer);},3000);timers.add(timer);}}}}
    }
    message(data){queueMicrotask(()=>this.onmessage?.({data:JSON.stringify(data)}));}
    close(){if(this.readyState===3)return;this.readyState=3;for(const timer of timers)clearTimeout(timer);timers.clear();this.onclose?.({});}
  };
}
