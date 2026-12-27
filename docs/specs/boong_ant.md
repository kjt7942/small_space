사용자 추가 지시: "delivery_boong에서 가져올 수 있는 모델링 데이터 다 가져와서 활용해."
원본 모델 파일을 `src/boong/`에 옮겨 두었다. 원본 파일은 고치지 말고 불러 쓴다. 축척: 붕붕 1칸 = 실물 약 4cm, 이 정원 1칸 = 1cm(실물 크기는 약 4배, 화면 구성상 2~4배에서 고른다).
담당 B의 이웃(`src/critters.js`)에 쓸 것:
- frog.js(청개구리: 물가에 앉아 숨 쉬고, 건드리면 눈을 깜박이거나 폴짝 자리를 옮김. 비가 오면 목주머니를 부풀림)
- crafts.js BUTTERFLIES·wingSkin(나비 2~3종: 낮에 꽃 사이를 날다 앉음), dragonfly.js(물길 위 잠자리 1마리), bees.js beeBody·beeWings(꽃에 오는 꿀벌 1~2마리)
- snail.js(달팽이: 새로 만들지 말고 이것을 바탕으로)
낮·따뜻한 계절에만 나는 곤충은 `U.uSnow.value > 0.05`면 쉬게 하되, 메인이 켤 수 있게 `critters.season = 'winter' | 'spring' | ...` 값을 읽는다. 개미가 주인공이니 큰 생물은 가장자리에 둔다. 개미 완성이 먼저다.
