// Infinitian helper judge: run this on a PC that has Ollama, to judge players' answers with a local model.
// It opens ONE outgoing connection to the game server and answers the judge questions it receives.
// It opens no ports and has no access to the game's code, files or settings. Close it any time; the game falls back to other judges.
//
//   Windows (PowerShell):  $env:HUB_KEY="the key you were given"; node pc-judge.mjs
//   Mac / Linux:           HUB_KEY="the key you were given" node pc-judge.mjs
//
// Optional: HUB_MODEL (default qwen2.5:14b), OLLAMA_URL (default http://127.0.0.1:11434). Needs Node.js 22 or newer.
const SERVER = process.env.HUB_URL || 'wss://deepcut-answers.logankao99.workers.dev/hub';
const KEY = process.env.HUB_KEY, MODEL = process.env.HUB_MODEL || 'qwen2.5:14b', OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
if (!KEY) { console.error('Set HUB_KEY first (see the top of this file).'); process.exit(1) }
if (typeof WebSocket !== 'function') { console.error('This needs Node.js 22 or newer: https://nodejs.org'); process.exit(1) }
const now = () => new Date().toLocaleTimeString();
let done = 0;

function connect() {
  const ws = new WebSocket(SERVER + '?key=' + encodeURIComponent(KEY));
  let ping, opened = false;
  ws.onopen = () => { opened = true; console.log(now(), 'Connected. Judging with', MODEL, '- leave this window open.'); ping = setInterval(() => ws.send('ping'), 30000) };
  ws.onmessage = async e => {
    if (e.data === 'pong') return;
    let m; try { m = JSON.parse(e.data) } catch { return }
    if (!Array.isArray(m.messages)) return;
    const t = Date.now();
    try {
      const r = await fetch(OLLAMA + '/v1/chat/completions', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, messages: m.messages, max_tokens: 1500, temperature: 0 }),
      });
      if (!r.ok) throw new Error('Ollama said ' + r.status + (r.status === 404 ? ` (run: ollama pull ${MODEL})` : ''));
      const text = (await r.json()).choices?.[0]?.message?.content || '';
      if (ws.readyState === 1) ws.send(JSON.stringify({ id: m.id, text }));
      console.log(now(), `Judged an answer in ${((Date.now() - t) / 1000).toFixed(1)} s (${++done} so far)`);
    } catch (err) { console.log(now(), 'Could not reach Ollama:', err.message, '- is Ollama running?') }
  };
  ws.onclose = e => {
    clearInterval(ping);
    console.log(now(), opened ? 'Disconnected.' : 'Could not connect (wrong key, or the server is not set up yet).', 'Trying again in 10 s…');
    setTimeout(connect, 10000);
  };
  ws.onerror = () => {};
}
connect();
