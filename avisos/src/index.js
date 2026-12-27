/* Pedal: avisos al salir de la app.
   Guarda solo la direccion de avisos del movil y a que segundos hay que avisar. Ni nombres, ni entrenos, ni textos:
   el aviso viaja vacio y el texto lo pone la propia app en el movil. Al acabar, se borra todo. */
import { DurableObject } from 'cloudflare:workers';
const ORIGEN = 'https://carladsilva.github.io', MAX = 60, TOPE = 4 * 3600;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const txt = s => new TextEncoder().encode(s);
/* solo los servidores de avisos de Apple, Google, Mozilla y Microsoft */
const vale = (u, env) => { try { const x = new URL(u); if (env.PRUEBAS && u.startsWith(env.PRUEBAS)) return true; return x.protocol === 'https:' && u.length < 1000 && (x.hostname === 'fcm.googleapis.com' || ['.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com'].some(d => x.hostname.endsWith(d))) } catch { return false } };

export class Aviso extends DurableObject {
  /* la pareja de llaves se crea sola la primera vez y no sale de aqui */
  async llaves() {
    let k = await this.ctx.storage.get('llaves');
    if (!k) await this.ctx.blockConcurrencyWhile(async () => {
      k = await this.ctx.storage.get('llaves'); if (k) return;
      const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k = { priv: await crypto.subtle.exportKey('jwk', p.privateKey), pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)) };
      await this.ctx.storage.put('llaves', k);
    });
    return k;
  }
  async publica() { return (await this.llaves()).pub }
  async firma(destino) {
    const k = await this.llaves(), c = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const t = b64(txt(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64(txt(JSON.stringify({ aud: destino, exp: Math.floor(Date.now() / 1000) + 8 * 3600, sub: ORIGEN + '/pedal/' })));
    return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, c, txt(t)))}, k=${k.pub}`;
  }
  /* un objeto por movil: el ultimo plan sustituye al anterior; lista vacia = cancelar */
  async plan(s, n, en, firma) {
    const a = await this.ctx.storage.get('plan'); if (a && a.n > n) return;
    const t0 = Date.now(), t = en.map(x => t0 + x * 1000).sort((x, y) => x - y);
    await this.ctx.storage.delete('ult'); await this.ctx.storage.put('plan', { s, n, t, firma });
    /* cancelado: se recuerda un rato por si llega tarde un plan anterior, y luego se borra */
    await this.ctx.storage.setAlarm(t.length ? t[0] : t0 + 6e5);
  }
  /* que contesto el servidor de avisos la ultima vez, para el boton de probar */
  async ultimo() { return (await this.ctx.storage.get('ult')) || null }
  async alarm() {
    const p = await this.ctx.storage.get('plan'); if (!p || !p.t.length) return this.ctx.storage.deleteAll();
    const ya = Date.now() + 500, q = p.t.filter(x => x > ya), toca = q.length < p.t.length;
    /* primero se apunta lo que queda, para que un fallo no repita avisos */
    await this.ctx.storage.put('plan', { ...p, t: q }); await this.ctx.storage.setAlarm(q.length ? q[0] : Date.now() + 6e5);
    if (!toca) return;
    for (let i = 0; i < 2; i++) {
      let r; try { r = await fetch(p.s, { method: 'POST', headers: { TTL: '120', Urgency: 'high', Authorization: p.firma } }) } catch { continue }
      const d = r.ok ? '' : (await r.text()).slice(0, 120);
      if (r.status === 404 || r.status === 410) await this.ctx.storage.put('plan', { ...p, t: [] });
      await this.ctx.storage.put('ult', { st: r.status, d, t: Date.now() });
      if (r.status === 404 || r.status === 410) return this.ctx.storage.setAlarm(Date.now() + 6e5);
      if (r.ok || r.status < 500) { if (!r.ok) console.log('aviso rechazado', r.status, d); return }
    }
  }
}

export default {
  async fetch(q, env) {
    const u = new URL(q.url), o = q.headers.get('Origin'), /* 'null': la pagina no manda referente y algunos navegadores ocultan entonces el origen */
      bien = o === ORIGEN || o === 'null' || (env.PRUEBAS && /^http:\/\/127\.0\.0\.1:/.test(o || ''));
    const h = { 'Access-Control-Allow-Origin': bien ? o : ORIGEN, Vary: 'Origin', 'Cache-Control': 'no-store' }, di = (t, s = 200) => new Response(t, { status: s, headers: h });
    if (q.method === 'OPTIONS') return new Response(null, { headers: { ...h, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type' } });
    const ll = () => env.AVISO.get(env.AVISO.idFromName('llaves'));
    if (q.method === 'GET' && u.pathname === '/clave') return di(await ll().publica());
    if (q.method === 'GET' && u.pathname === '/') return di('Pedal avisos: funcionando.');
    if (q.method !== 'POST' || !['/plan', '/estado'].includes(u.pathname)) return di('No existe', 404);
    if (!bien) return di('Origen no permitido', 403);
    let j; try { const t = await q.text(); if (t.length > 4000) throw 0; j = JSON.parse(t) } catch { return di('Mal formado', 400) }
    if (u.pathname === '/estado') return j && vale(j.s, env) ? di(JSON.stringify(await env.AVISO.get(env.AVISO.idFromName(j.s)).ultimo())) : di('Datos no validos', 400);
    if (!j || !vale(j.s, env) || !Number.isFinite(j.n) || !Array.isArray(j.en) || j.en.length > MAX || !j.en.every(x => Number.isFinite(x) && x >= 0 && x <= TOPE)) return di('Datos no validos', 400);
    await env.AVISO.get(env.AVISO.idFromName(j.s)).plan(j.s, Math.min(j.n, Date.now() + 6e4), j.en, j.en.length ? await ll().firma(new URL(j.s).origin) : '');
    return di('ok');
  }
};
