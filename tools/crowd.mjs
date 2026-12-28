// 사람이 몰린 것처럼 진짜 연결을 많이 연다. 서버: npm run crowd.  node tools/crowd.mjs [사람 수=1000] [머무는 초=60]
import net from 'node:net';
const N = +(process.argv[2] ?? 1000), stay = +(process.argv[3] ?? 60), all = new Set(); let ok = 0, bad = 0, last = '', why = {};
const one = i => new Promise(done => {
  const s = net.connect({ host: '127.0.0.1', port: 8787, localAddress: `127.0.0.${2 + (i / 6000 | 0)}` }, () => s.write('GET / HTTP/1.1\r\nHost: localhost:8787\r\nOrigin: http://localhost:5212\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ' + Buffer.from(String(i).padStart(16, '0')).toString('base64') + '\r\n\r\n'));
  let up = false; const end = k => { if (!up) { bad++; why[k] = (why[k] ?? 0) + 1; } all.delete(s); done(); };
  s.on('data', d => { if (!up) { if (!d.toString('latin1').startsWith('HTTP/1.1 101')) { end(d.toString('latin1').slice(0, 12)); return s.destroy(); } up = true; ok++; all.add(s); done(); } if (i === 0) last = d.toString('latin1').replace(/[^0-9]/g, ' ').trim().split(/\s+/).pop(); });
  s.on('error', e => end(e.code)); s.on('close', () => end('close'));
});
const t = Date.now(); let i = 0; await Promise.all(Array.from({ length: 64 }, async () => { while (i < N) { await one(i++); if (i % 2000 === 0) console.log(i, '열림', ok, '실패', bad, (Date.now() - t) / 1000 + '초'); } }));
console.log('다 열림', ok, '실패', bad, JSON.stringify(why), (Date.now() - t) / 1000 + '초'); await new Promise(r => setTimeout(r, 5000)); console.log('서버가 알려 준 사람 수', last, '살아 있는 연결', all.size);
await new Promise(r => setTimeout(r, stay * 1000)); process.exit();
