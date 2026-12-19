const { getButtonConfig } = require('./config/db');
const { normalizeUrl, sanitizeButtonText, validCustomEmojiId } = require('./utils');

const DEFAULTS = {
  webapp: { text: '💎 Galería Virtual 💎', style: 'primary' },
  modelos: { text: '👑 Lista de Modelos 👑', style: 'danger', callback_data: 'public_modelos' },
  canal_free: { text: '📢 Canal OFICIAL 📢', style: 'success' },
  bueno: { text: '🟢 BUENO', style: 'success' },
  malo: { text: '🔴 MALO', style: 'danger' },
  contacto: { text: '📞 CONTACTO', style: 'primary' }
};

function normalizeStyle(style) {
  return ['primary', 'success', 'danger'].includes(String(style).toLowerCase())
    ? String(style).toLowerCase() : 'primary';
}

async function button(key, extra = {}) {
  const all = await getButtonConfig();
  const section = extra.section ? String(extra.section) : '';
  const cleanExtra = { ...extra };
  delete cleanExtra.section;
  const sectionConfig = section && all[section] && typeof all[section] === 'object' ? all[section] : {};
  const c = Object.assign(
    {},
    DEFAULTS[key] || { text: key, style: 'primary' },
    all[key] || {},
    sectionConfig[key] || {},
    cleanExtra
  );
  const out = {
    text: sanitizeButtonText(c.text, key),
    style: normalizeStyle(c.style),
    ...(c.callback_data ? { callback_data: String(c.callback_data) } : {}),
    ...cleanExtra
  };
  const url = normalizeUrl(cleanExtra.url || c.url);
  if (url) { out.url = url; delete out.callback_data; }
  const webAppUrl = normalizeUrl(cleanExtra.web_app?.url || c.web_app?.url);
  if (webAppUrl) { out.web_app = { url: webAppUrl }; delete out.callback_data; delete out.url; }
  const emojiId = validCustomEmojiId(c.icon_custom_emoji_id);
  if (emojiId) out.icon_custom_emoji_id = emojiId; else delete out.icon_custom_emoji_id;
  return out;
}
async function urlButton(key, url, extra = {}) { return button(key, { url, ...extra }); }
async function webAppButton(key, url, extra = {}) {
  return button(key, { web_app: { url }, ...extra });
}
module.exports = { button, urlButton, webAppButton, DEFAULTS, normalizeStyle };