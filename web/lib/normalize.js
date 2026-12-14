import { dmConversationId } from './ids.js';

const nil = value => value == null || value === '' ? null : value;
const id = value => nil(value) == null ? null : String(value);
export function normalizeMessage(raw, kind) {
  raw ??= {};
  const groupId=id(raw.group_id), conversationId=groupId ?? id(raw.conversation_id ?? raw.chat_id);
  let reactions=raw.reactions;
  if (Array.isArray(reactions)) reactions=reactions.map(r=>({type:r.type ?? r.like_icon?.type ?? 'unicode',code:nil(r.code ?? r.like_icon?.code),packId:nil(r.pack_id ?? r.like_icon?.pack_id),packIndex:nil(r.pack_index ?? r.like_icon?.pack_index),userIds:[...new Set((r.user_ids ?? r.users ?? []).map(x=>String(typeof x==='object' ? x.user_id ?? x.id : x)))]}));
  else reactions=[];
  if (raw.reactions == null && raw.favorited_by?.length) reactions=[{type:'unicode',code:'❤️',packId:null,packIndex:null,userIds:[...new Set(raw.favorited_by.map(String))]}];
  return {id:id(raw.id),sourceGuid:nil(raw.source_guid),kind,conversationId,groupId,recipientId:id(raw.recipient_id),senderId:id(raw.user_id ?? raw.sender_id),senderType:nil(raw.sender_type),name:nil(raw.name),avatarUrl:nil(raw.avatar_url),text:nil(raw.text),createdAt:nil(raw.created_at),updatedAt:nil(raw.updated_at),deletedAt:nil(raw.deleted_at),deletionActor:id(raw.deletion_actor),system:raw.system===true || raw.sender_type==='system',event:nil(raw.event),attachments:Array.isArray(raw.attachments)?raw.attachments:[],reactions,favoritedBy:Array.isArray(raw.favorited_by)?raw.favorited_by.map(String):[],pinnedAt:nil(raw.pinned_at),pinnedBy:id(raw.pinned_by),raw};
}
export function normalizeGroup(raw={}) {
  const last=raw.messages?.[0] ?? raw.last_message ?? {};
  return {key:`group:${raw.id}`,kind:'group',id:String(raw.id),conversationId:String(raw.id),name:raw.name ?? '',imageUrl:nil(raw.image_url),description:nil(raw.description),membersCount:raw.members_count ?? raw.members?.length ?? 0,muted:raw.muted_until != null,likeIcon:raw.like_icon ?? null,shareUrl:nil(raw.share_url),lastMessage:{id:id(last.id),text:nil(last.text),senderName:nil(last.name),createdAt:nil(last.created_at),hasAttachments:!!last.attachments?.length},updatedAt:nil(raw.updated_at),raw};
}
export function normalizeChat(raw={}, meId) {
  const other=raw.other_user ?? {};
  const last=raw.last_message ?? {};
  return {key:`dm:${other.id}`,kind:'dm',id:String(other.id),conversationId:dmConversationId(String(meId),String(other.id)),name:other.name ?? '',imageUrl:nil(other.image_url),description:null,membersCount:null,muted:raw.muted_until != null,likeIcon:null,shareUrl:null,lastMessage:{id:id(last.id),text:nil(last.text),senderName:nil(last.name),createdAt:nil(last.created_at),hasAttachments:!!last.attachments?.length},updatedAt:nil(raw.updated_at),raw};
}
export function applySystemEvent(messages, sysMsg) {
  const attachments=sysMsg?.attachments ?? [];
  const event=attachments.find(a=>a?.type==='system') ?? sysMsg?.event ?? {};
  const type=event.type === 'system' ? (event.data?.type ?? sysMsg?.event?.type) : (event.type ?? event.data?.type ?? sysMsg?.event?.type);
  const data=event.data ?? event;
  const targetId=String(data.message_id ?? data.id ?? sysMsg?.message_id ?? '');
  if (!targetId) return null;
  const index=messages.findIndex(m=>String(m.id)===targetId);
  if (index<0) return null;
  const current=messages[index]; let patched;
  if (type==='message.deleted') patched={...current,deletedAt:nil(data.deleted_at ?? sysMsg.created_at),deletionActor:nil(data.user_id ?? sysMsg.user_id),text:null,attachments:[]};
  else if (type==='message.update') patched={...current,text:nil(data.text),attachments:data.attachments ?? current.attachments,updatedAt:nil(data.updated_at ?? sysMsg.created_at)};
  else if (type==='message.pinned') patched={...current,pinnedAt:nil(data.pinned_at ?? sysMsg.created_at),pinnedBy:nil(data.user_id ?? sysMsg.user_id)};
  else return null;
  messages[index]=patched;
  return patched;
}
