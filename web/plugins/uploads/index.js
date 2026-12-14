import { definePlugin } from '../../app/plugins.js';
import { html, useEffect, useState } from '../../app/ui/h.js';

function FileAttachment({ attachment, conversation, ctx }) {
  const [data, setData] = useState(null), [error, setError] = useState('');
  useEffect(() => { let live = true; ctx.api.getFileData(conversation.conversationId, [attachment.file_id]).then((items) => { if (live) setData(items?.[0] || {}); }).catch((e) => { if (live) setError(e.message); }); return () => { live = false; }; }, [conversation.conversationId, attachment.file_id]);
  const download = async () => { try { const blob = await ctx.api.downloadFile(conversation.conversationId, attachment.file_id); const href = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = href; a.download = data?.name || attachment.name || 'download'; a.click(); URL.revokeObjectURL(href); } catch (e) { ctx.toast(e.message, { kind: 'error' }); } };
  return html`<div class="file-attachment"><span>📎 ${data?.name || attachment.name || 'File'}${data?.size ? ` · ${data.size} bytes` : ''}</span><button class="button secondary" onClick=${download}>Download</button>${error && html`<small>${error}</small>`}</div>`;
}

function UploadAccessory({ composer }) {
  const addFiles = (files) => { for (const file of files || []) upload(file, composer); };
  const onPaste = (event) => { const files = [...(event.clipboardData?.files || [])]; if (files.length) addFiles(files); };
  useEffect(() => { document.addEventListener('paste', onPaste); return () => document.removeEventListener('paste', onPaste); }, [composer]);
  return html`<div class="upload-drop-zone" onDragOver=${(event) => event.preventDefault()} onDrop=${(event) => { event.preventDefault(); addFiles(event.dataTransfer?.files); }}>Drop files here or paste an image</div>`;
}

function upload(file, composer) {
  const { ctx } = upload;
  const conversation = composer.conversation, cid = conversation.conversationId;
  if (file.size > 50 * 1024 * 1024) { ctx.toast('Files must be 50 MB or smaller', { kind: 'error' }); return; }
  const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : '';
  if (preview) composer.addAttachment({ type: 'uploading', name: file.name || 'Photo', preview });
  const run = file.type.startsWith('image/') ? ctx.api.uploadImage(file).then((url) => ({ type: 'image', url })) : file.type.startsWith('video/') ? ctx.api.uploadVideo(file, cid).then((item) => ({ type: 'video', url: item.url, preview_url: item.thumbnail_url })) : ctx.api.uploadFile(file, file.name, cid).then((item) => ({ type: 'file', file_id: item.file_id, name: file.name }));
  composer.trackUpload(run.then((attachment) => { if (preview) { const list = composer.draft.value.attachments.filter((item) => item.preview !== preview); composer.draft.value = { ...composer.draft.value, attachments: list }; URL.revokeObjectURL(preview); } composer.addAttachment(attachment); }).catch((error) => { if (preview) URL.revokeObjectURL(preview); ctx.toast(error.message, { kind: 'error' }); }));
}

export default definePlugin({ id: 'uploads', name: 'Uploads', setup(ctx) {
  upload.ctx = ctx;
  const imageAction = (accept, label) => ({ id: `upload-${label.toLowerCase()}`, label, icon: label === 'Photo' ? '▧' : label === 'Video' ? '▶' : '📎', when: () => true, run(composer) { const input = document.createElement('input'); input.type = 'file'; input.accept = accept; input.multiple = label === 'Photo'; input.onchange = () => [...input.files].forEach((file) => upload(file, composer)); input.click(); } });
  ctx.ui.composerAction(imageAction('image/*', 'Photo'));
  ctx.ui.composerAction(imageAction('video/*', 'Video'));
  ctx.ui.composerAction(imageAction('*/*', 'File'));
  ctx.ui.composerAction({ id: 'upload-location', label: 'Location', icon: '⌖', run(composer) { navigator.geolocation?.getCurrentPosition(({ coords }) => composer.addAttachment({ type: 'location', lat: String(coords.latitude), lng: String(coords.longitude), name: 'Shared location' }), (e) => ctx.toast(e.message, { kind: 'error' })); } });
  ctx.ui.composerAccessory({ id: 'upload-drop-zone', order: 30, Component: UploadAccessory });
  ctx.ui.attachmentRenderer('file', ({ attachment, conversation }) => html`<${FileAttachment} attachment=${attachment} conversation=${conversation} ctx=${ctx} />`);
  return () => { upload.ctx = null; };
} });
