/* 콘텐츠 작업실(card) 비슷한 글 찾기 — 12/23
   - 글마다 '전개 뼈대'(이름·물건 같은 구체적인 말을 뺀 줄거리)를 제미나이로 뽑아 두고,
     그 뼈대를 '뜻으로 비교하는 숫자'(임베딩)로 바꿔 여기(클라우드플레어 D1)에 저장해요.
   - 글 원본은 구글에 그대로 있고, 이 파일은 구글 쪽을 바꾸지 않아요. 글 내용은 빠른 창구(cardapi)의 복사본에서 읽고,
     복사본이 없으면 구글에서 받아 와요.
   - 비교 계산은 card 화면(브라우저)에서 해요. 여기서는 뼈대 만들기 · 숫자 보내기 · 비슷한 점 설명만 해요.
   - 제미나이 키는 클라우드플레어 설정의 비밀 값 GEMINI_API_KEY 에 있어요 (코드에는 없음). */
const GS = "https://script.google.com/macros/s/AKfycbwQtPzfIsBXg35L73JXeZtmOBG8BIEr4p8eY3YNBIPpMm4InReoFifpLu3-i8mHECreFg/exec";
const ACTIONS = ["simStatus", "simIndex", "simVecs", "simWhy"];
const TOK_MS = 3600000;
const BATCH = 12;                       /* 한 번에 뼈대를 뽑는 글 수 */
const DIM = 768;                        /* 비교 숫자 길이 */
const EMB_MODEL = "gemini-embedding-001";
const GEN_MODELS = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash"];
const RV_CID = /^rv_([A-Za-z0-9-]{8,52})_[A-Za-z0-9]{8}$/;
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS tok(h TEXT PRIMARY KEY, uid TEXT, exp INTEGER)",
  "CREATE TABLE IF NOT EXISTS lst(uid TEXT, id TEXT, upd TEXT, j TEXT, PRIMARY KEY(uid, id))",
  "CREATE TABLE IF NOT EXISTS full(id TEXT PRIMARY KEY, upd TEXT, j TEXT)",
  "CREATE TABLE IF NOT EXISTS sim(id TEXT PRIMARY KEY, upd TEXT, sk TEXT, q TEXT, at INTEGER, skip INTEGER DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS sim_at ON sim(at)",
  "CREATE TABLE IF NOT EXISTS simlk(k TEXT PRIMARY KEY, at INTEGER)"
];
const HEAD = {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"};
const out = (p, result) => new Response(JSON.stringify({type:"CARD_DB_RESPONSE", requestId:String(p.requestId || ""), result}), {headers:HEAD});

async function sha(s){
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function google(p){
  const body = new URLSearchParams();
  body.set("mode", "json"); body.set("payload", JSON.stringify(p));
  const r = await fetch(GS, {method:"POST", body, redirect:"follow"});
  let d = null;
  try{ d = JSON.parse(await r.text()); }catch(e){}
  if(!d || d.type !== "CARD_DB_RESPONSE") throw new Error("google " + r.status);
  return d.result || {};
}
async function ensure(db){ await db.batch(SCHEMA.map(s => db.prepare(s))); }

/* 로그인 확인: 빠른 창구가 최근에 확인해 둔 것을 믿고, 없으면 구글에 한 번 물어봐요 */
async function trusted(db, uid, token){
  const h = await sha(uid + "\n" + token);
  const t = await db.prepare("SELECT uid, exp FROM tok WHERE h=?1").bind(h).first();
  if(t && t.uid === uid && t.exp > Date.now()) return true;
  const r = await google({action:"boot", lite:true, userId:uid, token, requestId:"s" + Date.now()});
  if(!r.ok) return false;
  const list = JSON.stringify(r.contents || []);
  await db.batch([
    db.prepare("INSERT INTO tok(h,uid,exp) VALUES(?1,?2,?3) ON CONFLICT(h) DO UPDATE SET exp=excluded.exp").bind(h, uid, Date.now() + TOK_MS),
    db.prepare("INSERT INTO lst(uid,id,upd,j) SELECT ?1, json_extract(value,'$.id'), json_extract(value,'$.updatedAt'), value FROM json_each(?2) WHERE true"
      + " ON CONFLICT(uid,id) DO UPDATE SET upd=excluded.upd, j=excluded.j WHERE excluded.upd >= lst.upd").bind(uid, list)
  ]);
  return true;
}

/* ---------- 제미나이 ---------- */
let genModel = "";
/* 제미나이 글 모델: 되는 모델을 기억해 두고, ‘지금 바빠요(503)’면 다음 모델로 넘어가요 */
async function gemini(env, prompt, schema){
  const key = env.GEMINI_API_KEY;
  if(!key) throw Object.assign(new Error("제미나이 키가 아직 설정되지 않았어요"), {code:"NOKEY"});
  const base = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : GEN_MODELS;
  const models = genModel ? [genModel].concat(base.filter(m => m !== genModel)) : base;
  let last = null, busy = 0;
  for(const m of models){
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method:"POST", headers:{"content-type":"application/json", "x-goog-api-key":key},
      body:JSON.stringify({contents:[{role:"user", parts:[{text:prompt}]}],
        generationConfig:{temperature:0.2, responseMimeType:"application/json", responseSchema:schema}})
    });
    if(r.status === 404 || r.status === 400){ last = new Error("제미나이 모델 " + m + " " + r.status + " " + (await r.text()).slice(0, 200)); continue; }
    if(r.status === 429 || r.status >= 500){ busy++; last = new Error("제미나이 " + m + " " + r.status); continue; }
    if(!r.ok) throw new Error("제미나이 오류 " + r.status + " " + (await r.text()).slice(0, 200));
    genModel = m;
    const d = await r.json();
    const t = (((d.candidates || [])[0] || {}).content || {}).parts || [];
    return JSON.parse(t.map(x => x.text || "").join("") || "[]");
  }
  if(busy) throw Object.assign(new Error("제미나이가 지금 바쁘거나 무료 한도에 잠깐 걸렸어요. 잠시 뒤 다시 해 주세요"), {code:"WAIT"});
  throw last || new Error("제미나이 모델을 찾지 못했어요");
}
async function embed(env, texts){
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${EMB_MODEL}:batchEmbedContents`, {
    method:"POST", headers:{"content-type":"application/json", "x-goog-api-key":env.GEMINI_API_KEY},
    body:JSON.stringify({requests:texts.map(t => ({model:"models/" + EMB_MODEL, content:{parts:[{text:t}]}, taskType:"SEMANTIC_SIMILARITY", outputDimensionality:DIM}))})
  });
  if(r.status === 429) throw Object.assign(new Error("제미나이 무료 한도에 잠깐 걸렸어요"), {code:"WAIT"});
  if(!r.ok) throw new Error("제미나이 비교 숫자 오류 " + r.status + " " + (await r.text()).slice(0, 200));
  const d = await r.json();
  return (d.embeddings || []).map(e => e.values || []);
}
/* 비교 숫자를 길이 1로 맞춘 뒤 -127~127 정수로 줄여 base64 로 (글 하나에 약 1KB) */
function pack(v){
  let n = 0; for(const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  const b = new Uint8Array(v.length);
  for(let i = 0; i < v.length; i++){ const q = Math.max(-127, Math.min(127, Math.round(v[i] / n * 127))); b[i] = q & 255; }
  let s = ""; for(let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}

const SK_PROMPT = `아래는 유튜브·인스타에 올리는 사연 글들이에요. 글마다 '전개 뼈대'를 한 줄로 뽑아 주세요.
목적: 단어가 달라도 이야기 흐름이 같은 글을 찾는 것. 그래서
- 이름·지명·가게·물건 이름·숫자·날짜는 빼고, 일반적인 말(남자친구, 아내, 시어머니, 직장 동료, 휴대폰, 돈, 연락 등)로 쓰세요.
- 문장 꾸밈이나 감정 묘사 말고 '무슨 일이 어떤 순서로 일어났는지'만 쓰세요.
- 형식(항목은 짧게, 글에 없으면 '없음'):
관계: … / 시작 상황: … / 갈등 계기: … / 전개: … / 반전·폭로: … / 끝: … / 독자 질문: …
`;
const SK_SCHEMA = {type:"ARRAY", items:{type:"OBJECT", properties:{i:{type:"INTEGER"}, sk:{type:"STRING"}}, required:["i", "sk"]}};
const WHY_SCHEMA = {type:"ARRAY", items:{type:"OBJECT", properties:{i:{type:"INTEGER"}, why:{type:"STRING"}}, required:["i", "why"]}};

/* ---------- 할 일 ---------- */
/* 이 사람이 볼 수 있는 원글(후기 빼고) 중 뼈대가 없거나 글이 바뀐 것 */
async function todo(db, uid, prio, limit){
  const rows = (await db.prepare(
    "SELECT l.id, l.upd, json_extract(l.j,'$.clientId') cid FROM lst l LEFT JOIN sim s ON s.id=l.id"
    + " WHERE l.uid=?1 AND (s.id IS NULL OR s.upd < l.upd) ORDER BY l.upd DESC").bind(uid).all()).results || [];
  const ok = rows.filter(r => !RV_CID.test(String(r.cid || "")));
  const p = new Set(prio || []);
  return ok.filter(r => p.has(r.id)).concat(ok.filter(r => !p.has(r.id))).slice(0, limit);
}
async function counts(db, uid){
  const rows = (await db.prepare(
    "SELECT json_extract(l.j,'$.clientId') cid, (s.id IS NOT NULL AND s.upd >= l.upd) ok FROM lst l LEFT JOIN sim s ON s.id=l.id WHERE l.uid=?1").bind(uid).all()).results || [];
  const real = rows.filter(r => !RV_CID.test(String(r.cid || "")));
  return {total:real.length, done:real.filter(r => r.ok).length};
}
async function indexSome(db, env, p, uid){
  const now = Date.now();
  /* 창을 여러 개 열어 둬도 같은 글을 두 번 뽑지 않게 (40초 잠금) */
  const lk = await db.prepare("INSERT INTO simlk(k,at) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET at=excluded.at WHERE simlk.at < ?3").bind("ix:" + uid, now, now - 40000).run();
  if(!lk.meta || !lk.meta.changes) return Object.assign({ok:true, busy:true, wait:8000}, await counts(db, uid));
  try{
    const list = await todo(db, uid, Array.isArray(p.prio) ? p.prio.map(String) : [], BATCH);
    if(!list.length) return Object.assign({ok:true, indexed:0}, await counts(db, uid));
    const ids = list.map(r => r.id), want = new Map(list.map(r => [r.id, r.upd]));
    /* 글 내용: 복사본에서 (목록보다 옛날이면 구글에서 다시) */
    const have = new Map();
    ((await db.prepare("SELECT id, upd, j FROM full WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(ids)).all()).results || [])
      .forEach(r => { if(r.upd >= want.get(r.id)) have.set(r.id, JSON.parse(r.j)); });
    const miss = ids.filter(id => !have.has(id));
    if(miss.length){
      const g = await google({action:"getMany", ids:miss, userId:uid, token:p.token, requestId:"s" + now});
      (g.contents || []).forEach(c => { if(c && c.id) have.set(c.id, c); });
      if(g.ok && (g.contents || []).length){
        const ok = g.contents.filter(c => c && c.id && c.updatedAt && c.rawText !== undefined && Array.isArray(c.posts));
        if(ok.length) await db.prepare("INSERT INTO full(id,upd,j) SELECT json_extract(value,'$.id'), json_extract(value,'$.updatedAt'), value FROM json_each(?1) WHERE true"
          + " ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, j=excluded.j WHERE excluded.upd >= full.upd").bind(JSON.stringify(ok)).run();
      }
    }
    const work = [], skip = [];
    ids.forEach(id => {
      const c = have.get(id);
      if(!c) return;                                         /* 못 받은 글은 다음에 */
      const isRv = (c.posts || []).some(x => x && x.kind === "review_of" && String(x.content || "").trim());
      const text = String(c.rawText || "").replace(/\r/g, "").trim();
      if(isRv || text.length < 40) skip.push({id, upd:want.get(id)});
      else work.push({id, upd:want.get(id), text:text.slice(0, 3000)});
    });
    const st = skip.map(s => db.prepare("INSERT INTO sim(id,upd,sk,q,at,skip) VALUES(?1,?2,'','',?3,1) ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, sk='', q='', at=excluded.at, skip=1").bind(s.id, s.upd, now));
    if(work.length){
      const prompt = SK_PROMPT + "\n" + work.map((w, i) => `### 글 ${i}\n${w.text}`).join("\n\n") + `\n\n결과: 글 번호(i)와 뼈대(sk)의 목록. 글 ${work.length}개 전부.`;
      const sks = await gemini(env, prompt, SK_SCHEMA);
      const skOf = new Map((Array.isArray(sks) ? sks : []).map(x => [Number(x.i), String(x.sk || "").trim()]));
      const ready = work.map((w, i) => Object.assign(w, {sk:skOf.get(i) || ""})).filter(w => w.sk);
      if(ready.length){
        const vecs = await embed(env, ready.map(w => w.sk));
        ready.forEach((w, i) => {
          if(!vecs[i] || !vecs[i].length) return;
          st.push(db.prepare("INSERT INTO sim(id,upd,sk,q,at,skip) VALUES(?1,?2,?3,?4,?5,0) ON CONFLICT(id) DO UPDATE SET upd=excluded.upd, sk=excluded.sk, q=excluded.q, at=excluded.at, skip=0")
            .bind(w.id, w.upd, w.sk, pack(vecs[i]), now));
        });
      }
    }
    if(st.length) await db.batch(st);
    return Object.assign({ok:true, indexed:st.length}, await counts(db, uid));
  }finally{
    await db.prepare("UPDATE simlk SET at=0 WHERE k=?1").bind("ix:" + uid).run();
  }
}

export async function onRequestPost(ctx){
  const {request, env} = ctx, db = env.DB;
  let p;
  try{ p = JSON.parse(await request.text()); }catch(e){ return new Response("bad", {status:400}); }
  const uid = String(p.userId || ""), action = String(p.action || "");
  if(!db || !uid || !p.token || !ACTIONS.includes(action)) return new Response("no", {status:404});
  try{
    try{ await db.prepare("SELECT 1 FROM sim LIMIT 1").first(); }catch(e){ await ensure(db); }
    if(!(await trusted(db, uid, String(p.token)))) return out(p, {ok:false, code:"AUTH", error:"로그인이 필요해요."});

    if(action === "simStatus") return out(p, Object.assign({ok:true, key:!!env.GEMINI_API_KEY}, await counts(db, uid)));

    if(action === "simIndex"){
      const r = await indexSome(db, env, p, uid);
      /* 화면이 먼저 해 달라고 한 글이 아직 남았는지 */
      const prio = Array.isArray(p.prio) ? p.prio.map(String) : [];
      if(prio.length) r.prioLeft = ((await db.prepare("SELECT count(*) n FROM lst l LEFT JOIN sim s ON s.id=l.id WHERE l.uid=?1 AND l.id IN (SELECT value FROM json_each(?2)) AND (s.id IS NULL OR s.upd < l.upd)")
        .bind(uid, JSON.stringify(prio)).first()) || {}).n || 0;
      return out(p, r);
    }

    if(action === "simVecs"){
      /* since 이후에 바뀐 뼈대·숫자만 (처음엔 전부). 화면이 계산하기 쉽게 한 줄씩 */
      const since = Number(p.since) || 0;
      const r = await db.prepare("SELECT s.id, s.sk, s.q, s.at FROM sim s WHERE s.skip=0 AND s.at > ?2 AND s.id IN (SELECT id FROM lst WHERE uid=?1)").bind(uid, since).all();
      const gone = since ? ((await db.prepare("SELECT s.id, s.at FROM sim s WHERE s.skip=1 AND s.at > ?2 AND s.id IN (SELECT id FROM lst WHERE uid=?1)").bind(uid, since).all()).results || []) : [];
      return out(p, {ok:true, now:Date.now(), rows:r.results || [], gone});
    }

    if(action === "simWhy"){
      const ids = [String(p.base || "")].concat((Array.isArray(p.ids) ? p.ids : []).map(String).slice(0, 5));
      const r = (await db.prepare("SELECT s.id, s.sk FROM sim s WHERE s.id IN (SELECT value FROM json_each(?2)) AND s.id IN (SELECT id FROM lst WHERE uid=?1)").bind(uid, JSON.stringify(ids)).all()).results || [];
      const sk = new Map(r.map(x => [x.id, x.sk]));
      if(!sk.get(ids[0])) return out(p, {ok:false, error:"이 글의 뼈대가 아직 없어요"});
      const cand = ids.slice(1).filter(id => sk.get(id));
      if(!cand.length) return out(p, {ok:true, why:{}});
      const prompt = `기준 글과 후보 글들의 '전개 뼈대'예요. 후보마다 기준 글과 전개가 어디가 비슷한지 한 문장(40자 안팎, 쉬운 말)으로 써 주세요.
비슷한 점이 거의 없으면 '전개는 다름'으로 시작해 다른 점을 짧게.
기준 글: ${sk.get(ids[0])}
` + cand.map((id, i) => `후보 ${i}: ${sk.get(id)}`).join("\n") + `\n결과: 후보 번호(i)와 설명(why)의 목록.`;
      const w = await gemini(env, prompt, WHY_SCHEMA);
      const why = {};
      (Array.isArray(w) ? w : []).forEach(x => { const id = cand[Number(x.i)]; if(id) why[id] = String(x.why || "").trim(); });
      return out(p, {ok:true, why, base:sk.get(ids[0])});
    }
  }catch(e){
    const code = e && e.code || "";
    return out(p, {ok:false, code, wait:code === "WAIT" ? 30000 : 0, error:String(e && e.message || e)});
  }
  return out(p, {ok:false, error:"모르는 요청"});
}
