# 팔라딘 P05 제작 원본

Blender 4.5.3에서 build.py가 공용 humanoid-frame.py, humanoid-plates.py와 skeleton.json을 읽어 중립 조립본을 만든다. paladin.blend는 편집용 중립 모델이다. 05-motion/motion.mjs에서 만든 동작은 배포 GLB에 초당 60프레임으로 기록한다.

- 저장소 루트에서 `npm run mech:rebuild -- 10-paladin`으로 임시 폴더에서 다시 만들고 동일성을 비교한다.
- `node scripts/mech/mech-datum.mjs 10-paladin`은 초기 관절 설계를 그린다. `npm run mech:plan -- 10-paladin`은 실물 GLB의 5면과 관절을 추출한다.
- `node --test tests/mech/mech-sockets.test.mjs`는 웹 자세와 GLB를 동작별로 비교한다. 손잡이와 분사구가 같은 프레임에서 같은 위치로 돌아오는지 확인한다.
- Godot 연출은 presentation.json의 sword 프로필을 사용한다. 방패 표면은 shieldR의 +Z 8U이며 검끝은 weapon의 +Z 62U이다. 3타는 0.20 / 0.425 / 0.70에 순서대로 접촉한다.
- P01과 P04의 초기 비교 자료는 작업용 tmp/10-paladin에만 있다. 정식 재빌드에는 사용하지 않는다.
