const { Telegraf } = require('telegraf');
// Token sin espacios/saltos: un BOT_TOKEN con \n al final funciona en la URL
// de Telegram (el parser los quita) pero su hash no coincide con el vinculado.
const tokenBot = () => String(process.env.BOT_TOKEN || '').trim();
const { registerHandlers } = require('./src/handlers');

let botPromise;

async function getBot() {
  if (!botPromise) {
    botPromise = (async () => {
      const token = tokenBot();
      if (!token) throw new Error('Falta BOT_TOKEN');
      const bot = new Telegraf(token);
      registerHandlers(bot);
      bot.catch((err, ctx) => console.error('Telegram update error', ctx?.updateType, err));
      return bot;
    })();
  }
  return botPromise;
}

async function telegram(method, body) {
  const token = tokenBot();
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const data = await r.json();
  if (!data.ok) throw new Error(data.description || 'Telegram API error');
  return data.result;
}

// Espejo a BOT-CEREBRO Control Bots: copia no bloqueante del mensaje entrante.
// Se autentica con el hash SHA-256 del token (nunca el token). Si falla o el
// bot no está vinculado en el Cerebro, este bot sigue respondiendo igual.
async function espejarACerebro(update, env) {
  try {
    const token = tokenBot();
    if (!token || !(update.message || update.channel_post)) return;
    const hash = [...new Uint8Array(await crypto.subtle.digest(
      'SHA-256', new TextEncoder().encode(token)))]
      .map(x => x.toString(16).padStart(2, '0')).join('');
    const init = { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token_hash: hash, bot_id: token.split(':')[0], update }) };
    // Service binding directo al Cerebro: fetch entre *.workers.dev de la misma
    // cuenta puede no llegar al otro Worker. Sin binding, URL pública.
    const r = env?.CEREBRO
      ? await env.CEREBRO.fetch('https://bot-cerebro/api/espejo', init)
      : await fetch(process.env.CEREBRO_URL || 'https://bot-cerebro.nikrezx5.workers.dev/api/espejo', init);
    const d = await r.json().catch(() => ({}));
    if (!d.ok) console.error('Espejo Cerebro rechazado:', r.status, d.reason || 'sin razon');
  } catch (e) { console.error('Espejo Cerebro error:', e?.message || e); }
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'GET') {
      if (url.pathname === '/health') {
        return Response.json({ ok: true, service: 'verifiedmodels-cloudflare' });
      }
      if (url.pathname === '/set-webhook') {
        if (!process.env.SETUP_SECRET || url.searchParams.get('secret') !== process.env.SETUP_SECRET) {
          return new Response('Unauthorized', { status: 401 });
        }
        const webhookUrl = process.env.WEBHOOK_URL || url.origin + '/telegram';
        const body = { url: webhookUrl, drop_pending_updates: true };
        if (process.env.WEBHOOK_SECRET) body.secret_token = process.env.WEBHOOK_SECRET;
        const result = await telegram('setWebhook', body);
        return Response.json({ ok: true, webhookUrl, result });
      }
      if (url.pathname === '/delete-webhook') {
        if (!process.env.SETUP_SECRET || url.searchParams.get('secret') !== process.env.SETUP_SECRET) {
          return new Response('Unauthorized', { status: 401 });
        }
        const result = await telegram('deleteWebhook', { drop_pending_updates: true });
        return Response.json({ ok: true, result });
      }
      return new Response('VerifiedModels Cloudflare Worker online');
    }

    if (url.pathname !== '/telegram') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

    const secret = process.env.WEBHOOK_SECRET;
    const secretRecibido = request.headers.get('x-telegram-bot-api-secret-token') || '';
    if (secret && secretRecibido !== secret) {
      // Reenvío del proxy de BOT-CEREBRO: se autentica con el hash SHA-256
      // del token de este bot (el Cerebro lo guarda cifrado; nunca viaja el
      // token). Sin esto, el proxy reenviaba sin el secret y este webhook
      // rechazaba todo con 401: el bot dejaba de responder.
      const hashRecibido = request.headers.get('x-cerebro-token-hash') || '';
      const hashPropio = [...new Uint8Array(await crypto.subtle.digest(
        'SHA-256', new TextEncoder().encode(tokenBot())))]
        .map(x => x.toString(16).padStart(2, '0')).join('');
      // También se acepta el hash como secret_token de Telegram: cuando el
      // Cerebro restaura este webhook directo (protección automática) sin
      // conocer WEBHOOK_SECRET, pone secret_token = hash del token y este
      // bot sigue autenticando sin pedirle el secret a Nikki. Sin esto, el
      // webhook restaurado recibía updates sin secret y rechazaba 401.
      if (secretRecibido !== hashPropio && hashRecibido !== hashPropio) {
        return new Response('Unauthorized', { status: 401 });
      }
    }

    try {
      const update = await request.json();
      if (ctx && ctx.waitUntil) ctx.waitUntil(espejarACerebro(update, env));
      else espejarACerebro(update, env);
      const bot = await getBot();
      await bot.handleUpdate(update);
      return new Response('OK');
    } catch (error) {
      console.error('Webhook error:', error);
      return new Response('OK');
    }
  }
};

export default worker;
