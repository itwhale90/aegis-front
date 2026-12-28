# 헤론 전투 이펙트

[SunneV · Eteru](https://github.com/SunneV/Eteru-ThreeJS-VFX/tree/ee0d75252eb9d397f5536d1d8f2cc925c3f4d016) Apache 2.0. 재배포 시 LICENSE와 NOTICE를 포함한다. 외부 음원은 사용하지 않는다.

src/blocks/combat/impactFlash.js의 십자 광선·별·링과 barriers/hexBarrier.js의 육각 격자·접촉파를 CPU용으로 재구성했다. 원본은 이식한 수식의 연속 색상판이다. 원 제작 도구의 출력과는 색상, 시간, 투영이 다르다. 픽셀은 좌표와 밝기를 단계화하고 하이브리드는 두 결과를 혼합한다.

- node scripts/vfx/bake.mjs로 4개 무장 × 3장 생성. 픽셀은 RGBA 128×128에 32px, 원본과 혼합은 512×512에 128px 16프레임, 왼쪽 위부터 행 우선. 재생이 끝나면 제거한다.
- /studio/#vfx 에서 헤론 D06 롤러의 기존 효과와 비교한다. 방패는 접근탄을 모사한다. 선택한 색상·크기·광량·지속 비율·시차는 무장별 브라우저 저장이며 JSON은 제작 참고용이다. PNG는 조절 전 공용 시트다.
- 알파 2 전장 왼쪽 효과 버튼 또는 -- --vfx=hybrid 로 비교한다. pixel이 기본이며 original, legacy, hybrid를 지원한다. 중포·방패·소총·쌍날에 기존 전장 연출 위로 합성한다. 근접 시네마와 전투 규칙은 유지한다.
- catalog.json의 duration과 life는 초, hits는 클립 비율, pan과 span은 모델 좌표, size는 화면 폭 대비 백분율이다. Studio 시차는 ms다. 공용 시트를 변경하면 prepare.mjs와 Godot import를 다시 실행한다.
