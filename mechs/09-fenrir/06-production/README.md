# 펜리르 F23 제작 원본

Blender 4.5.3 LTS와 Node 24.21.0으로 저장소 루트에서 실행한다.

```powershell
node scripts/verify/verify-production.mjs 09-fenrir
```

[실행 순서](source.json)는 다음과 같다.

1. [조형 스크립트](build.py)가 [외장 단면 좌표](profiles.json)와 정식 `02-blueprint/skeleton.json`, `mech.json`의 무장 설정을 읽는다. 공용 `scripts/blender/humanoid-frame.py`로 중립 관절을 만들고 손가락, 등 부스터와 외장을 붙인다. 편집용 `fenrir.blend`와 중립 `blockout.glb`는 작업 폴더의 `06-production`에 생성된다.
2. 공용 `scripts/mech/bake-clips.mjs`가 `05-motion/motion.mjs`의 부유·가속·양손 클로·피격·격파를 GLB로 내보낸다. [팔레트 적용](sync-palette.mjs)은 `05-motion/palette.mjs`의 색을 선형 값으로 변환하고 재질만 갱신한다.
3. [부품 도면](parts.mjs)과 공용 `scripts/mech/final-plan.mjs`로 부품별 단면, 완성 도면, 관절·장착점 좌표를 생성한다. `test-output/prod11/09-fenrir-*/mechs/09-fenrir/`의 `04-model/model.glb`, `02-blueprint/parts.svg`, `final.svg`, `final.json`을 정식 파일과 대조한다.

조형 변경은 Python 원본과 단면 좌표에 반영한다. 이전 F01 중립 도면과 실험 결과는 기존 시안 폴더에 남아 있으며 F23 재현에는 필요하지 않다.
