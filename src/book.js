// 정원 가꾸기의 규칙과 도감 글. 그림과 무관해 Node에서 시험한다.
// 우물에 담은 이슬의 합이 곧 진행이다. 시설은 차례로 지어지고, 지을 때마다 새 손님이 찾아온다.
export const SITES = [
  { name: '낙엽 쉼터', built: '낙엽 쉼터가 생겼어요', cost: 6, x: 2.8, z: 4, r: .95, guest: '아기 공벌레' },
  { name: '청사초롱', built: '청사초롱을 세웠어요', cost: 12, x: 7.4, z: -3.2, r: .8, guest: '톡토기' },
  { name: '이슬 샘', built: '이슬 샘을 팠어요', cost: 18, x: 4.7, z: 7.2, r: 1.15, guest: '소금쟁이' },
  { name: '돌탑', built: '돌탑을 쌓았어요', cost: 24, x: -1, z: 6.4, r: .75, guest: '노랑무당벌레' },
];
/** 이슬 total방울이면 몇 곳을 지었고 다음은 무엇인지 */
export function stage(total) {
  let have = total, built = 0; while (built < SITES.length && have >= SITES[built].cost) have -= SITES[built++].cost;
  return { built, next: SITES[built] ?? null, have, need: SITES[built]?.cost ?? 0 };
}
const air = '따뜻한 계절 낮에 날아다녀요';
export const BOOK = [
  { id: '동료 개미', text: '더듬이를 맞대고 인사해요. 같은 집 식구인지 냄새로 알아봐요.', clue: '길에서 자주 마주쳐요' },
  { id: '공벌레', text: '놀라면 몸을 동그랗게 말아요. 벌레보다 새우와 게에 가까운 친척이에요.', clue: '흙길 가까이를 기어 다녀요' },
  { id: '칠성무당벌레', text: '등에 점이 일곱 개예요. 추운 날에는 졸다가 가끔 거닐어요.', clue: '잎과 바위 위를 살펴보세요' },
  { id: '달팽이', text: '마른 날에는 껍데기 속에서 쉬어요. 지나간 자리에 반짝이는 길이 남아요.', clue: '아주 천천히 움직여요' },
  { id: '청개구리', text: '발가락 끝의 빨판으로 잎에 붙어요. 둘레에 맞춰 몸빛도 조금씩 바꿔요.', clue: '개울가를 뛰어다녀요' },
  { id: '각시붕어', text: '민물조개 속에 알을 낳는 우리나라 물고기예요.', clue: '다리 위에 서서 물속을 보세요' },
  { id: '구피', text: '저마다 꼬리 무늬가 달라요. 누가 놓아준 걸까요?', clue: '다리 위에 서서 물속을 보세요' },
  { id: '꿀벌', text: '꽃이 어디 있는지 춤으로 알려 줘요.', clue: air },
  { id: '배추흰나비', text: '사람 눈에는 하얗지만 나비 눈에는 암수 빛깔이 달라 보여요.', clue: air },
  { id: '호랑나비', text: '귤나무와 산초나무 잎을 먹고 자랐어요.', clue: air },
  { id: '남방부전나비', text: '날개를 접으면 회색 점무늬, 펴면 푸른빛이에요.', clue: air },
  { id: '잠자리', text: '날개 네 장을 따로 움직여 제자리에 떠 있을 수 있어요.', clue: air },
  { id: '아기 공벌레', text: '엄마 배 밑 주머니에서 나왔어요. 처음에는 다리가 열두 개예요.' },
  { id: '톡토기', text: '배 밑의 용수철로 톡 튀어요. 추운 겨울에도 눈 위를 다녀요.' },
  { id: '소금쟁이', text: '발끝의 잔털 덕분에 물에 빠지지 않고 미끄러져요.' },
  { id: '노랑무당벌레', text: '진딧물 대신 잎에 핀 흰 곰팡이를 먹어 식물을 돌봐요.' },
].map(b => { const s = SITES.find(s => s.guest === b.id); return s ? { ...b, clue: `${s.name}을 지으면 찾아와요`.replace(/(터|탑|샘|롱)을/, (_, c) => c + (c === '터' ? '를' : '을')) } : b; });
/** 하루에 한 대씩 바뀌는 장난감 차 */
export const CARS = { classic: '하늘색 클래식 픽업', cub: '크림 꼬마 픽업', mini: '귤색 동글 픽업', trail: '올리브 모험 픽업', prism: '은빛 각진 픽업', bigboy: '파랑 왕발 픽업', hiker: '주황 탐험 픽업', porter: '하얀 일꾼 트럭', six: '까만 육륜 대장', tractor: '초록 일등 트랙터', monster: '불꽃 황소 몬스터' };
/** 도감 화면에 쓸 것. met: 만난 것의 이름들 */
export function entries(met, total) {
  const has = new Set(met), book = BOOK.map(b => ({ ...b, met: has.has(b.id) }));
  return { book, met: book.filter(b => b.met).length, cars: Object.keys(CARS).filter(c => has.has('car:' + c)).map(c => CARS[c]), carsAll: Object.keys(CARS).length, sites: SITES.map((s, i) => ({ ...s, done: i < stage(total).built })), ...stage(total) };
}
