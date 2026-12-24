/* 비슷한 글 찾기는 12/24에 서울 서버(card.thenaom.com)로 이사했어요. 옛 화면을 켜 둔 기기에는 새로고침하라고만 알려 줘요. */
export async function onRequestPost({request}){
  let p = {}; try{ p = JSON.parse(await request.text()); }catch(e){}
  return new Response(JSON.stringify({type:"CARD_DB_RESPONSE", requestId:String(p.requestId || ""), result:{ok:false, code:"NOKEY", error:"card가 새 주소로 이사했어요. 새로고침해 주세요."}}), {headers:{"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
}
