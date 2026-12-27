# 헤론 A 재제작

저장소 루트에서 Node 24와 Blender 4.5.3으로 실행한다. 로컬 Blender 경로는 BLENDER 환경 변수 또는 scripts/mech/build-draft.mjs의 탐색 경로를 쓴다.

```powershell
node scripts/mech/build-draft.mjs 42-heron-a
node production/drafts/42-49-faction-concepts/heron/sheets.mjs a
node production/drafts/42-49-faction-concepts/heron/check.mjs all
node --test tests/studio/foundry-rifle.test.mjs
```

- 관절은 02-blueprint/body.json과 SD-02 표준 프레임, 개별 장갑은 armor.py가 원본이다. 국장은 art/factions/marks.json의 duchy 경로를 사용한다.
- production/parts/kits/heron/build.py에서 양 기체의 전용 소총, 총구와 추진구를 조립한다. heron.blend는 중립 계층을 편집할 수 있는 저장본이다. 다시 빌드하면 덮어쓰니 직접 편집한 내용은 별도로 보관한다.
- 05-motion/motion.mjs가 전투용 7클립과 원화 대조용 carry를 공급한다. 04-model/model.glb에 60 Hz로 구웠다. 픽셀 외곽선과 단계별 명암은 웹 렌더러에서 적용한다.
- sheets.mjs a는 A에서 무기를 분리하고 분사 효과를 제외해 같은 배율로 실측도를 만든다.
- A02의 검사는 A01과 비투구 정점과 자세 트랙이 같은지 확인하고, reference.mjs에 지정한 원화 비율과 1%p 넘게 차이가 나면 실패한다. 허용치는 이 원화에만 적용한다.

## 버전별 보관과 재생

- A01~A09는 04-model/aNN.glb 및 06-production/aNN.blend에 각각 보관한다. A02에는 armor-a02.py도 있다. 각 Blender 파일은 중립 편집용이며, 동작이 구워진 GLB가 시안별 재생 기준이다. 이전 버전을 다음 작업의 출발점으로 쓸 때는 따로 복사한다.
- 현재 빌드 대상 A10은 armor.py, 05-motion/motion.mjs 및 05-motion/palette.mjs다. A03~A09 중간 단계는 보관한 Blender와 GLB로 확인한다. 최신 생성기를 다시 실행하면 model.glb와 heron.blend가 갱신된다. C의 공용 팔레트·소총·추진기 기본값은 그대로 쓴다.
- check.mjs all은 A01~A10과 C를 읽는다. a02 a10처럼 개별 지정도 된다. 비교실은 각 GLB 고유 클립을 재생하며 A01~A08과 C는 키트 팔레트, A09와 A10은 A 전용 팔레트를 쓴다. 시안이 추가되면 비교실과 검사 목록 양쪽에 등록한다.
- 무장 5면도와 비무장 실측도는 현재 A10 전용이다. 중립의 nozzleL/R은 표준 프레임의 장착 기준으로 유지한다. 실제 분사 위치는 mech.json의 rig.exhaust가 가리키는 vernierL/R이다.
