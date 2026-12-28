// 지금 정원에 함께 있는 사람 수를 알려 주는 작은 서버(Cloudflare Worker + Durable Object).
// 주고받는 것은 사람 수 하나뿐이다. 이름도, 번호도, 주소도 적지 않는다.
import { DurableObject } from 'cloudflare:workers';

const FULL = 32768; // Durable Object 하나가 붙들 수 있는 연결 수의 한계
const HOME = /^https:\/\/kjt7942\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export default {
  fetch(request, env) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('정원의 불빛', { status: 426 });
    if (!HOME.test(request.headers.get('Origin') ?? '')) return new Response(null, { status: 403 });
    return env.GARDEN.get(env.GARDEN.idFromName('garden')).fetch(request);
  },
};

export class Garden extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.n = ctx.getWebSockets().length; } // 잠들었다 깨도 연결은 남아 있다
  fetch() {
    if (this.n >= FULL) return new Response(null, { status: 503 });
    const { 0: guest, 1: here } = new WebSocketPair(); this.ctx.acceptWebSocket(here); this.n++; here.send(String(this.n)); this.tell();
    return new Response(null, { status: 101, webSocket: guest });
  }
  /** 드나듦을 모아 한 번에 알린다. 사람이 많을수록 뜸하게(가득 차면 약 3초) */
  tell() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined; const all = this.ctx.getWebSockets().filter(w => w.readyState === WebSocket.OPEN); this.n = all.length; if (this.n === this.told) return;
      this.told = this.n; const word = String(this.n); for (const w of all) try { w.send(word); } catch {}
    }, Math.max(500, this.n * 0.1));
  }
  webSocketMessage(ws) { ws.close(1008); } // 손님은 말하지 않는다. 받는 말만 요금과 한도를 쓴다
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} this.tell(); }
  webSocketError() { this.tell(); }
}
