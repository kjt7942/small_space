사용자 추가 지시: "delivery_boong에서 가져올 수 있는 모델링 데이터 다 가져와서 활용해."
원본 모델 파일을 `src/boong/`에, 질감을 `public/tex/boong_*.webp`에 옮겨 두었다. 원본 파일은 고치지 말고 불러 쓴다. 심는 다리는 `src/boong/world.js`(`skin(file, sway)`, `plant(scene, geos, mats, sway)`, `instanced`).
축척: 붕붕 1칸 = 실물 약 4cm, 이 정원 1칸 = 1cm. 실물 크기로 놓으려면 약 4배, 화면 구성상 2~4배에서 고른다.
담당 A가 쓸 것 (직접 만들려던 것 중 겹치는 것은 이것으로 대신한다. 이끼 융단과 포자체는 그대로 직접 만든다):
- plants.js: grassTufts(가는 풀), wildflowers(구절초), ferns(고사리), deadLeaves, twigs
- autumn.js: fallenLeaves(참나무·단풍 낙엽), mushrooms, silverGrass, trunks(가장자리나 담 옆의 큰 나무 밑동 1개), leafFall(가끔 떨어지는 잎)
- ivy.js: 담벼락(z=-14.4)을 타고 오르는 담쟁이
- winter.js: berries, bareTwigs / snowwood.js, rime.js: uSnow가 있을 때 어울리면
- rollers.js fallenNuts·chestnut(밤송이), squirrel.js acorn(도토리), kaki.js kakiFruit(떨어진 감 하나), crafts.js slab(디딤돌) : 바닥 소품으로 몇 개만
- rice.js duckweed: 개울 고인 곳(y = WATER_Y)
화면이 어수선해지지 않게 주인공은 이끼, 나머지는 드문드문. 전체 삼각형·GPU 예산은 그대로다.
