const { getConfig }=require('./cache');
function envAdmins(){return String(process.env.ADMIN_IDS||process.env.ADMIN_ID||'').split(',').map(x=>x.trim()).filter(Boolean);}
function isOwner(id){const uid=String(typeof id==='object'?(id.from?.id||id.id||''):(id||''));return envAdmins().includes(uid);}
async function isAdmin(id){const uid=String(typeof id==='object'?(id.from?.id||id.id||''):(id||''));if(envAdmins().includes(uid))return true;try{const c=await getConfig();return Array.isArray(c.admins)&&c.admins.map(String).includes(uid);}catch(e){return false;}}
function escapeHtml(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function replaceVars(text,ctx,model){model=model||{};const f=ctx?.from||{},name=f.first_name||'bebé',username=f.username?'@'+f.username:name,full=[f.first_name,f.last_name].filter(Boolean).join(' ')||name,total=Number(model.votosBueno||0)+Number(model.votosMalo||0);const vars={mencion:f.id?'<a href="tg://user?id='+f.id+'">'+escapeHtml(name)+'</a>':escapeHtml(name),nombre:escapeHtml(name),usuario:escapeHtml(username),username:escapeHtml(model.username ? String(model.username).replace(/^@/,'') : username),nombre_completo:escapeHtml(full),perfil:escapeHtml(model.perfil||''),edad:escapeHtml(model.edad??''),nacionalidad:escapeHtml(model.nacionalidad||''),servicios:escapeHtml(model.servicios||''),servicios_lista:escapeHtml(model.servicios_lista||model.servicios||''),Lista_servicios:escapeHtml(model.Lista_servicios||model.servicios_lista||model.servicios||''),descripcion:escapeHtml(model.descripcion||''),canal_free:escapeHtml(model.canal_free||model.canalFree||''),canalFree:escapeHtml(model.canalFree||model.canal_free||''),contacto:escapeHtml(model.contacto||''),votosBueno:Number(model.votosBueno||0),votosMalo:Number(model.votosMalo||0),Votos:Number(model.votos||Number(model.votosBueno||0)+Number(model.votosMalo||0)),total_votos:total,votos:total,porcentaje_bueno:total?Math.round(Number(model.votosBueno||0)*100/total):0,porcentaje_malo:total?Math.round(Number(model.votosMalo||0)*100/total):0,porcentajeBueno:total?Math.round(Number(model.votosBueno||0)*100/total):0,porcentajeMalo:total?Math.round(Number(model.votosMalo||0)*100/total):0,porcentaje_buenos:total?Math.round(Number(model.votosBueno||0)*100/total):0,porcentaje_malos:total?Math.round(Number(model.votosMalo||0)*100/total):0};return String(text||'').replace(/\{([a-zA-Z0-9_]+)\}/g,(_,k)=>Object.prototype.hasOwnProperty.call(vars,k)?vars[k]:'{'+k+'}');}

function normalizeUrl(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  s = s.replace(/^https:?\/{1,}(?=[^/])/, 'https://').replace(/^http:?\/{1,}(?=[^/])/, 'http://');
  if (/^(t\.me|telegram\.me)\//i.test(s)) s = 'https://' + s;
  if (/^@[A-Za-z0-9_]{4,}$/.test(s)) s = 'https://t.me/' + s.slice(1);
  try { const u = new URL(s); return ['http:', 'https:', 'tg:'].includes(u.protocol) ? s : ''; }
  catch (_) { return ''; }
}
function textoConPremiumToHtml(text, entities = [], offsetShift = 0) {
  const source = String(text || '');
  const customs = (Array.isArray(entities) ? entities : [])
    .filter(e => e.type === 'custom_emoji' && e.custom_emoji_id)
    .map(e => ({ ...e, offset: Number(e.offset || 0) - Number(offsetShift || 0) }))
    .filter(e => e.offset >= 0 && e.offset + Number(e.length || 0) <= source.length)
    .sort((a, b) => Number(b.offset || 0) - Number(a.offset || 0));

  let html = source;
  for (const e of customs) {
    const offset = Number(e.offset || 0);
    const length = Number(e.length || 0);
    const base = source.substring(offset, offset + length);
    html =
      html.substring(0, offset) +
      '<tg-emoji emoji-id="' + escapeHtml(e.custom_emoji_id) + '">' +
      escapeHtml(base) +
      '</tg-emoji>' +
      html.substring(offset + length);
  }

  return { html, ids: customs.map(e => String(e.custom_emoji_id)) };
}
function slugify(v){return String(v||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,60)||('plantilla_'+Date.now());}

function sanitizeButtonText(text, fallback = '·', maxCodePoints = 64) {
  let s = String(text ?? '').normalize('NFC');
  // Quitar surrogates solitarios (rompen UTF-8 en Telegram) y controles.
  let clean = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF) {
      const n = s.charCodeAt(i + 1);
      if (n >= 0xDC00 && n <= 0xDFFF) { clean += s[i] + s[i + 1]; i++; }
      continue;
    }
    if (c >= 0xDC00 && c <= 0xDFFF) continue;
    if (c < 0x20 || c === 0x7F) { clean += ' '; continue; }
    clean += s[i];
  }
  clean = clean.replace(/\s+/g, ' ').trim();
  const max = Math.max(1, Number(maxCodePoints) || 64);
  const points = [...clean];
  if (points.length > max) clean = points.slice(0, max - 1).join('').trimEnd() + '…';
  if (!clean) {
    const fb = [...String(fallback ?? '·').normalize('NFC')].slice(0, max).join('').trim();
    return fb || '·';
  }
  return clean;
}
function validCustomEmojiId(v) {
  const s = String(v ?? '').trim();
  return /^\d+$/.test(s) ? s : '';
}
module.exports={isAdmin,isOwner,escapeHtml,replaceVars,textoConPremiumToHtml,detectarFormatoTelegram,prepararTextoTelegram,slugify,normalizeUrl,sanitizeButtonText,validCustomEmojiId};

function detectarFormatoTelegram(text, entities = []) {
  if (Array.isArray(entities) && entities.length) return 'entities';
  const s = String(text || '');
  if (/<(?:b|strong|i|em|u|s|strike|del|code|pre|a\b|tg-emoji\b)[^>]*>/i.test(s)) return 'HTML';
  if (/(^|\\n)\\s*[-*+]\\s+|\\*\\*[^*]+\\*\\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\\[[^\\]]+\\]\\([^)]*\\)/.test(s)) return 'MarkdownV2';
  return 'plain';
}
function prepararTextoTelegram(text, entities = []) {
  const source = String(text || '');
  const formato = detectarFormatoTelegram(source, entities);
  if (formato === 'entities') return { text: source, entities, parse_mode: undefined, formato };
  if (formato === 'HTML') return { text: source, entities: undefined, parse_mode: 'HTML', formato };
  if (formato === 'MarkdownV2') return { text: source, entities: undefined, parse_mode: 'MarkdownV2', formato };
  return { text: source, entities: undefined, parse_mode: undefined, formato };
}
