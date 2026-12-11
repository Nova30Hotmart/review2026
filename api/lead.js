// Recibe el formulario del Review 2026 (cuenta de Hotmart + correo) y crea/actualiza el contacto en Brevo.
// Variables de entorno en Vercel: BREVO_API_KEY (de la cuenta Hotmart) y BREVO_LIST_ID.
const clip = (v, n = 200) => String(v ?? '').trim().slice(0, n);

const ALLOWED = /^https:\/\/([a-z0-9-]+\.)*(hotmart\.app|hotmart\.com|hotmartcomunidades\.com)$/i;

module.exports = async (req, res) => {
  // CORS: permite que la versión de Launchpad (hotmart.app) use este mismo endpoint.
  const origin = req.headers.origin || '';
  if (ALLOWED.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  const email = clip(b.correo, 254).toLowerCase();
  const cuenta = clip(b.cuenta, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || cuenta.length < 2 || b.privacidad !== true) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }

  const key = process.env.BREVO_API_KEY;
  const listId = Number(process.env.BREVO_LIST_ID);
  if (!key || !listId) {
    console.error('Faltan BREVO_API_KEY o BREVO_LIST_ID');
    return res.status(500).json({ ok: false, error: 'not_configured' });
  }

  const now = new Date().toISOString();
  const attributes = {
    CUENTA: cuenta,
    EVENTO: 'Review 2026',
    CONSENTIMIENTO: 'si',
    CONSENTIMIENTO_FECHA: now,
    CONSENTIMIENTO_TEXTO: 'Acepto el aviso de privacidad de Hotmart.',
    OPT_IN: b.comunicaciones === true,
    UTM_SOURCE: clip(b.utm_source, 100),
    UTM_MEDIUM: clip(b.utm_medium, 100),
    UTM_CAMPAIGN: clip(b.utm_campaign, 100),
    UTM_CONTENT: clip(b.utm_content, 100),
    UTM_TERM: clip(b.utm_term, 100),
  };
  for (const k of Object.keys(attributes)) if (attributes[k] === '') delete attributes[k];

  try {
    const r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email, attributes, listIds: [listId], updateEnabled: true }),
    });
    if (!r.ok && r.status !== 204) {
      console.error('Brevo', r.status, await r.text());
      return res.status(502).json({ ok: false, error: 'brevo' });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Brevo fetch', e);
    return res.status(502).json({ ok: false, error: 'brevo' });
  }
};
