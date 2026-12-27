# 램파트 R21 제작 원본

Blender 4.5.3 LTS와 Node 24.21.0으로 저장소 루트에서 실행한다.

```powershell
node scripts/verify/verify-production.mjs 18-rampart
```

[실행 순서](source.json)에 따라 [편집 원본](rampart.blend)의 복사본을 Blender에서 열고 [내보내기](export.py)로 중립 형상의 `06-production/blockout.glb`를 만든다. Blender 동작 내보내기는 끈다. 공용 `scripts/mech/bake-clips.mjs`가 `05-motion/motion.mjs`에 정의된 9개 동작을 저장한다.

[검사기](check.mjs)가 `02-blueprint/design.json`과 재수출 GLB를 읽어 28개 중립 기준점과 1,044개 동작 시점, 방어 중 쌍방패 간격을 확인한다. `test-output/prod11/18-rampart-*/mechs/18-rampart/`의 `04-model/model.glb`, `02-blueprint/final.json`, `final.svg`를 정식 파일과 대조한다.

편집 원본의 방패 손잡이와 등 축전기 축을 유지한다. R21 카드·얼굴 재촬영은 [기체 제작 기록](../README.md)의 절차로 따로 진행한다.
