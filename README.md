# AEGIS FRONT

브라우저에서 플레이하는 턴제 메카 SRPG 전투 프로토타입입니다. 위치, 고저차, 빔 차단과 병종 간 협력을 시험할 수 있습니다.

[폐쇄된 군수 산업단지](http://127.0.0.1:4179/)에서 새 전투를 시작하면 레귤루스가 먼저 선택됩니다. 인접한 적 기동기를 한 번 누르면 예상 피해가 표시되고, 같은 대상을 다시 누르면 창을 찌릅니다. 이동이나 도약 뒤에는 돌진 공격이 나갑니다. 두 동작 모두 기동기의 근접 판정을 사용합니다. 무장 옆 기체 이미지를 누르면 전신 일러스트와 도감 링크가 열립니다.

### 산업단지 조작

- 같은 편을 통과해 빈 칸으로 이동합니다. 파란 점선은 일반 이동, 금색 곡선은 도약입니다. 화염 피해는 행동 확정 시 반영됩니다.
- 이동을 마친 칸을 다시 누르면 대기합니다. 확정 전에는 다른 목적지를 고르거나 이동을 취소할 수 있습니다. 아이기스의 방어는 이동 전후 모두 사용할 수 있습니다.
- 관통 빔과 미사일은 무장을 한 번 누른 뒤 지면을 조준합니다. 같은 칸을 다시 누르면 공격합니다. 실제 사선이나 폭발 범위에 적 또는 건물이 있어야 하고 아군이 맞으면 추가로 확인합니다. 건물은 바닥 칸을 누르세요.
- 행동이 끝나면 다음 기체를 자동 선택합니다. 마지막 행동 후에는 **전장 확인**으로 머무르거나 **턴 종료**로 적 턴을 시작합니다.

기존 산업단지 전투는 최초 합류 시 `aegis-front:backup:factory-before-regulus:v1`에 원본을 보관합니다. 진행 중인 전투에서는 기존 기체와 임시 이동 경로를 피해서 합류합니다. 종료된 전투는 새 전투를 시작할 때부터 적용됩니다. 에디터 기본 편성과 다른 작전은 그대로 유지합니다.

## 기체 제작 자료

[기체별 폴더와 등록 방법](mechs/README.md) · [05 레귤루스](mechs/05-regulus/README.md) · [정면·측면 설계도](mechs/05-regulus/02-blueprint/blueprint.svg) · [설계도와 R15 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) · [이전 시안](tmp/README.md)

## 실행과 검증

Node.js 20 이상에서 프로젝트 폴더를 열고 `npm start`를 실행합니다. 기본 주소는 [로컬 전투](http://127.0.0.1:4179/)입니다. 빌드나 외부 패키지 설치 없이 실행됩니다.

- `npm test` — 전투 규칙, 저장 복원, 카메라 계산 등 `tests/*.test.mjs` 실행
- `node tests/browser-check.mjs` — 기본 브라우저 회귀 검사. 로컬 서버를 실행하고 `PLAYWRIGHT_PATH`에 설치된 Playwright의 `index.mjs` 경로를 지정합니다. 브라우저 검사는 Playwright 전용 Chromium을 사용합니다.
- `node tests/benchmark.mjs` — 전투 계산 성능 측정
- 추가 검증과 과거 결과는 [VALIDATION.md](VALIDATION.md)에 기록합니다.

## 전장과 도감

| 메뉴 | 내용 |
| --- | --- |
| 폐쇄된 군수 산업단지 | 새 게임의 기본 전장. 16×12칸에서 레귤루스를 포함한 아군 6기로 적 8기를 상대합니다. [전장 지형 기획](기획문서/01_전장%20지형과%20폐쇄된%20군수%20산업단지.md) |
| [맵 에디터](map-editor.html) | 산업단지 지형과 높이, 아군·적군 및 중계기 위치를 편집하고 테스트합니다. [사용법](기획문서/02_인게임%20맵%20에디터.md) |
| 고가 중계소 | 8×6칸에서 계단, 도약, 단차와 빔 차단을 시험합니다. |
| 광역 중계 기지 | 20×15칸 전투입니다. |
| 광역 기동 시험장 | 22×16칸에 16기가 배치됩니다. 사선 보기에서 먼 기체와 가까운 기체의 크기를 조절할 수 있습니다. |
| 기체 도감 | 워든·아이기스·스트라이더·랜서의 대기, 공격, 피격을 확인합니다. 공격과 피격은 실전 연출을 사용합니다. |
| 전체 기체 이미지 도감 | 기존 디자인 시안·투명 기본 이미지·이전 자세·부대 모음을 검색하고, 같은 기체의 이미지를 전환하거나 원본 PNG를 저장합니다. |
| [전장 그래픽 비교](terrain-lab.html) | [산업단지 그래픽 기획](기획문서/03_산업단지%20타일과%20건물%20그래픽%20개선.md)의 A/B/C 시점을 함께 조절합니다. |
| 훈련 및 개발 시안 | 돌파 훈련, 시점 비교, 타격 연출, 조명·부품 시안을 엽니다. |

휠로 커서 기준 확대·축소, 빈 공간 드래그나 WASD로 화면 이동을 할 수 있습니다. 회전 가능한 사선 전장은 우클릭 좌우 드래그 또는 Q/E로 돌립니다. 상하 기울기는 작전 메뉴에서 켤 수 있으며 기본은 꺼져 있습니다. 작은 화면에는 전장 안에 미니맵이 표시됩니다.

실제 전장의 기본 네 기체는 대기·이동·공격에 같은 기본 이미지와 몸체 배율을 사용합니다. 전열기는 조준 자세의 5연사·반동(총 피해 2), 포격기는 수평 포신의 충전·빔·반동, 방패기는 부스터 돌진·밀치기, 기동기는 돌진·검 궤적으로 공격을 표현합니다. 공격 중 별도 자세 이미지로 교체하지 않으며, 도감도 같은 전투 연출을 사용합니다.

## 프로젝트 폴더 안내

기존 주소를 유지하기 위해 HTML은 프로젝트 최상위에 둡니다. 화면을 고친다면 해당 HTML의 `script`와 `link`에 연결된 파일부터 확인합니다.

| 작업 | 찾아갈 폴더 |
| --- | --- |
| 실제 전투 진입과 입력 | [src/game-screen.mjs](src/game-screen.mjs) → [src/app.mjs](src/app.mjs) |
| 판정·AI·저장 | [src/battle](src/battle/) |
| 맵 정의·편집 데이터 | [src/maps](src/maps/) |
| 시점·제스처·미니맵 | [src/camera](src/camera/) |
| 전장 표시·지형 조형 | [src/render](src/render/) · [src/terrain](src/terrain/) |
| 실전 기체와 연출 | [src/mechs](src/mechs/) · [src/effects](src/effects/) |
| 조작 메뉴·편집 화면·공용 스타일 | [src/ui](src/ui/) |
| 전투 기체 도감·전체 이미지 도감 | [src/gallery](src/gallery/) |
| 개별 기체 원화·도면·GLB·모션 | [mechs](mechs/README.md) |
| 제작실·비교 시안과 공용 3D 상세 화면 | [tools](tools/README.md) |
| 도감 목록·모델 내보내기·배포본 생성 | [scripts](scripts/) |
| 이전 시안·로컬 검사 결과·배포용 복사본 | [tmp](tmp/README.md) · `test-output` · `dist` |

실전과 시안이 같은 기능을 쓰면 구현은 `src`에 두고 시안에서 불러옵니다. 예를 들어 실전의 [기체 렌더러](src/mechs/mech-renderer.mjs)를 [도색 비교](tools/mechs/paint-views.mjs)에서도 사용합니다.

## 코드와 데이터

| 파일 | 역할 |
| --- | --- |
| [src/battle/data.mjs](src/battle/data.mjs) | 병종의 체력, 이동, 공격, 이름과 공통 전투 상수 |
| [src/maps/stages.mjs](src/maps/stages.mjs) | 맵 크기, 지형, 단차, 목표, 카메라 지원과 초기 편성 |
| [src/battle/rules.mjs](src/battle/rules.mjs), [src/battle/planning.mjs](src/battle/planning.mjs), [src/battle/ai.mjs](src/battle/ai.mjs) | 이동·피해·빔 판정, 행동 미리보기, 적 행동 |
| [src/app.mjs](src/app.mjs), [src/render/render.mjs](src/render/render.mjs) | 입력과 전투 진행 연결, 전장과 UI 표시 |
| [src/mechs/sprites.mjs](src/mechs/sprites.mjs), [src/effects/effects.mjs](src/effects/effects.mjs) | 기체 프레임과 공격·이동·피격 연출 |
| [src/battle/storage.mjs](src/battle/storage.mjs) | 전투 저장 유효성 검사와 이전 형식 변환 |

새 스테이지를 만들 때 [src/maps/stages.mjs](src/maps/stages.mjs)에 맵 정의와 초기 배치를 추가합니다. 초기 배치 함수는 고유 유닛 ID, 시작 좌표와 선택 기체를 정하고, 기본 체력과 방패 수치는 [src/battle/data.mjs](src/battle/data.mjs)의 병종 정의를 사용합니다. 메뉴에 공개할 때는 `index.html`과 `src/app.mjs`에서 전장 선택 및 재도전을 연결합니다.

전투는 `aegis-front:v1`에 저장되며 현재 형식은 **7**입니다. 이전 형식을 변환할 때는 원본을 버전별 키로 백업합니다. 광역 기동 시험장 플레이는 일반 전투 저장과 분리돼 있으며 새로고침하면 초기 배치로 돌아갑니다.

## 특수 기체 이미지 제작 스킬

Codex 채팅에서 `$aegis-mech-concepts`를 호출하면 기존 도트 스타일의 특수 기체 이미지를 생성합니다. **기본은 기체당 투명 배경 PNG 한 장을 대기·이동·공격에 공통 사용하는 게임용 모드**입니다. 사선 3/4 포즈·부유 자세·굵은 외곽선을 유지합니다. 남색 배경과 이름이 있는 콘셉트 보드는 ‘시안 모드’를 명시해서 요청합니다.

```text
$aegis-mech-concepts 12종 더 만들어줘
```

수량, 역할, 색상이나 기준 기체를 함께 지정할 수 있습니다.

```text
$aegis-mech-concepts 중장갑 적 에이스 4종, 청록색 계열로 만들어줘
$aegis-mech-concepts 15번 같은 날렵한 느낌으로 특수 기체 6종 만들어줘
```

- 시안 모드에서 수량을 생략하면 기본 12종을 생성합니다.
- 시안 모드 결과는 [assets/special-mechs/concepts](assets/special-mechs/concepts)에 기존 최대 번호 다음부터 `25-english-mech-name.png` 형식으로 저장합니다. 기존 파일을 덮어쓰지 않습니다.
- 외형 검토용 시안을 생성하며 게임에는 자동 적용하지 않습니다.
- 스킬 원본은 [skillsets/aegis-mech-concepts/SKILL.md](skillsets/aegis-mech-concepts/SKILL.md)입니다. 같은 폴더의 `assets`에 균형형·중장갑형·기동형 기준 이미지 3장을 보관합니다.
- 현재 PC에는 `C:/Users/itwha/.codex/skills/aegis-mech-concepts`에 등록되어 있습니다. 다른 PC에서는 `skillsets/aegis-mech-concepts` 폴더 전체를 사용자 스킬 경로인 `$CODEX_HOME/skills` 또는 기본 `~/.codex/skills`에 복사합니다. 목록에 나타나지 않으면 새 대화에서 확인합니다.
- 스타일을 영구 변경하려면 `SKILL.md`나 기준 이미지를 수정하고, 프로젝트 원본과 사용자 스킬 폴더의 설치본을 함께 갱신합니다.

### 게임용 제작 모드

선택한 기체를 **투명 배경 기본 PNG 한 장**으로 제작합니다. 비행 대기·이동·공격 내내 같은 이미지를 사용하고, 코드로 연사·반동·돌진·충돌을 표현합니다. 기본 수량은 기체 1종이며 부품 분리나 별도 공격 자세 생성은 하지 않습니다.

```text
$aegis-mech-concepts 게임용 모드로 01번 워든 아크의 사격 준비 기본 이미지 한 장 만들어줘
$aegis-mech-concepts 사격형과 방패형을 기본 이미지 한 장으로 공격 연출 시안 보여줘
```

- 기본 목표 규격은 1024×1024 투명 PNG, 골반 중심 `(512, 576)`, 몸체 높이 약 720px입니다. 기존 1254×1254 세트는 같은 규격을 유지할 수 있습니다. 사격형은 총을 겨누고, 빔형은 포신을 수평으로 둔 준비 자세를 만듭니다.
- 이미지에 글자·바닥 그림자·추진 불꽃·발사체·빔을 넣지 않습니다. 이러한 동적 효과는 게임에서 따로 표시합니다.
- 생성 후 실제 투명도·크기·기준점·전장 크기에서의 가독성을 확인합니다. 공격에는 같은 원본과 배율을 유지하며, 이미지를 늘이거나 찌그러뜨리지 않습니다.
- 저장 위치는 `assets/special-mechs/game-ready/<mech-id>/vNNN/`의 다음 빈 버전이며, `base.png`와 기준점·총구·접촉점 등을 기록한 `sprite.json`을 저장합니다. 기존 두 자세 이미지와 이전 버전은 보존합니다.
- 이미지 제작 모드이며 게임 연결이나 코드 변경은 자동 수행하지 않습니다. `sprite.json`도 현재 게임에서 자동으로 읽는 파일은 아닙니다.
- 상세 규칙은 [게임용 제작 규칙](skillsets/aegis-mech-concepts/references/game-ready.md)에 있습니다.
- [신규 25~36번 게임용 기본 이미지](assets/special-mechs/game-ready/batch-25-36.html)에서 12종의 투명 PNG와 전장 크기 비교를 볼 수 있습니다.
- [전체 기체 이미지 도감](mech-gallery.html)에 기존 자료도 함께 모았습니다. 현재 62개 항목, 원본 이미지 79장을 등록했습니다. 새로운 이미지를 추가한 뒤 `node scripts/build-mech-gallery.mjs`를 실행하면 폴더에 있는 시안과 게임용 버전을 다시 수집합니다. 같은 기체의 이전 자세는 상세 보기에서 확인하며 게임에 자동 적용하지 않습니다.
- [단일 이미지 공격 연출 시안](single-sprite-preview.html)에서 오로라의 5연사와 바스티온의 방패 밀치기를 각각 또는 동시에 재생할 수 있습니다. 확대/전장 크기, 반복 재생, 모션 줄이기를 비교합니다. 전장 작전 메뉴의 ‘훈련 및 개발 시안’에서도 열 수 있습니다.

- 3D 상세 화면이 있는 기체는 도감에서 바로 해당 화면으로 연결됩니다. 그 외 기체를 선택하면 부스터 이동과 무장별 공격을 재생합니다. 같은 기본 PNG 한 장을 고정하고 코드 이동·반동·추진 불꽃·잔상·PixelFX로 표현합니다. 등록된 `sprite.json`의 발사점·추진 위치를 읽으며, 정보가 없는 기체는 추정값을 쓰고 ‘무기 발사점 조정’으로 화면에서 수정할 수 있습니다(현재 페이지에서만 유지). 디자인 시안은 배경·문구를 보존하며 부대 모음 2장은 개별 동작 대상에서 제외합니다. 닫기·탭 숨김에서 연출을 정리하고 모션 줄이기와 정지를 제공합니다.

- [국가별 병사 4세트](assets/special-mechs/game-ready/soldier-sets.html): 청백 정규군·적흑 중장군·사막 연합군·북방 기동군의 전열형·방패형·기동형·포격형 총 16종입니다. 국가는 디자인 검토용 가칭이며 설정 확정이 아닙니다. 기동형은 중형 쌍검을 사용합니다. 각 기체의 `v001/base.png`, `sprite.json`, 원본 생성 프롬프트 `generation.json`, 알파·원본 해시 검사 `checks.json`을 보관합니다. 디자인 구성은 `soldier-sets.json`에서 관리하고 `node scripts/finalize-soldier-assets.mjs`와 `node scripts/build-soldier-sheet.mjs`로 메타데이터·비교 페이지를 갱신합니다.

## 기획과 협업

- [스토리 기획](STORY_DESIGN.md)과 [인물 후보](CHARACTER_CANDIDATES.md)에 검토 중인 설정을 보관합니다.
- [AGENTS.md](AGENTS.md)는 협업 규칙, [LESSONS.md](LESSONS.md)는 작업에서 확인한 교훈입니다.
- [UX 검토](UX_REVIEW.md)와 [타격감 검토](HIT_FEEL_REVIEW.md)에서 관련 설계 배경을 확인할 수 있습니다.
