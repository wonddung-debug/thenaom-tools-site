/* 콘텐츠 작업실(card) 빠른 창구 — 12/22
   글의 원본은 지금처럼 구글(카드 콘텐츠 DB)에 있고, 여기(클라우드플레어 D1)에는 빠른 복사본을 둬요.
   - 목록 · 글 열기: 복사본이 있으면 바로 주고, 없으면 구글에서 받아 주면서 복사해 둬요.
   - 저장 · 새 글 · 삭제: 언제나 구글에 먼저 하고, 구글이 됐다고 한 것만 복사본에 반영해요.
   - 로그인은 구글이 확인해 준 것만 한 시간 동안 믿어요. 여기에는 비밀 열쇠가 없어요.
     한 시간 넘게 쉬었다가 처음 열 때(12/23): 전에 확인받은 기기면 30초만 먼저 열어 주고, 그 사이 구글 확인이 다시 되면 이어서 믿어요.
     확인이 안 되면 30초 뒤부터는 다시 구글이 확인해 줄 때까지 닫혀요.
   - 새 글을 만들면 복사본 목록도 바로 맞춰 둬요 (다른 기기에서 열자마자 새 글이 보이게, 12/23).
   - 이 창구가 안 되면 card 화면이 알아서 구글에 직접 물어봐요. */
const GS = "https://script.google.com/macros/s/AKfycbwQtPzfIsBXg35L73JXeZtmOBG8BIEr4p8eY3YNBIPpMm4InReoFifpLu3-i8mHECreFg/exec";
const ACTIONS = ["boot", "getMany", "update", "create", "delete"];
const TOK_MS = 3600000;
const REST_MS = 30 * 86400000;      /* 마지막 확인 뒤 이만큼(30일) 안에 다시 온 기기만 먼저 열어 줘요 */
const OPEN_MS = 30000;              /* 먼저 열어 주는 시간 */
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS tok(h TEXT PRIMARY KEY, uid TEXT, exp INTEGER)",
  "CREATE TABLE IF NOT EXISTS meta(uid TEXT PRIMARY KEY, srv TEXT, ver TEXT, x TEXT, warm INTEGER DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS lst(uid TEXT, id TEXT, upd TEXT, j TEXT, PRIMARY KEY(uid, id))",
  "CREATE INDEX IF NOT EXISTS lst_id ON lst(id)",
  "CREATE TABLE IF NOT EXISTS full(id TEXT PRIMARY KEY, upd TEXT, j TEXT)",
  "CREATE TABLE IF NOT EXISTS gone(id TEXT PRIMARY KEY, at INTEGER)"
];
const HEAD = {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"};
const reply = (p, result) => new Response(JSON.stringify({type:"CARD_DB_RESPONSE", requestId:String(p.requestId || ""), result}), {headers:HEAD});
async function sha(s){
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function google(p){
  const body = new URLSearchParams();
  body.set("mode", "json"); body.set("payload", JSON.stringify(p));
  const r = await fetch(GS, {method:"POST", body, redirect:"follow"});
  const text = await r.text();
  let d = null;
  try{ d = JSON.parse(text); }catch(e){}
  if(!d || d.type !== "CARD_DB_RESPONSE") throw new Error("google " + r.status);
  return {text, result:d.result || {}};
}
/* 복사본 일이 잘못돼도 card 에 주는 답은 그대로 나가게 */
async function quiet(db, fn){
  try{ await fn(); }
  catch(e){
    if(/no such table/i.test(String(e && e.message))){ try{ await db.batch(SCHEMA.map(s => db.prepare(s))); await fn(); }catch(e2){} }
  }
}
/* 로그인 확인과 내용 읽기를 한 번에 물어봐요 (저장소까지 여러 번 오가지 않게). 확인이 안 되면 null
   exp 칸: 0보다 크면 ‘이 시각까지 믿음’, 0보다 작으면 ‘쉬다 온 기기에 이 시각까지만 먼저 열어 줌’(한 번 쓰면 구글이 다시 확인해 줄 때까지 끝) */
async function readTrusted(db, h, uid, qs){
  const now = Date.now();
  const r = await db.batch([db.prepare("SELECT uid, exp FROM tok WHERE h=?1").bind(h)].concat(qs));
  const t = r[0].results[0];
  if(!t || t.uid !== uid) return null;
  let ok = t.exp > now || -t.exp > now;
  if(!ok && t.exp > now - REST_MS){
    /* 한 시간 넘게 쉬다 온 기기: 표시를 ‘먼저 열어 줌’으로 바꾸고(같이 온 다른 요청과 겹쳐도 한 번만), 바뀐 표시를 다시 읽어 확인해요 */
    const g = await db.batch([
      db.prepare("UPDATE tok SET exp=?2 WHERE h=?1 AND exp=?3").bind(h, -(now + OPEN_MS), t.exp),
      db.prepare("SELECT exp FROM tok WHERE h=?1").bind(h)]);
    const e = g[1].results[0], n2 = Date.now();
    ok = !!e && (e.exp > n2 || -e.exp > n2);
  }
  return ok ? r.slice(1).map(x => x.results || []) : null;
}
/* 구글이 준 목록을 복사본에 맞춰 넣기 (바뀐 줄만 적어요) */
async function keepList(db, uid, r){
  const list = JSON.stringify(r.contents || []);
  const x = Object.assign({}, r); delete x.contents; delete x.channels;
  await db.batch([
    db.prepare("DELETE FROM gone WHERE at < ?1").bind(Date.now() - 600000),
    db.prepare("INSERT INTO lst(uid,id,upd,j) SELECT ?1, json_extract(value,'$.id'), json_extract(value,'$.updatedAt'), value FROM json_each(?2) WHERE json_extract(value,'$.id') NOT IN (SELECT id FROM gone)"
      + " ON CONFLICT(uid,id) DO UPDATE SET upd=excluded.upd, j=excluded.j WHERE excluded.upd >= lst.upd AND excluded.j <> lst.j").bind(uid, list),
    db.prepare("DELETE FROM lst WHERE uid=?1 AND id NOT IN (SELECT json_extract(value,'$.id') FROM json_each(?2))").bind(uid, list),
    db.prepare("INSERT INTO meta(uid,srv,ver,x) VALUES(?1,?2,?3,?4) ON CONFLICT(uid) DO UPDATE SET srv=excluded.srv, ver=excluded.ver, x=excluded.x WHERE excluded.srv >= meta.srv")
      .bind(uid, String(r.serverTime || new Date().toISOString()), String(r.chVer || ""), JSON.stringify(x))
  ]);
}
async function keepFull(db, contents){
  const ok = (contents || []).filter(c => c && c.id && c.updatedAt && c.rawText !== undefined && Array.isArray(c.posts));
  if(!ok.length) return;
  await db.prepare("INSERT INTO full(id,upd,j) SELECT json_extract(value,'$.id'), json_extract(value,'$.updatedAt'), value FROM json_each(?1) WHERE true"
    + " ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, j=excluded.j WHERE excluded.upd >= full.upd").bind(JSON.stringify(ok)).run();
}
/* 아직 복사본이 없거나 오래된 글을 최근 것부터 12개씩 미리 받아 둬요 */
async function warm(db, p, uid){
  const now = Date.now();
  const g = await db.prepare("UPDATE meta SET warm=?2 WHERE uid=?1 AND warm < ?3").bind(uid, now, now - 15000).run();
  if(!g.meta || !g.meta.changes) return;
  const q = await db.prepare("SELECT l.id FROM lst l LEFT JOIN full f ON f.id=l.id WHERE l.uid=?1 AND (f.id IS NULL OR f.upd < l.upd) ORDER BY l.upd DESC LIMIT 12").bind(uid).all();
  const ids = (q.results || []).map(r => r.id);
  if(!ids.length) return;
  const r = await google({action:"getMany", ids, userId:p.userId, token:p.token, requestId:"w" + now});
  if(r.result.ok) await keepFull(db, r.result.contents);
}
/* 새 글을 만든 뒤: 구글에서 목록을 한 번 받아 복사본 목록을 맞춰 둬요 (다른 기기가 열자마자 새 글이 보이게) */
async function relist(db, p, uid){
  const m = await db.prepare("SELECT ver FROM meta WHERE uid=?1").bind(uid).first();
  const g = await google({action:"boot", lite:1, chVer:String((m && m.ver) || ""), userId:p.userId, token:p.token, requestId:"n" + Date.now()});
  if(g.result.ok) await keepList(db, uid, g.result);
}
export async function onRequestPost(ctx){
  const {request, env} = ctx, db = env.DB;
  let p;
  try{ p = JSON.parse(await request.text()); }catch(e){ return new Response("bad", {status:400}); }
  const uid = String(p.userId || ""), action = String(p.action || "");
  if(!db || !uid || !p.token || !ACTIONS.includes(action) || (action === "boot" && !p.lite)) return new Response("no", {status:404});
  const h = await sha(uid + "\n" + p.token), fresh = !!p.fresh, known = String(p.known || ""), vers = p.vers && typeof p.vers === "object" ? p.vers : null;
  const pass = Object.assign({}, p); delete pass.fresh; delete pass.known; delete pass.vers;

  /* 1) 복사본으로 바로 답하기 */
  if(!fresh && ((action === "boot" && known) || (action === "getMany" && vers))){
    try{
      if(action === "boot"){
        const a = await readTrusted(db, h, uid, [
          db.prepare("SELECT srv, x FROM meta WHERE uid=?1 AND srv > ?2 AND ver = ?3").bind(uid, known, String(p.chVer || "")),
          db.prepare("SELECT j FROM lst WHERE uid=?1 AND EXISTS(SELECT 1 FROM meta WHERE uid=?1 AND srv > ?2 AND ver = ?3)").bind(uid, known, String(p.chVer || ""))]);
        const m = a && a[0][0];
        if(m){
          const x = JSON.parse(m.x); x.serverTime = m.srv; x.cached = 1;
          const head = JSON.stringify(x);
          return new Response('{"type":"CARD_DB_RESPONSE","requestId":' + JSON.stringify(String(p.requestId || "")) + ',"result":{"contents":[' + a[1].map(r => r.j).join(",") + "]," + head.slice(1) + "}", {headers:HEAD});
        }
      }else if(action === "getMany"){
        const ids = (Array.isArray(p.ids) ? p.ids : []).map(String).slice(0, 12);
        const a = await readTrusted(db, h, uid, [db.prepare("SELECT f.id, f.upd, f.j FROM full f JOIN lst l ON l.id=f.id AND l.uid=?1 WHERE f.id IN (SELECT value FROM json_each(?2))").bind(uid, JSON.stringify(ids))]);
        const got = (a ? a[0] : []).filter(r => vers[r.id] && r.upd >= String(vers[r.id]));      /* 목록이 알려 준 것보다 옛날 내용이면 쓰지 않아요 */
        if(ids.length && got.length === ids.length)
          return new Response('{"type":"CARD_DB_RESPONSE","requestId":' + JSON.stringify(String(p.requestId || "")) + ',"result":{"ok":true,"cached":1,"missing":[],"contents":[' + got.map(r => r.j).join(",") + "]}}", {headers:HEAD});
      }
    }catch(e){}
  }

  /* 2) 구글에 물어보고, 답을 주면서 복사해 두기 */
  let g;
  try{ g = await google(pass); }catch(e){ return new Response("google", {status:502}); }
  const r = g.result;
  ctx.waitUntil(quiet(db, async () => {
    if(!r.ok){ if(r.code === "AUTH") await db.prepare("DELETE FROM tok WHERE h=?1").bind(h).run(); return; }
    await db.prepare("INSERT INTO tok(h,uid,exp) VALUES(?1,?2,?3) ON CONFLICT(h) DO UPDATE SET exp=excluded.exp WHERE excluded.exp > tok.exp + 300000").bind(h, uid, Date.now() + TOK_MS).run();
    if(action === "boot"){ await keepList(db, uid, r); await warm(db, p, uid); }
    else if(action === "getMany"){
      await keepFull(db, r.contents);
      if(Array.isArray(r.missing) && r.missing.length) await db.prepare("DELETE FROM lst WHERE uid=?1 AND id IN (SELECT value FROM json_each(?2))").bind(uid, JSON.stringify(r.missing)).run();
    }
    else if(action === "delete"){
      const id = String(p.id || "");
      await db.batch([db.prepare("INSERT OR REPLACE INTO gone(id,at) VALUES(?1,?2)").bind(id, Date.now()), db.prepare("DELETE FROM lst WHERE id=?1").bind(id), db.prepare("DELETE FROM full WHERE id=?1").bind(id)]);
    }
    else{
      const c = r.content || {};
      await keepFull(db, [c]);
      if(action === "update" && c.id && c.updatedAt){
        /* 목록 줄: 제목 · 상태 · 시각만 먼저 맞추고, 나머지 칸 표시는 다음 목록 받을 때 맞춰져요 */
        const q = await db.prepare("SELECT uid, j FROM lst WHERE id=?1 AND upd < ?2 LIMIT 20").bind(c.id, c.updatedAt).all(), st = [];
        (q.results || []).forEach(o => {
          const j = JSON.parse(o.j);
          ["title", "updatedAt", "publishAt", "doneAt"].forEach(k => { if(c[k] !== undefined) j[k] = c[k]; });
          st.push(db.prepare("UPDATE lst SET upd=?3, j=?4 WHERE uid=?1 AND id=?2").bind(o.uid, c.id, c.updatedAt, JSON.stringify(j)));
          st.push(db.prepare("UPDATE meta SET srv=?2 WHERE uid=?1 AND srv < ?2").bind(o.uid, c.updatedAt));
        });
        if(st.length) await db.batch(st);
      }
      if(action === "create" && c.id) await relist(db, p, uid);
    }
  }));
  return new Response(g.text, {headers:HEAD});
}
