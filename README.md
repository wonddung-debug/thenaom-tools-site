# thenaom.com

주식회사 나옴 회사 소개 사이트 + 내부에서 쓰는 화면. GitHub main에 올리면 Cloudflare Pages가 자동으로 반영합니다.

- `index.html` `story` `video` `channel` `program` `record` `contact` 회사 소개 7쪽. 글은 쪽마다 같은 틀이고, 움직이는 카드 화면은 `assets/naom.js`(바깥 라이브러리 없음), 모양은 `assets/naom.css`
- 7쪽의 글은 각 파일 안 `id="pages"` 묶음에도 똑같이 들어 있음. 글을 고치면 7개 파일을 모두 같이 고치고, js·css를 고치면 주소 뒤 `?v=`를 바꿀 것
- `privacy.html` 개인정보처리방침, `404.html` 없는 주소
- `_redirects` 옛 도구 사이트(2026-12-24에 뺌) 주소를 첫 화면으로 보냄
- `_headers` 내부 화면을 검색에서 제외
- `card.html`, `functions/` 콘텐츠 작업실이 card.thenaom.com으로 이사해서, 옛 주소로 온 것을 이어 주는 화면 (지우면 안 됨)
- `up/` 휴대폰 올리기 (내부용)
- `studio/` 유튜브 API 심사용 페이지 (지우면 안 됨)

회사 소개 화면에는 채널 이름과 운영 사이트 이름을 적지 않습니다 (2026-12-24 결정).
