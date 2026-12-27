# 헤론 C 재제작

저장소 루트에서 Node 24와 Blender 4.5.3으로 실행한다. 로컬 Blender 경로는 BLENDER 환경 변수 또는 scripts/mech/build-draft.mjs의 탐색 경로를 쓴다.

```powershell
node scripts/mech/build-draft.mjs 42-heron-c
node production/drafts/42-49-faction-concepts/heron/sheets.mjs
node production/drafts/42-49-faction-concepts/heron/check.mjs c
node --test tests/studio/foundry-rifle.test.mjs
```

- 관절은 02-blueprint/body.json과 SD-02 표준 프레임, 개별 장갑은 armor.py가 원본이다. 국장은 art/factions/marks.json의 duchy 경로를 사용한다.
- production/parts/kits/heron/build.py에서 양 기체의 전용 소총, 총구와 추진구를 조립한다. heron.blend는 중립 계층을 편집할 수 있는 저장본이다. 다시 빌드하면 덮어쓰니 직접 편집한 내용은 별도로 보관한다.
- 같은 폴더의 motion.mjs가 전투용 7클립과 원화 대조용 carry를 공급한다. 04-model/model.glb에 60 Hz로 구웠다. 픽셀 외곽선과 단계별 명암은 웹 렌더러에서 적용한다.
- sheets.mjs는 A와 C 양쪽 GLB가 필요하며 무기를 분리하고 분사 효과를 제외해 같은 배율로 실측도를 만든다.
