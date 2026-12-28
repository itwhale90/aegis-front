---
name: aegis-vfx
description: AEGIS FRONT 전투 시각 효과 제작, Studio 4종 비교, Godot 알파 2 검수
---

# 전투 이펙트 제작

1. art/vfx/README.md에서 출처와 라이선스를 확인한다. 기존 효과와 전투 판정을 보존한다.
2. tools/foundry/preview.mjs의 anchor와 실제 클립의 접촉 프레임을 확인한다. 화면 고정 좌표를 피하고 양쪽 사선과 측면에서 확인한다.
3. art/vfx/catalog.json에 무장별 시간을 초 단위로 넣는다. hits만 정규화된 시점이다. scripts/vfx/bake.mjs에서 투명 여백과 마지막 빈 프레임을 지키며 세 표현을 만든다.
4. node scripts/vfx/bake.mjs 실행 후 node --test tests/studio/vfx.test.mjs로 검사한다. 효과음 변경에는 aegis-audio를 사용한다.
5. Studio #vfx에서 기존·원본·픽셀·하이브리드를 같은 프레임으로 검수한다. 발광이 얼굴, 방패 국장, 체력, 피격 수치를 가리지 않게 한다. 작은 화면에서도 반복 재생한다.
6. 승인된 무장만 godot/alpha2/prepare.mjs와 game/tactical.gd에 연결한다. Godot에서 실제 접촉과 반동을 검수하고 픽셀을 기본으로 사용하고 비교 옵션을 유지한다. 물리 기기와 브라우저 모의 검수를 구분해 보고한다.
