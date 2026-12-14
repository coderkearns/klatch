const stamp=(minutes=0)=>new Date(Date.now()-minutes*60000).toISOString();
const image={type:'image',url:new URL('./fixture-image.png',import.meta.url).href};
const sampleAttachments=[image,{type:'reply',user_id:'20000002',reply_id:'90000001',base_reply_id:'90000001',text:'Earlier message'},{type:'mentions',user_ids:['20000002','-1'],loci:[[0,5],[10,9]]},{type:'emoji',placeholder:'\uFFFD',charmap:[[1,0]]},{type:'poll',poll_id:'poll-1'},{type:'event',event_id:'event-1'},{type:'file',file_id:'file-1'},{type:'location',lat:'40.7128',lng:'-74.0060',name:'New York'},{type:'copilot',citations:[{title:'Example source',url:'https://example.com'}]},{type:'split',amount:12.5},{type:'sticker',id:'unknown'}];
const mkMessage=(id,conversationId,userId,name,text,minutes,attachments=[])=>({id:String(id),source_guid:`demo-${id}`,group_id:conversationId,conversation_id:conversationId,user_id:String(userId),name,text,created_at:stamp(minutes),attachments,reactions:id%4===0?[{type:'unicode',code:'❤️',user_ids:['20000002']}]:[],...(id===90000008?{deleted_at:stamp(minutes)}:{}),...(id===90000009?{updated_at:stamp(minutes)}:{}),...(id===90000010?{pinned_at:stamp(minutes),pinned_by:'20000001'}:{})});
const makeMessages=(conv,other,name,isGroup=true)=>Array.from({length:30},(_,i)=>{
  const id=i===15?90000008:i===16?90000009:i===17?90000010:i>10?89999990-i:90000030-i;
  const user=i%3===0?'20000001':other, sender=user==='20000001'?'Casey':name;
  const system=i===11?{type:'system',data:{type:'membership.announce.joined',user_id:other}}:i===12?{type:'system',data:{type:'poll.created',poll_id:'poll-1'}}:null;
  const text=i===0?'A fixture message with a link https://example.com.':i===1?'Replying to an earlier message':i===2?'@Alex and @everyone':i===3?'� @Alex':`Demo message ${i+1}`;
  const message=mkMessage(id,conv,system?'system':user,system?'GroupMe':sender,text,i*11,system?[system]:i<sampleAttachments.length?[sampleAttachments[i]]:[]);
  if(system)message.system=true;
  if(!isGroup)delete message.group_id;
  return message;
});
export const fixtures={
 me:{user:{id:'20000001',name:'Casey Demo',image_url:null,email:'casey@example.com'}},
 groups:[
  {id:'30000001',name:'Weekend Crew',image_url:null,description:'Plans and photos',members_count:4,muted_until:null,like_icon:{type:'emoji',pack_id:1,pack_index:0},share_url:'https://groupme.com/join_group/30000001/token-a',updated_at:stamp(2),members:[{user_id:'20000001',membership_id:'m-1',nickname:'Casey',roles:['admin']},{user_id:'20000002',membership_id:'m-2',nickname:'Alex',roles:[]}],messages:[]},
  {id:'30000002',name:'Book Club',image_url:null,description:'Monthly reads',members_count:7,muted_until:new Date(Date.now()+3600000).toISOString(),like_icon:{type:'unicode',code:'❤️'},share_url:'https://groupme.com/join_group/30000002/token-b',updated_at:stamp(60),members:[],messages:[]},
  {id:'30000003',name:'Project Team',image_url:null,description:'',members_count:3,muted_until:null,updated_at:stamp(120),members:[],messages:[]},
 ],
 chats:[{other_user:{id:'20000002',name:'Alex Rivera',image_url:null},updated_at:stamp(5),messages:[]},{other_user:{id:'20000003',name:'Jordan Lee',image_url:null},updated_at:stamp(20),messages:[]}],
 threads:{}, pinned_conversation_ids:['30000001'],read_receipts:[],relationships:[{user_id:'20000002',name:'Alex Rivera'},{user_id:'20000003',name:'Jordan Lee'}],blocks:[],powerups:{powerups:[{id:1,name:'Demo pack',meta:{pack_id:1,inline:'https://powerups.s3.amazonaws.com/emoji/1/inline.mdpi.20x20.png'}}],categories:[]},
 polls:{'poll-1':{id:'poll-1',subject:'Where should we meet?',options:[{id:'o1',title:'Park',votes:3},{id:'o2',title:'Cafe',votes:2}],status:'active'}},events:{'event-1':{id:'event-1',name:'Picnic',start_at:stamp(-1440),end_at:stamp(-1380),going:[],not_going:[],maybe:[]}},
 files:{'file-1':{file_id:'file-1',name:'demo.txt',size:128}},formerGroups:[],bots:[],
};
for(const group of fixtures.groups)group.messages=makeMessages(group.id,'20000002','Alex Rivera');
for(const chat of fixtures.chats){chat.messages=makeMessages(chat.other_user.id,'20000002',chat.other_user.name,false);chat.last_message=chat.messages[0];}
fixtures.chats[0].messages.unshift(mkMessage(90000100,'20000002','20000002','Alex Rivera','A two-message DM thread',1),mkMessage(90000101,'20000002','20000001','Casey Demo','👋',0));
for(const group of fixtures.groups)fixtures.threads[group.id]=group.messages;
for(const chat of fixtures.chats)fixtures.threads[chat.other_user.id]=chat.messages;
