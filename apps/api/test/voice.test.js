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
];
for (const [text, expected] of CASES) {
  test(`« ${text} » → ${expected}`, () => assert.equal(detectIntent(text).intent, expected));
}

test('la transcription impose l’arabe, sauf GROQ_STT_LANGUAGE=auto', async () => {
  const realFetch = global.fetch;
  const sent = [];
  process.env.GROQ_API_KEY = 'test';
  delete process.env.GROQ_STT_LANGUAGE;
  global.fetch = async (_url, init) => (sent.push(init.body.get('language')), Response.json({ text: ' إيه باهي ' }));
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
