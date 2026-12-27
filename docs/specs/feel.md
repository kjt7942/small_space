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

# 담당 C: 소리, 화면 글자, 질감 준비
파일: `src/audio.js`, `src/ui.js`, `src/ui.css`, `public/snd/*`, `tools/prep_assets.py`, `public/tex/`의 아래 목록.
1. **질감 준비 (가장 먼저, 메인이 기다린다)**: `tools/prep_assets.py`로 아래를 만든다. 2048 webp(색 q88, 노멀 q92). 이름은 `x.webp`(색), `x_n.webp`(노멀 GL), `x_m.webp`(R=AO, G=거칠기, B=높이. 없는 채널은 색 밝기에서 그럴듯하게 유도).
   - `D:\claude\smallSpace\Assets\Resources`: forest_ground_04 → soil, forest_ground_06 → litter, bark_brown_02 → bark
   - `D:\claude\smallSpace_hdrp\Assets\Frame\Scans`: moss_01 → moss(노멀 exr은 Blender나 OpenCV로 변환), brick_moss_001 → brick, worn_mossy_plasterwall → plaster, rock_moss_set_01 → rock
   - `rock_moss_set_01.fbx` → Blender로 `public/mdl/rocks.glb`(질감 제외, 돌마다 노드 하나, 원점을 바닥 가운데로, 가장 긴 가로 반지름이 1이 되게)
   - `ForestSlope.hdr` → `public/tex/env.hdr`를 2k 그대로 바꿔 넣는다(이미 2k면 복사).
   끝나면 `orca orchestration send` 규칙(받은 안내문의 방법)으로 메인에게 "질감 완료"라고 상태를 알리고 이어서 진행한다.
2. **소리** `src/audio.js`: Web Audio. 원본 `Assets/Resources/Sound`의 바람·개울(Rill)·비(Shower, Drizzle)·새(Canopy)·이끼 스침·발소리를 ffmpeg로 mp3(배경 128k, 짧은 소리 96k)로 바꿔 쓴다. 전체 6MB 이하. **실로폰 같은 순음 금지**: 물방울 등 새 소리는 잡음 기반으로 만들고 한 음에 몰린 에너지 비율을 수치로 검사한다. 위치 있는 소리는 PannerNode(HRTF), 듣는 이는 카메라 앞쪽 초점 근처. 배경은 서로 다른 길이로 겹쳐 되풀이가 안 들리게, 이음매는 교차 페이드.
   API: `create(ctx)` → `{ update(dt,t), start() /* 첫 클릭에서 */, setVolume(0..1), muted, step(pos,surface,vol), drop(pos,size) /* 이슬이 떨어짐·우물에 담김 */, rustle(pos,strength) /* 잎을 쓰다듬음 */, state:{rain:0..1, hour:0..24, wind:0..1, season} /* 메인이 채움 */ }`. 개울 소리는 물길에서 가장 가까운 점에 둔다(`lines.brook`). 새는 5~18시, 풀벌레는 밤(여름·가을)에만 아주 작게.
3. **화면** `src/ui.js`: 평소엔 아무것도 없는 화면. `create(ctx)` → `{ update, title(show), hint(text|null) /* 아래 가운데 한 줄, 천천히 나타났다 사라짐 */, on:{start,time(값),weather(값),camera(값),volume(0..1),photo,sleep(분|0),fullscreen}:콜백, set(상태) , fade(0..1) /* 취침 어둠 */ }`.
   - 첫 화면: 게임 화면 위에 제목 "담벼락 밑 우주", 한 줄 "시선을 낮추면 보이는 작은 우주", "들어가기" 하나. 사진집 표지처럼 여백 많은 명조 계열(시스템 글꼴 또는 OFL 글꼴 파일을 저장소에 포함. 외부 CDN 금지).
   - 마우스를 아래쪽 16%로 가져가거나 화면을 터치하면 나타나는 가는 조작줄: 시간(지금·아침·낮·해질녘·밤), 날씨(자연·비·맑음), 시점(따라가기·머물기·천천히 돌기), 소리, 사진 찍기, 잠들기 예약(15·30·60분), 전체 화면. 아이콘은 직접 그린 SVG, 4초 쉬면 사라짐, 키보드 초점과 aria-label, 큰 터치 영역(44px), 휴대폰 가로세로 모두.
   - 유행하는 유리 카드, 보라 그라데이션, 이모지 금지. 정원보다 튀지 않게.
화면 확인용 시험 주소는 메인이 `main.js`에 붙인다. 그 전에는 임시 html(`shots/ui.html` 등)로 확인한다.
