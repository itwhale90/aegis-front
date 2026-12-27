# 레귤루스 R15 제작 원본

Blender 4.5.3 LTS와 Node 24.21.0으로 저장소 루트에서 실행한다.

```powershell
node scripts/verify/verify-production.mjs 05-regulus
```

[실행 순서](source.json)에 따라 별도 작업 폴더에서 아래 과정을 재현한다.

1. [설계도 도구](generate-plan.mjs)가 `02-blueprint/dimensions.json`과 이 폴더의 도면 모듈로 `joints.json`을 만든다.
2. [Blender 조형](build-regulus.py)에 `--face r10 --lance`를 넘긴다. 이 폴더의 `regulus-*.py`를 함께 사용한다. r10은 안면 조형 버전이고 최종 기체 버전은 R15다. 49가지 자세의 부품 간섭을 검사하고 작업 폴더의 `test-output/regulus-equipped.glb`를 만든다.
3. [모션 내보내기](export-regulus-motion.mjs)에 `15`를 넘긴다. `05-motion`의 자세·배색과 공용 `scripts/mech/bake-clips.mjs`를 사용한다. 창과 손의 중립 자세를 먼저 정렬한 뒤 부유·가속·찌르기·돌진·피격·격파를 저장한다.
4. `test-output/prod11/05-regulus-*/mechs/05-regulus/`의 `04-model/regulus.glb`, `02-blueprint/final.json`, `final.svg`를 정식 파일과 대조한다. 내보내기 도구를 직접 실행하면 정식 GLB를 바꾸므로 재현에는 위 검증 명령을 사용한다.
