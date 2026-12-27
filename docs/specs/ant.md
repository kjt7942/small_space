# 공통 (모든 워커)
프로젝트: `D:\_Work\small_space`. Unity 게임 "담벼락 밑 우주"(`D:\claude\smallSpace`, 읽기만)를 Three.js(0.188, WebGL2) + Vite 웹게임으로 새로 만든다.
고정 컨셉: ASMR, 멍때리기, 무해함. 점수·실패·알림 없음. 위에서 26도쯤 내려다보는 담벼락 밑 이끼 정원, 접사 렌즈로 찍은 자연 사진 같은 화면. 주인공은 일본왕개미.
목표: 웹에서 바로 열리는 실사에 가까운 초고화질. "CG 플라스틱"으로 보이면 실패다. 기준 PC는 RTX 3070 Ti, 1440p 60fps(전체 한 프레임 16ms).

약속
- 먼저 `src/ground.js`, `src/shared.js`, `src/main.js`, `tools/shot.py`를 읽는다. 단위 1 = 개미 몸길이(실제 약 1cm). 땅 높이, 길, 물길, 돌 자리, 난수(`rng`)는 ground.js 것만 쓴다. 배치에 Math.random 금지.
- 모듈은 `export async function create(ctx)` 하나를 내놓고, `{ update(dt,t), ... }`를 돌려준다. ctx = {scene,camera,renderer, veg, ant, ...}. main.js가 파일을 저절로 찾아 부른다.
- 셰이더에서 쓰는 바람, 젖음, 개미 자리, 해는 `U`(shared.js)를 그대로 uniform으로 물린다. three의 표준 재질에 onBeforeCompile로 덧붙이는 방식을 우선한다(그림자, 안개, 환경빛이 저절로 맞는다). 후처리와 톤 매핑은 메인이 맡으니 색은 선형 HDR로 내보낸다. 깊이 후처리가 있으므로 불투명과 alphaTest를 쓰고 반투명 정렬 재질은 피한다.
- 색 공간: 색 질감만 SRGBColorSpace. 아주 밝은 순색 금지. 자연의 알베도(이끼 0.03~0.15, 흙 0.05~0.12) 범위.
- 자기 담당 파일만 고친다. 다른 파일을 바꿔야 하면 보고서에 적는다. git 커밋, 푸시, 배포, 삭제, 재위임 금지. npm 패키지 추가 금지. 새 코드 파일은 필요한 만큼만, 최소한의 코드로.
- 개발 서버는 이미 http://localhost:5210 에 떠 있다(끄지 말 것). 장면 촬영: `python tools/shot.py <이름> "only=veg&cam=0,2,17,24,0"` (`only=`로 자기 모듈만 볼 수 있다. cam = x,z,거리,내려다보는각,좌우각). 찍은 그림을 직접 눈으로 보고 실제 접사 사진과 견주어 여러 번 고친다. 한 번 만들고 끝내지 않는다.
- Blender: `D:\tools\blender-4.5.9-windows-x64\blender.exe -b --python-exit-code 1 -P 스크립트`. 스크립트는 `tools/`, 결과 GLB는 `public/mdl/`(meshopt·draco 압축 없이, 질감 제외), 질감은 `public/tex/`(webp).
- 라이선스가 CC0이거나 우리가 만든 것만 쓴다. 외부 다운로드는 polyhaven.com(CC0)만. 받은 것은 보고서에 주소를 적는다.
- 보고는 한국어로 짧게: 만든 파일, 쓰는 법(API), 성능(호출 수, 삼각형, ms), 찍은 그림 경로, 확인 못 한 것.

# 담당 B: 개미와 작은 이웃
파일: `src/ant.js`, `src/critters.js`, `src/walk.js`(길찾기), `src/walk.test.js`, `tools/ant_glb.py` 등, `public/mdl/{ant,pill,lady,snail}*.glb`, `public/tex/ant_*`.
1. **개미 모델**: `D:\claude\smallSpace\Tools\AntModel.py`(+Y 앞, +Z 위)를 바탕으로 GLB를 만든다. 다리마다 마디(밑마디·넓적다리·종아리·발목)가 따로 움직이는 노드. 필요하면 형태를 더 다듬는다(분절, 겹눈, 큰턱, 발톱, 잔털). 재질은 검은 키틴: 약한 푸른/갈색 반사, 미세 조각 무늬(절차 노멀), 배 마디의 비단 털, 잔털 테두리 빛. 접사로 얼굴을 봐도 사진 같아야 한다.
2. **걸음**: 발마다 땅(`height`, 돌·다리 위 높이 포함)을 짚는 2관절 IK, 삼각 보행(세 발씩). 짚은 발은 미끄러지지 않는다. 몸통은 짚은 발 높이에 맞춰 기울고 살짝 출렁인다. 더듬이는 늘 땅과 허공을 더듬고, 서 있을 땐 가끔 더듬이와 앞다리를 다듬고 고개를 갸웃한다. 걷기 초당 0.9, 바쁠 때 1.5.
3. **길찾기**: `walkable` 격자 A*(0.25칸) + 직선 다듬기. 못 가는 곳을 누르면 가장 가까운 곳으로. 물길은 다리로만 건넌다. 이끼 속은 갈 수 있지만 느리다(길 비용 1, 이끼 2). 계산은 5ms 이하.
4. **이웃**: 공벌레(건드리면 동그랗게 말렸다가 몇 초 뒤 펴짐), 칠성무당벌레(건드리면 날개를 펴고 다른 잎으로 날아감), 달팽이(비가 오면(U.uWet>0.6) 나타나고, 건드리면 눈자루를 움츠림), 동료 개미 3마리(길을 오가고 마주치면 더듬이를 맞댐). 모두 해치지 않는다. 원본 `Tools/SnailModel.py`, `PillShell.py` 참고.
API
 ant.js create → `{ update, group, pos:Vector3, yaw, speed, busy, walkTo(x,z,onArrive?), stop(), lookAt(vec3|null), hold(object3D|null) /* 큰턱에 이슬을 문다 */, mouth:Vector3(월드), onStep:null /* (Vector3 pos, 'soil'|'moss'|'wood', volume) => {} 발이 닿을 때 */ }`
 critters.js create → `{ update, list:[{name(한글), pos:Vector3, r, poke()}] }`
개미 접지와 자세 확인 구도: `only=ant&cam=0.6,3,5,18,30`. `walk.test.js`는 Node assert 몇 줄(길 끝에서 다리 건너편까지 도달, 물에 안 빠짐).
먼저 개미를 확실히 끝낸 뒤 이웃으로 넘어간다.
