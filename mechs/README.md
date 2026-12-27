# 기체 제작실

[개발용 부품 조립](http://127.0.0.1:4179/tools/foundry/index.html) · [혼합 설계 예시](http://127.0.0.1:4179/tools/foundry/index.html?example=fleet) · [부품 재사용과 Alpha 검수 기준](<../기획문서/02_메카/15_개발용 메카 부품 조립과 생산 표준.md>)

양산기는 무장과 체형을 먼저 선택하고 부품·도색·문양을 설계 JSON으로 보관한다. 일반 출력은 `model.glb`, Godot Alpha는 `alpha.glb`를 사용한다. 원본은 보존하고 신규 기체 등록 전까지 조립본은 별도로 검수한다.

## 완성형 원본의 도색

[도감 상세](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#main)의 **도색**에서 국가 팔레트와 기체별 재질 색을 바꾼다. **어깨 문양**은 정면 기준 좌우를 함께 또는 따로 편집한다. 투명 PNG를 불러오면 투명도를 기준으로 32×32 단색 실루엣을 만든다. 원본 보기로 비교하고 저장을 누르면 이 브라우저의 해당 기체에만 적용된다. 2D, GLB, 전장에 편집본을 자동 반영하지 않는다.

새 기체는 [기본 색](../web/src/mechs/finish.mjs)에 실제 사용하는 재질의 밝은 면 색을 등록하고 [견갑 위치](../web/src/mechs/finish-seats.mjs)에 좌우 메시 이름과 기준점을 추가한다. X는 바깥쪽, Y는 위, Z는 앞을 향한다. 문양은 견갑 정점의 관절 기준 좌표를 사용한다. 좌우 독립 편집과 정면·사선·후면, 공격 중 가림을 검수한다. 원본 모델과 전용 모션 파일은 변경하지 않는다. 로컬 서버에서 `node tests/browser/browser-finish.mjs`로 확인한다.

## 정식 기체와 제작 자료

| 기체 | 제작 기록 | 검수 |
| --- | --- | --- |
| 05 레귤루스 | [R15](05-regulus/README.md) · [설계도](05-regulus/02-blueprint/blueprint.svg) · [완성 도면](05-regulus/02-blueprint/final.svg) | [설계도와 3D](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) · [8방향](http://127.0.0.1:4179/mech-check.html?id=05-regulus) |
| 09 펜리르 | [F23](09-fenrir/README.md) | [클로와 부스터](http://127.0.0.1:4179/mech-viewer.html?id=09-fenrir) |
| 10 팔라딘 | [검과 보조 방패](10-paladin/README.md) · [공통 비율](<../기획문서/02_메카/13_인간형 메카 공통 제작 기준과 팔라딘 검수.md>) | [기체 비교](http://127.0.0.1:4179/mech-lineup.html) |
| 18 램파트 | [R21](18-rampart/README.md) | [쌍방패 동작](http://127.0.0.1:4179/mech-viewer.html?id=18-rampart) |
| 벨카 연방 | [37 플린트](37-flint/) · [38 크래그](38-crag/) · [39 스위프트](39-swift/) · [40 스파이어](40-spire/) | [4종 비교](http://127.0.0.1:4179/mech-lineup.html?unit=velka) · [스위프트 이전 버전](http://127.0.0.1:4179/mech-lineup.html?unit=velka&compare=39-swift) · [적색 중대](http://127.0.0.1:4179/?field=red-company) |

[전투 기체 도감](http://127.0.0.1:4179/mech-codex.html) · [전체 이미지 도감](http://127.0.0.1:4179/mech-gallery.html) · [얼굴 이미지 제작 기준](<../기획문서/02_메카/14_벨카 연방 양산기와 얼굴 이미지 제작 기준.md>) · [병종별 비행 자세](../web/src/mechs/red-motion.mjs)

[제작 체크리스트](<../기획문서/02_메카/09_신규 메카 제작과 전장 검수 체크리스트.md>)에서 원화의 특징과 병종을 먼저 정한다. 도감의 기존 번호를 유지하고 새 기체는 사용하지 않는 번호를 쓴다. 아래 NN-slug, 이름, 병종ID는 실제 값으로 바꾼다. 명령은 프로젝트 루트에서 실행한다.

## 1. 작업 폴더와 첫 뼈대

```sh
npm run mech:new -- NN-slug 이름 병종ID standard
npm run mech:build -- NN-slug
```

- 병종은 line, shield, scout, cannon, tempest, sniper 중 하나다. production/drafts/NN-slug에 6개 하위 폴더와 설정, 모션, Blender 시작 파일이 생긴다. 같은 ID는 덮어쓰지 않는다. 초안은 도감과 배포 대상에서 빠진다.
- Blender 4.5를 사용한다. BLENDER 환경 변수에 실행 파일을 지정하거나 `.local/blender-4.5.3-windows-x64/`의 Blender, 이전 test-output 설치본, PATH의 blender 순으로 찾는다. Node 24에서 확인했다.
- [SD-02 비교실](http://127.0.0.1:4179/tools/foundry/frames/index.html)에서 경량(light), 표준(standard, 생략 시 기본), 중장(heavy)을 선택한다. 병종과 무장은 체형과 독립이다. [비율과 검수 기준](<../기획문서/02_메카/16_무장과 독립된 공용 프레임 3종과 검수 기준.md>)을 따른다.
- 세 체형의 기본 동작은 [D 수평 부유](../tools/foundry/flight/index.html?compare=CD&yaw=0)다. 빈손 초안의 `05-motion/motion.mjs`에서 `sampleBody` 다음에 `applyFlightPose`를 호출한다. 무장 전용 동작을 추가한 뒤 부유와 이동 시작·종료 시점의 하체가 이어지는지 확인한다.
- 소총 초안은 `npm run mech:new -- NN-slug 이름 병종ID standard rifle`로 만든다. 체형 뒤의 무장을 생략하면 line은 rifle, 다른 병종은 none으로 시작한다. line도 none을 지정하면 빈손으로 만들 수 있다. 소총은 `sampleRifle`에 D 부유와 [B → C → B 파지](../tools/foundry/rifle/index.html?compare=hybrid&clip=attack&yaw=65)가 포함된다.
- 01-reference/original.png에 투명 원화를 둔다. 02-blueprint/body.json의 anchors는 선택한 체형의 중립 좌표 사본이다. ratios에서 관절 간격을 조절하고 장갑 실루엣은 06-production/armor.py에서 다듬는다. 모델 전체에 배율을 곱하지 않는다.
- mech:build는 DRAFT 상태의 02-blueprint/skeleton.json, 06-production/blockout.glb, 04-model/model.glb와 완성 도면을 다시 쓴다. 편집용 원본은 별도 파일에 둔다. 수동 장갑 작업은 06-production/build.py에서 시작한다. 기본 도형은 관절과 무장 길이를 확인하는 용도다.
- 새 초안은 관절 원본에서 02-blueprint/plan.svg를 자동 생성한다. http://127.0.0.1:4179/mech-lineup.html?draft=NN-slug 에서 정식 기체와 나란히 회전하고 기준선을 켠다. 전용 팔레트는 05-motion/palette.mjs에 두고 초안의 lineup.palette로 지정한다.
- http://127.0.0.1:4179/mech-check.html?draft=NN-slug 에서 장식 전에 동작과 실루엣부터 본다. 로컬 서버는 npm start로 연다. 공용 재질명과 명암은 [픽셀 렌더러](../web/src/mechs/pixel-ink.mjs)를 기준으로 한다.

## 2. 공용으로 유지할 것과 직접 만들 것

초안에는 레귤루스의 설정을 복사한 `presentation.json.example`과 `06-production/README.md`의 검수표가 포함된다. 예시는 비활성 상태이며 자동 등록되지 않는다. 무장 유형, 클립명, 발광색과 접촉 위치를 검수한 다음에만 `presentation.json`으로 복사한다. `mech.json`에 `"presentation": "presentation.json"`을 추가하고 연출 설정의 `enabled`를 켠다. 기본 초안의 공격 클립은 `attack`이므로 레귤루스의 `thrust`를 그대로 넣으면 안 된다.

| 기준 | 원본 |
|---|---|
| 관절·기준점 28개와 체형 변환, 부유 자세, 공통 클립 시간, 전장 카메라 | [humanoid.mjs](../web/src/mechs/humanoid.mjs) |
| 장갑, 얼굴, 등 장비, 무기 메시 | 기체의 06-production |
| 병종·고유 판정 키, 무기 축과 길이, 손과 추진구, 이름·프레임·그림 | 기체의 mech.json |
| 전용 공격 자세와 타격 시각 | 05-motion/motion.mjs의 sample과 clips |
| 도감·전장 카메라 연결 | 05-motion/view.mjs와 field.mjs |
| 정면·좌우·후면·상면과 실제 관절 위치 | GLB에서 뽑은 02-blueprint/final.svg와 final.json |

+Y는 위, +Z는 전방이다. R15의 L과 R은 정면 화면 왼쪽과 오른쪽이다. 무장 로컬 원점은 손의 grip이며 rig.tip은 로컬 방향 벡터, length는 실제 끝까지 거리다. 05-motion은 매번 절대 시간으로 자세를 복원한다. 효과를 꺼도 준비·명중·회복이 보여야 한다. 기본 예시는 한 손 무장을 사용한다. 양손·다족·독립 포탑은 추가 장착점과 정렬 검사가 필요하다.

## 3. 등록과 검수

도감에 먼저 등록할 때는 확정한 모델과 동작, 그림, 도면을 mechs에 두고 battle 항목을 생략한다. 두 도감은 생성된 gallery.json의 detailPage, preview, version을 읽는다. 기본 전투와 편집기에는 battle을 등록한 뒤에만 노출한다. 배경이 포함된 원화는 transparent를 false로, 모델에서 렌더링한 픽셀 그림은 render를 true로 표기한다. 표준 뷰어의 구도마다 frames에 pitch(도), span(세로 범위), clipSpan(동작별 범위), focus(부품 기준점), offset(중심 보정)을 지정할 수 있다. 전장 시점은 영향을 받지 않는다.


1. 병종별 기본 특성이 예시로 들어간다. battle.type, ability, trait, effect, attack과 공격 클립을 실제 기체에 맞춰 검수한다. 새 고유 효과는 [판정 키](../core/battle/abilities.mjs)와 규칙, 미리보기·실제 피해 검사를 함께 작성한다. 이동 후 다른 공격이면 movingAttack, movingStrike를 둔다. 사격·포격 클립을 구분하려면 actions에 shot, salvo, beam 등의 이벤트 키와 클립 이름을 연결한다. role은 도감 설명이다.
2. 03-illustration에 투명 main.png, card.png, portrait.png를 넣는다. 배경은 [공용 배경](../art/backdrops/)에서 선택한다. 도감 전용 기체는 fieldViewer에 05-motion/field.mjs를 지정하면 전장 목록에 넣지 않고 8방향을 검수할 수 있다. 표준 뷰어의 무장 프레임에 inspect를 켜고 focus에 손목 등 상위 노드 이름을 지정하면 그 하위 부품만 회전한다. 기존 컨셉과 같은 ID를 쓰면 갤러리는 패키지 원화를 먼저 보여주고 이전 그림을 보존한다.
3. 색상을 바꿀 때는 도감과 8방향 뷰어의 sRGB 팔레트, 다운로드 GLB의 선형 기본색을 함께 확인하고 완성 도면과 부품 도면도 다시 만든다. [펜리르 작업 순서](09-fenrir/README.md)를 참고한다. 최종 GLB를 확인한 뒤 버전을 확정한다. 초안에서 `npm run mech:plan -- NN-slug --draft`로 완성 도면과 실제 좌표를 갱신한다. final.json의 changes에 기록된 관절 차이를 검토하고 기존 파일이 없는 mechs/NN-slug로 완성 폴더를 옮긴다. 등록된 모델을 갱신할 때는 --draft를 뺀다. 도면은 효과를 제외한 중립 형상이며 그림마다 맞춤 배율을 쓰므로 수치는 U로 비교한다.
4. `npm run mechs`로 도감과 전장 목록을 한 번에 갱신한다. assets/special-mechs/gallery.json과 core/mechs/packages.generated.mjs는 직접 편집하지 않는다. 병종, 기체 ID, 전장 개체 ID를 각각 type, mech, id로 유지한다. 기존 저장의 mech 생략은 병종 기본 기체다.
5. `npm run mech:check`와 `npm test`를 실행한다. 도면 재현, 장착점, 클립, 편집맵 왕복과 피해를 확인한다. `npm run mech:smoke`는 test-output에 검수용 뼈대를 생성해 Blender 경로부터 GLB 모션까지 확인한다.
6. 전용 Playwright의 index.mjs 경로를 PLAYWRIGHT_PATH에, 브라우저 설치 폴더를 PLAYWRIGHT_BROWSERS_PATH에 지정한다. 실행 중인 로컬 서버에 `node tests/browser/browser-mech-pipeline.mjs`로 검수 화면과 에디터, 실제 전투를 확인한다. CHECK_DRAFT에 smoke 결과의 test ID를 넣으면 임시 모델도 확인한다. 실기기 결과는 분리해서 기록한다.
7. `node scripts/build/build-vercel.mjs`는 로컬 배포본을 만든다. 업로드와 배포는 별도 요청 때 진행한다.

## 4. 정식 기체 재현

[Alpha 등록과 공용 모션 검수](../godot/alpha/MECH_GUIDE.md)에서 창·클로·쌍방패 예시와 명령을 확인한다. `npm run mechs`는 웹 도감과 전장 목록, Alpha 명단을 함께 생성한다.

[레귤루스 R15](05-regulus/06-production/README.md) · [펜리르 F23](09-fenrir/06-production/README.md) · [램파트 R21](18-rampart/06-production/README.md)

저장소 루트에서 `node scripts/verify/verify-production.mjs`를 실행한다. 한 대만 검사할 때는 명령 끝에 `09-fenrir`처럼 기체 ID를 붙인다. Blender 4.5.3 LTS와 Node 24.21.0으로 확인했다. 실행 파일은 초안과 같은 순서로 찾는다.

검사기는 매번 `test-output/prod11/<기체 ID>-<임의값>/`에 독립된 작업 폴더를 만든다. 정식 패키지의 조형·동작 원본과 공용 제작 모듈만 복사한다. `tmp/`와 배포 GLB는 재생성 입력에 포함하지 않는다. 정식 GLB의 SHA-256과 재수출본이 일치하고, 완성 도면과 좌표도 줄바꿈을 제외하고 같아야 통과한다. 불일치 시 결과는 해당 작업 폴더에 남고 배포 파일은 바뀌지 않는다.

각 `06-production/source.json`의 `script`는 Blender에서 실행하는 Python 파일이다. `blend`는 편집 원본, `args`는 Python에 넘길 인수다. `before`와 `after`는 조형 전과 모션 내보내기 후 순서대로 실행할 Node 파일이다. 기본 경로는 `blockout.glb`에 `05-motion/motion.mjs`의 동작을 입힌다. 전용 내보내기가 필요하면 `export`에 Node 파일과 인수를 순서대로 적는다. `drawings`에는 추가로 대조할 도면 이름을 적는다. 새 기체는 초안에서 사용한 중립 좌표를 `02-blueprint/skeleton.json`으로 함께 보존한다.

기본 큐브 초안은 Blender 4.5.3에서 모서리를 깎을 때 사용하지 않는 UV 좌표(`TEXCOORD_0`)가 재수출 간 최대 약 0.00000018 달라진 사례가 있다. 이 경우에도 SHA-256 비교는 실패한다. 정식 등록 전 두 번 내보내고 차이가 난 속성을 확인한다. 텍스처를 쓰지 않는 신규 조형은 제작 원본에서 불필요한 UV 생성을 꺼도 된다. 기존 세 기체의 재현 검사에서는 같은 현상이 발생하지 않았다.
