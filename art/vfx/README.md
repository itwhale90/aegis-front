# 헤론 전투 이펙트

[SunneV · Eteru](https://github.com/SunneV/Eteru-ThreeJS-VFX/tree/ee0d75252eb9d397f5536d1d8f2cc925c3f4d016) Apache 2.0. 재배포 시 LICENSE와 NOTICE를 포함한다. 음향 출처와 별도 사용 조건은 [효과음 기록](eteru-audio/README.md)을 참조한다.

src/blocks/combat/impactFlash.js의 십자 광선·별·링과 barriers/hexBarrier.js의 육각 격자·접촉파를 CPU용으로 재구성했다. 원본은 이식한 수식의 연속 색상판이다. 원 제작 도구의 출력과는 색상, 시간, 투영이 다르다. 픽셀은 좌표와 밝기를 단계화하고 하이브리드는 두 결과를 혼합한다.

- node scripts/vfx/bake.mjs로 기존 5개 무장 × 3장 및 개선판 12장 생성. 픽셀은 RGBA 128×128에 32px, 원본과 혼합은 512×512에 128px 16프레임, 왼쪽 위부터 행 우선. 재생이 끝나면 제거한다.
- /studio/#vfx 에서 헤론 D06 롤러의 기존 효과와 비교한다. 방패는 접근탄을 모사한다. 선택한 색상·크기·광량·지속 비율·시차는 무장별 브라우저 저장이며 JSON은 제작 참고용이다. PNG는 조절 전 공용 시트다.
- 알파 2 전장 왼쪽 효과 버튼 또는 -- --vfx=hybrid 로 비교한다. 기존 pixel, original, legacy, hybrid를 지원한다. 중포·방패·소총·쌍날에 기존 전장 연출 위로 합성한다. 근접 시네마와 전투 규칙은 유지한다.
- catalog.json의 duration과 life는 초, hits는 클립 비율, pan과 span은 모델 좌표, size는 화면 폭 대비 백분율이다. Studio 시차는 ms다. 공용 시트를 변경하면 prepare.mjs와 Godot import를 다시 실행한다.

## 공용 픽셀 개선판

`*-plus.png`는 위 Eteru 기반 CPU 수식에 방향성 화염, 타원형 압력파, 파편, 시차를 둔 화구를 추가한 파생 작업이다. 먼지·연기·추진 불꽃은 자체 절차식으로 생성한다. Eteru에서 완성된 애니메이션 파일을 가져오지 않는다. 라이선스와 고지는 기존 LICENSE 및 NOTICE를 유지한다.

- 4열×4행, 행 우선, 마지막 칸은 빈 프레임. 프레임 간 혼합 없이 최근접 샘플링을 권장한다.
- 32px 칸은 rifle, impact, smoke, dust, jet. 64px 칸은 cannon, shield, blades, beam, sniper, missile, blast. 밉맵 없는 RGBA8 전체는 2,162,688바이트다.
- jet, beam, shield, blades, dust, smoke는 회색조이며 재생 시 색을 입힌다. rifle, sniper, jet은 화면 오른쪽으로 방출되며 blades의 절단선은 수평이다. missile은 착탄 공용, blast는 격파용이다.

## 전장과 Studio

- 기본값은 픽셀+다. 기존 비교는 Godot 실행 인수 `--vfx=pixel` 또는 전장 설정에서 선택한다. 전투 결과와 타격 시점은 전투 규칙과 기존 모션이 결정한다.
- 웹·모바일·절전은 64px인 7종에 대해 별도로 생성한 compact 시트를 사용한다. 12종 합계 RGBA8 768KiB이며 밉맵과 엔진 비용을 제외한 값이다. 절전에서는 파편과 연기를 줄이고 미사일 두 발마다 착탄 시트를 하나만 겹친다.
- Studio의 절전 비교는 같은 compact 파일을 사용한다. 숫자는 해당 시트 한 장의 RGBA8 기준이다. 시트가 없던 기존 효과는 모식도로 표시한다. 기체 시연의 조절값은 브라우저에만 저장한다.
- 용광로 바닥과 금속의 반사광은 공격당 한 선분을 사용한다. 이동과 피격 시트는 전장 HUD에 직접 그려서 개별 생성 노드나 타이머가 필요 없다.
