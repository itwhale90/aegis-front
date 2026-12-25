# 05 레귤루스

[기존 원화와 R15 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#original) · [설계도와 R15 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) · [기체 정보](mech.json)

| 폴더 | 자료 |
| --- | --- |
| 01-reference | [기존 원화 · 투명 PNG](01-reference/original.png) |
| 02-blueprint | [R1 정면·측면 설계도](02-blueprint/blueprint.svg) · [중립 자세와 무장](02-blueprint/turnaround.png) · [상면](02-blueprint/top.png) · [기준 치수](02-blueprint/dimensions.json) · [관절 좌표](02-blueprint/joints.json) |
| 03-illustration | [메인](03-illustration/main.png) · [세로 카드](03-illustration/card.png) · [얼굴](03-illustration/portrait.png) |
| 전장 | [산업단지 배치](../../src/maps/factory-map.mjs) · [전장용 R15 카메라와 창끝 정렬](05-motion/field.mjs) · [에셋 연결과 명중 타이밍](../../src/mechs/regulus.mjs) |
| 04-model | [R15 GLB와 여섯 동작](04-model/regulus.glb) |
| 05-motion | [자세와 재생 시간](05-motion/motion.mjs) · [카메라와 표시](05-motion/view.mjs) · [명암과 외곽선](05-motion/ink.mjs) |
| 06-production | [도면 생성](06-production/generate-plan.mjs) · [Blender 조형](06-production/build-regulus.py) · [모션 내보내기](06-production/export-regulus-motion.mjs) |

R1은 중립 자세의 관절과 높이를 정한 초기 도면이다. 이후 수정한 투구와 창, 손의 최종 형태는 R15에서 확인한다. 픽셀 외곽선과 전투 효과는 웹에서 그린다.

## 재생성

저장소 루트에서 아래 명령을 순서대로 실행한다. Blender 4.5를 사용한다. 첫 명령은 설계도와 관절 좌표를 갱신하고 마지막 내보내기는 현재 GLB를 교체한다. 중간 조형은 test-output에 쓴다.

```sh
node mechs/05-regulus/06-production/generate-plan.mjs
blender --background --factory-startup --python-exit-code 1 --python mechs/05-regulus/06-production/build-regulus.py -- --face r10 --lance
node mechs/05-regulus/06-production/export-regulus-motion.mjs 15
node scripts/build-mech-gallery.mjs
npm test
```

[제작 과정](<../../기획문서/08_도감 기체 비율과 레귤루스.md>) · [이전 시안과 모델](../../tmp/regulus/README.md) · [새 기체 등록](../README.md)
