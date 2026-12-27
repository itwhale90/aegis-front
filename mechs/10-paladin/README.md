# 10 팔라딘 · P05

[도감](http://127.0.0.1:4179/mech-viewer.html?id=10-paladin) · [기체 비교실](http://127.0.0.1:4179/mech-lineup.html) · [8방향](http://127.0.0.1:4179/mech-check.html?id=10-paladin) · [제작 기준](<../../기획문서/02_메카/13_인간형 메카 공통 제작 기준과 팔라딘 검수.md>)

|원화|본체|제작|
|---|---|---|
|[도감 원본](01-reference/original.png) · [설정화](02-blueprint/turnaround.png)|[중립 설계](02-blueprint/plan.svg) · [완성 도면](02-blueprint/final.svg)|[Blender](06-production/paladin.blend) · [동작 포함 GLB](04-model/model.glb)|
|[메인](03-illustration/main.png) · [카드](03-illustration/card.png) · [얼굴](03-illustration/portrait.png)|[관절 위치](02-blueprint/final.json) · [무장](mech.json)|[형상 생성](06-production/build.py) · [동작](05-motion/motion.mjs) · [Godot](presentation.json)|

## 수정 이력

- P01 · R15의 28개 기준점에 검과 방패를 독립적으로 연결했다. 첫 검 길이 50U는 사선에서 짧았고 망토 안쪽이 금색으로 보였다.
- P02 · 검을 62U로 늘리고 검날과 흉갑을 보강했다. 어깨판에 금띠를 둘렀다.
- P03 · 망토 금테를 가장자리 부품으로 바꾸고, 다리와 제트의 방향, 상완과 별도로 움직이는 어깨 장갑을 조정했다.
- P04 · 어깨 돔의 돌출을 줄이고 검을 휘두를 때 가드가 외장에 닿는 자세를 수정했다. 대기와 공격 손목, 3단 연격의 타격점과 방패 전개를 검증했다.
- P05 · 확대 상태에서 이마 장식과 턱을 입체적인 면으로 나누고 금색 무릎과 뿔 위 여백을 보완했다. 최종 중립 관절은 초기 설계와 동일하다.

[부위별 기록](<06-production/부위별 검수.md>) · [재생성](06-production/README.md)
