/* 콘텐츠 작업실(card)은 12/24에 서울 서버(card.thenaom.com)로 이사했어요.
   아직 옛 화면을 켜 둔 기기가 있으면, 여기로 온 요청을 새 서버에 그대로 넘겨줘요. (전에는 구글 앞에 둔 빠른 복사본이었어요)
   여기에는 비밀 열쇠도 글도 없어요. */
const TO = "https://card.thenaom.com/api";
export async function onRequestPost({request}){
  const body = await request.text();
  const r = await fetch(TO, {method:"POST", headers:{"content-type":"text/plain; charset=utf-8"}, body});
  return new Response(await r.text(), {status:r.status, headers:{"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
}
