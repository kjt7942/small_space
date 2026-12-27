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

