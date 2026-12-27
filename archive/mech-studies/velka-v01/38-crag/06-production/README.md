# 바스티온 · 제작 원본

Blender 4.5.3과 Node 24에서 저장소 루트의 `npm run mech:build -- 34-bastion`로 초안을 만든다.
입력은 `02-blueprint/body.json`, `mech.json`, `06-production/build.py`, `05-motion/motion.mjs`다.
정식 등록 이후에는 `node scripts/verify/verify-production.mjs 34-bastion`로 복사본의 `02-blueprint/skeleton.json`과 원본을 사용해 `04-model/model.glb`와 완성 도면을 재현한다.

## 연출 검수

- [ ] `presentation.json.example`의 창 설정을 실제 무장 유형과 GLB 클립에 맞춘다. 초안의 공격 이름은 attack이다.
- [ ] 중립과 부유에서 좌우 손, 추진구 위치와 방향, 무기 길이, 발바닥을 확인한다.
- [ ] 공격 접촉과 복귀를 효과를 켜고 끈 상태로 8방향에서 비교한다.
- [ ] 검수한 설정만 `presentation.json`으로 옮겨 mech.json의 presentation에 파일명을 연결하고 enabled를 켠다.
