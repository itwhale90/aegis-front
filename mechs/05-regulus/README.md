# 05 레귤루스

[기존 원화와 R15 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#original) · [설계도와 R15 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) · [기체 정보](mech.json)

| 폴더 | 자료 |
| --- | --- |
| 01-reference | [기존 원화 · 투명 PNG](01-reference/original.png) |
| 02-blueprint | [R15 완성 도면](02-blueprint/final.svg) · [최종 관절·무기 끝·추진구와 초기 대비 차이](02-blueprint/final.json) ·  [R1 정면·측면 설계도](02-blueprint/blueprint.svg) · [중립 자세와 무장](02-blueprint/turnaround.png) · [상면](02-blueprint/top.png) · [기준 치수](02-blueprint/dimensions.json) · [관절 좌표](02-blueprint/joints.json) |
| 03-illustration | [메인](03-illustration/main.png) · [세로 카드](03-illustration/card.png) · [얼굴](03-illustration/portrait.png) |
| 전장 | [산업단지 배치](../../core/maps/factory-map.mjs) · [전장용 R15 카메라와 창끝 정렬](05-motion/field.mjs) · [에셋 연결과 명중 타이밍](../../web/src/mechs/regulus.mjs) |
| 04-model | [R15 GLB와 여섯 동작](04-model/regulus.glb) |
| 05-motion | [자세와 재생 시간](05-motion/motion.mjs) · [카메라와 표시](05-motion/view.mjs) · [명암과 외곽선](05-motion/ink.mjs) |
| 06-production | [도면 생성](06-production/generate-plan.mjs) · [Blender 조형](06-production/build-regulus.py) · [모션 내보내기](06-production/export-regulus-motion.mjs) |

[전장 8방향 검수](http://127.0.0.1:4179/mech-check.html?id=05-regulus) · [완성 도면과 회전 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#final)

R15에서 목 중심은 R1 대비 Z −2.2 U, 투구 상단은 Y −1 U와 Z −2.2 U, 뿔 기준점은 Z −2.6419 U다. 무릎과 양측 추진구의 회전축은 그대로다. 손잡이는 gripL에 붙고 창끝은 장착점에서 92 U다. 전장 기본 투영 폭은 364 U, 200 px 캔버스, 중심 높이는 58 U, 외곽과 경계는 각각 1 px다. 도감은 2 px와 1 px다.

R1은 중립 자세의 관절과 높이를 정한 초기 도면이다. 이후 수정한 투구와 창, 손의 최종 형태는 R15에서 확인한다. 픽셀 외곽선과 전투 효과는 웹에서 그린다.

## 재생성

저장소 루트에서 아래 명령을 순서대로 실행한다. Blender 4.5를 사용한다. 첫 명령은 설계도와 관절 좌표를 갱신하고 마지막 내보내기는 현재 GLB를 교체한다. 중간 조형은 test-output에 쓴다.

```sh
node mechs/05-regulus/06-production/generate-plan.mjs
blender --background --factory-startup --python-exit-code 1 --python mechs/05-regulus/06-production/build-regulus.py -- --face r10 --lance
node mechs/05-regulus/06-production/export-regulus-motion.mjs 15
npm run mech:plan -- 05-regulus
npm run mechs
npm test
```

[제작 과정](<../../기획문서/02_메카/08_도감 기체 비율과 레귤루스.md>) · [이전 시안과 모델](../../archive/mech-studies/regulus/README.md) · [새 기체 등록](../README.md)
