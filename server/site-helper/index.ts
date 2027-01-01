// Website help assistant for "Doctor, your Assistant".
// Explains Doctor, your Assistant, Second Opinion (ಮತ್ತೊಂದು Opinion) and BAPU. No bookings, no payments, no medical advice.
// Cost control: each visitor gets PER questions a day, the whole site TOTAL a day (counted in site_helper_usage).
// Privacy: no chat text is stored anywhere. The only thing kept is a one-way hash of the visitor's
// connection with today's date, for counting, deleted after 7 days.
// Only the website's own addresses may call it: the list below, plus SITE_ORIGINS (comma list, a server secret)
// for the final domain once it is known.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { SYSTEM } from './prompt.ts';

const MODEL = 'claude-opus-5-6';
const PER = 12;      // questions per visitor per day
const TOTAL = 150;   // questions for the whole website per day
const LANGS: Record<string, string> = { en: 'English', kn: 'Kannada', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', mr: 'Marathi' };

const BUILT_IN = ['https://krishnaglendale-cmd.github.io', 'https://doctorassistants.com', 'https://www.doctorassistants.com', 'https://doctorsassistants.com', 'https://www.doctorsassistants.com', 'https://doctorassistants.netlify.app', 'https://doctorassistants-site.pages.dev', 'https://doctorassistants.pages.dev'];
function origins(): string[] {
  return BUILT_IN.concat((Deno.env.get('SITE_ORIGINS') || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean));
}
function cors(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin || 'null',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
function clean(s: string) {
  return s.replace(/\bclaude\b/gi, 'AI').replace(/\banthropic\b/gi, 'AI').trim();
}

Deno.serve(async (req: Request) => {
  const origin = (req.headers.get('origin') || '').replace(/\/$/, '');
  const okOrigin = origin && origins().includes(origin);
  const h = cors(okOrigin ? origin : '');
  const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  if (req.method !== 'POST') return out({ error: 'not_allowed' }, 405);
  if (!okOrigin) return out({ error: 'not_allowed' }, 403);

  let body: any;
  try { body = await req.json(); } catch (_e) { return out({ error: 'bad_request' }, 400); }
  const lang = LANGS[String(body?.lang || 'en')] ? String(body.lang) : 'en';
  // Only the last 8 turns, each cut short, so one visitor can't run up a large bill.
  const raw: any[] = Array.isArray(body?.messages) ? body.messages.slice(-8) : [];
  const msgs = raw
    .map((m) => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: String(m?.content || '').slice(0, 600).trim() }))
    .filter((m) => m.content);
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return out({ error: 'bad_request' }, 400);
  msgs[msgs.length - 1].content = `[Visitor's chosen language: ${LANGS[lang]}]\n${msgs[msgs.length - 1].content}`;

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const who = await sha(`${ip}|${new Date().toISOString().slice(0, 10)}|site-helper`);
  const take = await admin.rpc('site_helper_take', { p_who: who, p_per: PER, p_total: TOTAL });
  if (take.error) return out({ error: 'busy' }, 503);
  if (take.data !== 'ok') return out({ error: take.data }, 429);

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return out({ error: 'busy' }, 503);
  try {
    const client = new Anthropic({ apiKey: key });
    const msg: any = await (client.beta.messages as any).stream({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: msgs,
    }).finalMessage();
    if (msg.stop_reason === 'refusal') return out({ answer: '', error: 'refused' });
    const text = (msg.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n');
    return out({ answer: clean(text).slice(0, 1500) });
  } catch (e) {
    console.error('site-helper failed', e instanceof Error ? e.message : String(e));
    return out({ error: 'busy' }, 503);
  }
});
