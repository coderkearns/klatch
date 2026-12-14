import { createHttp, ApiError } from './http.js';
import { dmConversationId } from './ids.js';

export const HOSTS={api:'https://api.groupme.com',v2:'https://v2.groupme.com',image:'https://image.groupme.com',file:'https://file.groupme.com',video:'https://video.groupme.com',powerup:'https://powerup.groupme.com',push:'wss://push.groupme.com/faye'};
const enc=x=>encodeURIComponent(String(x));
export function createGroupMeClient({token,fetch,sleep,now=Date.now}) {
  const http=createHttp({token,fetch,sleep});
  const req=(method,host,path,opts)=>http.request(method,`${HOSTS[host]}${path}`,opts);
  const get=(host,path,query)=>req('GET',host,path,{query});
  const post=(host,path,json)=>req('POST',host,path,{...(json===undefined?{}:{json})});
  const allPages=(pageFn,perPage)=>async()=>{const all=[];for(let page=1;;page++){const result=await pageFn(page,perPage);const items=Array.isArray(result)?result:result?.groups??result?.chats??[];all.push(...items);if(items.length<perPage)return all;}};
  async function poll(url,{interval,deadline,done,unsupported}={}) {
    const end=now()+deadline;
    while(now()<=end){const response=await http.request('GET',url,{raw:true});
      if(unsupported?.(response.status)) throw new ApiError(response.status,'Video format not supported');
      if(await done(response.status,response)) return response;
      if(response.status>=400) {const text=await response.text();throw new ApiError(response.status,response.statusText,text);}
      await (sleep ?? (ms=>new Promise(r=>setTimeout(r,ms))))(interval);
    }
    throw new Error('Upload polling deadline exceeded');
  }
  const client={
    getMe:()=>get('api','/v3/users/me'), updateMe:fields=>post('api','/v3/users/update',fields),
    getUser:id=>get('v2',`/users/${enc(id)}`,{include_shared_groups:true}),
    webPing:(ttl=1200)=>post('api','/v3/web_pings',{ttl}),
    getRelationships:({since}={})=>get('api','/v4/relationships',{include_blocked:true,...(since==null?{}:{since})}),
    getGroupsPage:(page,perPage=100)=>get('api','/v3/groups',{page,per_page:perPage,omit:'memberships'}),
    getFormerGroups:()=>get('api','/v3/groups/former'),
    getGroup:id=>get('api',`/v3/groups/${enc(id)}`,{include:'members'}),
    getChatsPage:(page,perPage=100)=>get('api','/v3/chats',{page,per_page:perPage}),
    getPinnedConversations:async()=>{const x=await get('api','/v4/pinned_conversations');return x?.pinned_conversation_ids??[];},
    getSubgroups:id=>get('api',`/v3/groups/${enc(id)}/subgroups`),
    getGroupMessages:async(id,{beforeId,limit=50}={})=>{try{return await get('api',`/v3/groups/${enc(id)}/messages`,{acceptFiles:1,limit,...(beforeId==null?{}:{before_id:beforeId})})??{count:0,messages:[]};}catch(e){if(e.status===404||e.status===304)return{count:0,messages:[]};throw e;}},
    getDirectMessages:async(id,{beforeId,limit=50}={})=>await get('api','/v3/direct_messages',{other_user_id:id,acceptFiles:1,limit,...(beforeId==null?{}:{before_id:beforeId})})??{count:0,direct_messages:[],read_receipt:null},
    getPinnedGroupMessages:id=>get('api',`/v3/pinned/groups/${enc(id)}/messages`),
    getPinnedDirectMessages:id=>get('api','/v3/pinned/direct_messages',{other_user_id:id}),
    buildSendRequest(target,{text,attachments=[],sourceGuid}) { const group=target.kind==='group';const url=group?`${HOSTS.api}/v3/groups/${enc(target.id)}/messages`:`${HOSTS.api}/v3/direct_messages`;const key=group?'message':'direct_message';const data=group?{source_guid:sourceGuid,text,attachments}:{recipient_id:String(target.id),source_guid:sourceGuid,text,attachments};return{method:'POST',url,body:JSON.stringify({[key]:data})};},
    async sendMessage(target,draft){const r=client.buildSendRequest(target,draft);const result=await req(r.method,'api',new URL(r.url).pathname,{body:r.body,headers:{'Content-Type':'application/json'}});return result?.message??result?.direct_message;},
    editMessage:(gid,mid,{text,attachments})=>req('PUT','api',`/v4/groups/${enc(gid)}/messages/${enc(mid)}`,{json:{text,attachments}}),
    deleteMessage:(cid,mid)=>req('DELETE','api',`/v3/conversations/${enc(cid)}/messages/${enc(mid)}`),
    pinMessage:(cid,mid)=>post('api',`/v3/conversations/${enc(cid)}/messages/${enc(mid)}/pin`),unpinMessage:(cid,mid)=>post('api',`/v3/conversations/${enc(cid)}/messages/${enc(mid)}/unpin`),
    react:async(cid,mid,likeIcon)=>(await post('api',`/v3/messages/${enc(cid)}/${enc(mid)}/like`,{like_icon:likeIcon}))?.reactions,
    unreact:async(cid,mid,likeIcon)=>(await post('api',`/v3/messages/${enc(cid)}/${enc(mid)}/unlike`,{like_icon:likeIcon}))?.reactions,
    getReadReceipts:async()=>(await get('api','/v4/read_receipts'))?.receipts??[],
    markRead:(cid,id)=>post('api',`/v4/read_receipts/${enc(cid)}`,{last_read_message_id:id}),
    sendReadReceipt:cid=>post('api',`/v3/conversations/${enc(cid)}/read_receipt`),markAllRead:()=>post('api','/v4/conversations/mark_all_read'),
    async getUrlPreview(url){const response=await req('GET','api','/v1/urls/preview',{query:{url},raw:true});if(!response.ok)return null;const text=await response.text();return text?JSON.parse(text):null;},
    getGallery:(cid,{before}={})=>get('api',`/v3/conversations/${enc(cid)}/gallery`,{acceptFiles:1,limit:100,...(before==null?{}:{before})}),
    async uploadImage(blob){return(await req('POST','image','/pictures',{body:blob,headers:{'Content-Type':blob.type}}))?.url;},
    async uploadVideo(blob,cid){const form=new FormData();form.append('file',blob,'file.mp4');const result=await req('POST','video','/transcode',{body:form,headers:{'X-Conversation-Id':String(cid)}});const statusUrl=result?.status_url;const done=await poll(statusUrl,{interval:2000,deadline:300000,done:status=>status===201,unsupported:status=>status===415});const body=await done.json();return{url:body.url,thumbnail_url:body.thumbnail_url};},
    async uploadFile(blob,name,cid){const result=await req('POST','file',`/v1/${enc(cid)}/files`,{query:{name},body:blob,headers:{'Content-Type':'application/json'}});const statusUrl=result?.status_url;const done=await poll(statusUrl,{interval:1000,deadline:120000,done:async(_status,response)=>{const body=await response.clone().json();return body?.file_id!=null;}});return await done.json();},
    getFileData:async(cid,fileIds)=>{const response=await req('POST','file',`/v1/${enc(cid)}/fileData`,{json:{file_ids:fileIds}});return Array.isArray(response)?response:response?.data??[];},
    async downloadFile(cid,fileId){const response=await req('GET','file',`/v1/${enc(cid)}/files/${enc(fileId)}`,{raw:true});if(!response.ok){const text=await response.text();let detail=response.statusText;try{const parsed=JSON.parse(text);detail=parsed?.meta?.errors?.join(', ')||detail;}catch{}throw new ApiError(response.status,detail,text);}return response.blob();},
    getPowerups:()=>get('powerup','/powerups'),
    getPolls:async cid=>(await get('api',`/v3/poll/${enc(cid)}`))?.data?.polls??[],getPoll:async(cid,pid)=>(await get('api',`/v3/poll/${enc(cid)}/${enc(pid)}`))?.data?.poll,
    votePoll:async(cid,pid,oid)=>(await post('api',`/v3/poll/${enc(cid)}/${enc(pid)}/${enc(oid)}`))?.data,
    createPoll:async(cid,{subject,options,expiration,visibility,type})=>(await post('api',`/v3/poll/${enc(cid)}`,{subject,options:options.map(o=>typeof o==='string'?{title:o}:o),expiration,visibility,type}))?.data,
    listEvents:(cid,{endAt,limit=20}={})=>get('api',`/v3/conversations/${enc(cid)}/events/list`,{end_at:endAt,limit}),getEvent:async(cid,id)=>(await get('api',`/v3/conversations/${enc(cid)}/events/show`,{event_id:id}))?.event,
    createEvent:(cid,{name,description,isAllDay,startAt,endAt,timezone})=>post('api',`/v3/conversations/${enc(cid)}/events/create`,{name,description,is_all_day:isAllDay,start_at:startAt,end_at:endAt,timezone,scheduled_call:false,reminders:[]}),
    deleteEvent:(cid,id)=>req('DELETE','api',`/v3/conversations/${enc(cid)}/events/delete`,{query:{event_id:id}}),rsvpEvent:(cid,id,going)=>req('POST','api',`/v3/conversations/${enc(cid)}/events/rsvp`,{query:{event_id:id,going}}),
    withdrawRsvp:(cid,id)=>req('DELETE','api',`/v3/conversations/${enc(cid)}/events/rsvp/delete`,{query:{event_id:id}}),
    createGroup:fields=>post('api','/v3/groups',fields),destroyGroup:id=>post('api',`/v3/groups/${enc(id)}/destroy`),joinGroup:(id,token)=>post('api',`/v3/groups/${enc(id)}/join/${enc(token)}`),rejoinGroup:id=>post('api','/v3/groups/join',{group_id:id}),updateGroup:(id,fields)=>post('api',`/v3/groups/${enc(id)}/update`,fields),changeOwner:(id,ownerId)=>post('api','/v3/groups/change_owners',{requests:[{group_id:id,owner_id:ownerId}]}),
    addMembers:(id,members)=>post('api',`/v3/groups/${enc(id)}/members/add`,{members}),getMemberResults:(id,rid)=>get('api',`/v3/groups/${enc(id)}/members/results/${enc(rid)}`),removeMember:(id,mid)=>post('api',`/v3/groups/${enc(id)}/members/${enc(mid)}/remove`),updateMyNickname:(id,nickname)=>post('api',`/v3/groups/${enc(id)}/memberships/update`,{membership:{nickname}}),setMemberRole:(id,mid,role)=>post('api',`/v3/groups/${enc(id)}/members/${enc(mid)}/update`,{role}),muteGroup:(id,minutes)=>post('v2',`/groups/${enc(id)}/memberships/mute`,{duration:minutes??null}),unmuteGroup:id=>post('v2',`/groups/${enc(id)}/memberships/unmute`),leaveGroup:(id,mid)=>post('v2',`/groups/${enc(id)}/memberships/${enc(mid)}/destroy`),
    getBlocks:me=>get('api','/v3/blocks',{user:me}),blockUser:(me,other)=>req('POST','api','/v3/blocks',{query:{user:me,otherUser:other}}),unblockUser:(me,other)=>req('DELETE','api','/v3/blocks',{query:{user:me,otherUser:other}}),
    getBots:()=>get('api','/v3/bots'),createBot:bot=>post('api','/v3/bots',{bot:{...bot,active:true}}),destroyBot:id=>post('api','/v3/bots/destroy',{bot_id:id}),postAsBot:(id,text,pictureUrl)=>post('api','/v3/bots/post',{bot_id:id,text,picture_url:pictureUrl}),
    qrUrl(obj){if(obj?.share_qr_code_url)return obj.share_qr_code_url;const path=String(obj?.share_url??'').split('/').filter(Boolean).at(-1);return path?`https://groupme.com/qr/${path}`:null;},
  };
  client.getAllGroups=allPages(client.getGroupsPage,100);client.getAllChats=allPages(client.getChatsPage,100);
  // Directly used by the API methods and demo drift test.
  return client;
}
