const { test } = require('node:test');
const assert = require('node:assert/strict');
const { detectIntent } = require('../dist/voice/intent');
const { VoiceAiClient } = require('../dist/integrations/voice-ai.client');

// Mêmes cas que apps/voice-ai/tests/test_intent.py
const CASES = [
  ['ey', 'confirm'],
  ['Eyh behi', 'confirm'],
  ['Oui je confirme', 'confirm'],
  ['ey nconfirmi el commande', 'confirm'],
  ['باهي', 'confirm'],
  ['إيه نعم', 'confirm'],
  ['je confirme le colis', 'confirm'],
  ['le', 'cancel'],
  ['Non merci', 'cancel'],
  ['nbattel', 'cancel'],
  ['لا', 'cancel'],
  ['ma nhebech, nbattelha', 'cancel'],
  ["ey ama nbaddel l'adresse", 'change_address'],
  ["Je veux changer l'adresse", 'change_address'],
  ['نبدل العنوان', 'change_address'],
  ['chkoun enti ?', 'unclear'],
  ['', 'unclear'],
  ['إيه، باهي.', 'confirm'],
  ['إييه', 'confirm'],
  ['أيوا', 'confirm'],
  ['نأكّد', 'confirm'],
  ['إيه نكونفيرمي', 'confirm'],
  ['كنفرمي', 'confirm'],
  ['وي، كونفيرمي', 'confirm'],
  ['لا، نبطّل', 'cancel'],
  ['نبطلها', 'cancel'],
  ['ما نحبش', 'cancel'],
  ['مانحبهاش', 'cancel'],
  ['نبدّل العنوان', 'change_address'],
  ['موش باهي', 'unclear'],
  ['mouch behi', 'unclear'],
  ['ما نكونفيرميش', 'unclear'],
  ['Amém.', 'unclear'],
  ['شكرا', 'unclear'],
  ['انبطل', 'cancel'],
  ['انأكد', 'confirm'],
  ['انبدل', 'change_address'],
  ['ابعثهالي', 'confirm'],
  ['ما تبعثهاليش', 'unclear'],
  // Vraie note vocale « ey, nconfirmi » du 24/12, annulée à tort par l'IA
  ['نهيّن، كون فرمي.', 'confirm'],
  ['ما كون فرمي', 'unclear'],
  ['ما نكونفيرمي', 'unclear'],
];
for (const [text, expected] of CASES) {
  test(`« ${text} » → ${expected}`, () => assert.equal(detectIntent(text).intent, expected));
}

test('la transcription impose l’arabe, sauf GROQ_STT_LANGUAGE=auto', async () => {
  const realFetch = global.fetch;
  const sent = [];
  process.env.GROQ_API_KEY = 'test';
  delete process.env.GROQ_STT_LANGUAGE;
  global.fetch = async (_url, init) => (sent.push(init.body.get('language')), assert.ok(init.body.get('prompt')), Response.json({ text: ' إيه باهي ' }));
  try {
    const result = await new VoiceAiClient().understand(Buffer.from('x'), 'a.webm', 'audio/webm');
    assert.equal(result.intent, 'confirm');
    process.env.GROQ_STT_LANGUAGE = 'auto';
    await new VoiceAiClient().transcribe(Buffer.from('x'), 'a.webm', 'audio/webm');
    assert.deepEqual(sent, ['ar', null]);
  } finally {
    global.fetch = realFetch;
  }
});

/** Remplace Groq : transcription puis avis de l'IA. */
async function withGroq({ stt, llm }, run) {
  const realFetch = global.fetch;
  const calls = [];
  process.env.GROQ_API_KEY = 'test';
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.includes('/audio/')) return Response.json(stt);
    if (llm instanceof Error) throw llm;
    return typeof llm === 'number' ? new Response('limite', { status: llm }) : Response.json({ choices: [{ message: { content: llm } }] });
  };
  try {
    return await run(new VoiceAiClient(), calls);
  } finally {
    global.fetch = realFetch;
  }
}
const audio = [Buffer.from('x'), 'a.webm', 'audio/webm'];

test('IA consultée seulement si aucun mot-clé n’est trouvé', () =>
  withGroq({ llm: '{"intent":"change_address"}' }, async (client, calls) => {
    assert.equal((await client.classify('نأكّد')).intent, 'confirm');
    assert.equal((await client.classify('موش باهي')).intent, 'unclear');
    assert.equal((await client.classify('؟!')).intent, 'unclear');
    assert.equal(calls.length, 0);
    assert.deepEqual(await client.classify('بدا نرن وين'), { text: 'بدا نرن وين', intent: 'change_address', confidence: 0.7 });
    assert.equal(calls.length, 1);
  }));

test('voix sans mot-clé : l’IA seule ne confirme ni n’annule jamais', async () => {
  const stt = { text: 'بدا نرن وين' };
  for (const [guess, expected] of [['confirm', 'unclear'], ['cancel', 'unclear'], ['change_address', 'change_address']])
    await withGroq({ stt, llm: JSON.stringify({ intent: guess }) }, async (client) =>
      assert.equal((await client.understand(...audio)).intent, expected));
});

test('IA en panne, limitée ou réponse invalide : « pas compris », jamais d’erreur', async () => {
  for (const llm of [429, 500, new Error('réseau'), 'pas du json', '{"intent":"autre"}', '{}'])
    await withGroq({ llm }, async (client) => assert.equal((await client.classify('chkoun enti ?')).intent, 'unclear'));
});

test('silence ou vocabulaire recopié par Whisper : ignoré, sans consulter l’IA', async () => {
  const silence = { text: 'نأكّد', segments: [{ text: 'نأكّد', no_speech_prob: 0.9, avg_logprob: -1.4 }] };
  const echo = { text: 'إيه، باهي، نأكّد، ابعثهالي، لا، نبطّل، نبدّل العنوان' };
  for (const stt of [silence, echo])
    await withGroq({ stt, llm: '{"intent":"confirm"}' }, async (client, calls) => {
      assert.deepEqual(await client.understand(...audio), { text: '', intent: 'unclear', confidence: 0 });
      assert.equal(calls.length, 1);
    });
  const voice = { text: 'x', segments: [{ text: ' إيه نأكّد', no_speech_prob: 0.05, avg_logprob: -0.3 }] };
  await withGroq({ stt: voice }, async (client) => assert.equal((await client.understand(...audio)).intent, 'confirm'));
});
