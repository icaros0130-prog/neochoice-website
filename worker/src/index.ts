interface Env {
  RESEND_API_KEY: string;
  ALLOWED_ORIGIN: string;
  NOTIFICATION_TO: string;
  NOTIFICATION_FROM: string;
  CONTACT_LIMITER: RateLimit;
}

interface ContactPayload {
  name: string;
  company?: string;
  email: string;
  region: string;
  needs: string[];
  details: string;
  consent: boolean;
  website?: string;
}

const allowedNeeds = new Set(['日本商品引進台灣', '台灣商品進軍日本', 'Makuake／ZecZec 募資', '品牌商業合作', '其他']);
const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function reply(status: number, message: string, origin?: string): Response {
  const headers = new Headers(jsonHeaders);
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Vary', 'Origin');
  return new Response(JSON.stringify({ message }), { status, headers });
}

function isText(value: unknown, max: number, min = 1): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') || '';
    const allowedOrigin = env.ALLOWED_ORIGIN.replace(/\/$/, '');
    if (origin && origin !== allowedOrigin) return reply(403, '不允許的來源。');
    if (request.method === 'OPTIONS') {
      if (!origin || origin !== allowedOrigin) return reply(403, '不允許的來源。');
      return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } });
    }
    if (new URL(request.url).pathname !== '/api/contact') return reply(404, '找不到此端點。', origin === allowedOrigin ? allowedOrigin : undefined);
    if (request.method !== 'POST') return reply(405, '僅接受 POST 請求。', origin === allowedOrigin ? allowedOrigin : undefined);
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return reply(415, '請使用 JSON 格式送出。', allowedOrigin);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rate = await env.CONTACT_LIMITER.limit({ key: ip });
    if (!rate.success) return reply(429, '送出次數過多，請稍後再試。', allowedOrigin);

    let data: ContactPayload;
    try {
      const raw = await request.text();
      if (raw.length > 12000) return reply(413, '表單內容過長。', allowedOrigin);
      data = JSON.parse(raw) as ContactPayload;
    } catch {
      return reply(400, '表單格式錯誤。', allowedOrigin);
    }
    if (typeof data.website === 'string' && data.website.trim()) return reply(200, '已收到。', allowedOrigin);
    const emailValid = isText(data.email, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim());
    const needsValid = Array.isArray(data.needs) && data.needs.length > 0 && data.needs.length <= allowedNeeds.size && data.needs.every((need) => allowedNeeds.has(need));
    if (!isText(data.name, 100) || !emailValid || !isText(data.region, 100) || !needsValid || !isText(data.details, 5000, 10) || data.consent !== true || (data.company !== undefined && !isText(data.company, 150))) {
      return reply(400, '請確認必填欄位與內容格式。', allowedOrigin);
    }
    if (!env.RESEND_API_KEY) return reply(503, '表單郵件服務尚未完成設定，請直接寄信聯絡我們。', allowedOrigin);

    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
    const details = escapeHtml(data.details.trim()).replace(/\n/g, '<br>');
    const safe = {
      name: escapeHtml(data.name.trim()), company: escapeHtml((data.company || '未提供').trim()),
      email: escapeHtml(data.email.trim()), region: escapeHtml(data.region.trim()), needs: data.needs.map(escapeHtml).join('、'), details,
    };
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.NOTIFICATION_FROM,
        to: [env.NOTIFICATION_TO],
        reply_to: data.email.trim(),
        subject: `NeoChoice 合作諮詢｜${data.name.trim().slice(0, 70)}`,
        html: `<h2>收到新的合作諮詢</h2><p><strong>姓名：</strong>${safe.name}</p><p><strong>公司：</strong>${safe.company}</p><p><strong>Email：</strong>${safe.email}</p><p><strong>國家／地區：</strong>${safe.region}</p><p><strong>合作需求：</strong>${safe.needs}</p><p><strong>合作內容：</strong><br>${details}</p>`,
        text: `姓名：${data.name.trim()}\n公司：${(data.company || '未提供').trim()}\nEmail：${data.email.trim()}\n國家／地區：${data.region.trim()}\n合作需求：${data.needs.join('、')}\n合作內容：\n${data.details.trim()}`,
      }),
    });
    if (!sent.ok) {
      console.error('Resend request failed with status', sent.status);
      return reply(502, '目前無法送出表單通知，請稍後再試或直接寄信聯絡我們。', allowedOrigin);
    }
    return reply(200, '已收到您的合作諮詢。', allowedOrigin);
  },
} satisfies ExportedHandler<Env>;
