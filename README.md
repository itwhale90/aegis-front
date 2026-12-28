# AEGIS FRONT

[웹 전장](https://aegis-front-orcin.vercel.app/) · [Studio 공개 테스트](https://aegis-front-orcin.vercel.app/studio/)

테스트 기간에는 하나의 Vercel 프로젝트에서 게임과 Studio를 함께 제공합니다. 작전 메뉴에서도 Studio를 열 수 있습니다. 로그인 없이 기획과 스토리 자료를 열람할 수 있으며 작업 상태는 기기 간에 동기화되지 않습니다. 새 기획서나 스토리 원고는 [공개 문서 목록](scripts/build/studio-docs.json)에 추가해야 배포됩니다.

통합 배포는 `npm run build:studio` 후 `npm run test:hosted`로 검사합니다. 게임만 배포할 때는 `vercel.json`의 빌드 명령을 `npm run build:web`으로 바꾸고 `npm run test:public`으로 확인합니다. 두 빌드 모두 `dist/`를 새로 만듭니다.

턴제 메카 SRPG입니다. Windows에서는 저장소 루트에서 원하는 실행기를 선택합니다.

| 실행기 | 용도 |
| --- | --- |
| [Run-Game.cmd](Run-Game.cmd) | 개발 중인 Godot Alpha를 PC에서 실행합니다. 기존 [Run-Alpha.cmd](godot/alpha/Run-Alpha.cmd)와 같은 게임과 저장을 사용합니다. |
| [Run-Alpha2.cmd](Run-Alpha2.cmd) | [Godot Alpha 2](godot/alpha2/README.md)에서 프롤로그부터 리베르의 첫 출격과 결과까지 플레이합니다. 기존 Alpha와 저장을 구분합니다. |
| [Run-Studio.cmd](Run-Studio.cmd) | [AEGIS FRONT STUDIO V4](http://127.0.0.1:4179/studio/)에서 제작 도구, 전장, 검수실, 세계관과 문서를 엽니다. |

[자료 대조](http://127.0.0.1:4179/studio/#review)에서 원화와 기체, 인물, 대본과 장면을 확인합니다. 로컬 PC에서는 [원본 편집](http://127.0.0.1:4179/studio/#editor)으로 Alpha 2 데이터를 저장·복원하고 [빌드 · 검증](http://127.0.0.1:4179/studio/#ops)에서 검사와 인계 자료 생성을 실행합니다. [지원 범위와 검증 기록](<docs/검증/Studio V4.md>)을 확인하세요.

Studio는 기존 웹 전장과 같은 4179 포트를 사용합니다. [Alpha 웹 빌드](godot/alpha/README.md)가 있으면 4390 포트에서 함께 실행합니다. 로컬 웹 빌드가 없으면 알파 버튼에 배포본임을 표시합니다. PC 버전은 별도 실행기로 시작합니다. 처음 실행할 때 필요한 도구를 설치하려면 인터넷 연결이 필요할 수 있습니다.

| 하려는 일 | 바로 가기 | 기준 파일 |
| --- | --- | --- |
| 프롤로그와 자유 작전 | [Alpha 실행 방법](godot/alpha/README.md) | [게임](godot/alpha/game/) · [공용 전투 연출](godot/shared/combat/) |
| 인물·국가·연표·프롤로그 | [세계관 기록실](http://127.0.0.1:4179/story/atlas/index.html) | [제작진용 설정](story/README.md) · [게임 대사](godot/alpha/game/story/dialogue.ko.json) |
| 전투와 맵 편집 | [웹 본편](http://127.0.0.1:4179/) · [맵 에디터](http://127.0.0.1:4179/map-editor.html) | [전투 규칙](core/battle/) · [맵 데이터](core/maps/) |
| 체형·부품·도색 조립 | [SD-02 제작실](http://127.0.0.1:4179/tools/foundry/index.html) · [비교 시안 목록](tools/README.md) | [제작 기준](<기획문서/02_메카/16_무장과 독립된 공용 프레임 3종과 검수 기준.md>) |
| 원화·모델·동작 확인 | [기체 도감](http://127.0.0.1:4179/mech-gallery.html) · [벨카 4종](http://127.0.0.1:4179/mech-lineup.html?unit=velka) | [정식 기체](mechs/README.md) · [시안 보관함](tmp/README.md) |
| Godot 전투 검수 | [Alpha 실행](godot/alpha/README.md) · [버전별 실행기](godot/README.md) | [기체 등록](godot/alpha/MECH_GUIDE.md) |
| 기획과 작업 이력 확인 | [기획문서 목차](기획문서/README.md) · [제작 기록](LESSONS.md) | [역할별 가이드](<에이전트/00_개발 총괄.md>) |

## 전투 시작

[폐쇄된 군수 산업단지](http://127.0.0.1:4179/)에서 새 전투를 시작하면 레귤루스가 먼저 선택됩니다. 인접한 적 기동기를 한 번 누르면 예상 피해가 표시되고, 같은 대상을 다시 누르면 창을 찌릅니다. 이동이나 도약 뒤에는 돌진 공격이 나갑니다. 두 동작 모두 기동기의 근접 판정을 사용합니다. 무장 옆 기체 이미지를 누르면 전신 일러스트와 도감 링크가 열립니다.

[Godot Alpha 플레이](https://aegis-front-alpha.vercel.app/) · [실행 가이드](godot/alpha/README.md)

저장소의 Godot Alpha에는 벨카 연방의 적색 중대를 포함한 5개 전장이 있습니다. 기본 6종과 패키지 기체 8종을 편성할 수 있습니다. Alpha 웹 배포는 본편과 별도로 진행합니다.

### 산업단지 조작

- 같은 편을 통과해 빈 칸으로 이동합니다. 파란 점선은 일반 이동, 금색 곡선은 도약입니다. 화염 피해는 행동 확정 시 반영됩니다.
- 이동을 마친 칸을 다시 누르면 대기합니다. 확정 전에는 다른 목적지를 고르거나 이동을 취소할 수 있습니다. 아이기스와 램파트의 방어는 이동 전후 모두 사용할 수 있습니다.
- 관통 빔과 미사일은 무장을 한 번 누른 뒤 지면을 조준합니다. 같은 칸을 다시 누르면 공격합니다. 실제 사선이나 폭발 범위에 적 또는 건물이 있어야 하고 아군이 맞으면 추가로 확인합니다. 건물은 바닥 칸을 누르세요.
- 행동이 끝나면 다음 기체를 자동 선택합니다. 마지막 행동 후에는 **전장 확인**으로 머무르거나 **턴 종료**로 적 턴을 시작합니다.

기존 산업단지 전투는 최초 합류 시 `aegis-front:backup:factory-before-regulus:v1`에 원본을 보관합니다. 진행 중인 전투에서는 기존 기체와 임시 이동 경로를 피해서 합류합니다. 종료된 전투는 새 전투를 시작할 때부터 적용됩니다. 에디터 기본 편성과 다른 작전은 그대로 유지합니다.

## 실행과 검증

Node.js 22.13 이상에서 프로젝트 폴더를 열고 `npm start`를 실행합니다. 기본 주소는 [로컬 전투](http://127.0.0.1:4179/)입니다. 빌드나 외부 패키지 설치 없이 실행됩니다.

- `npm test` — 전투 규칙, 저장 복원, 카메라 계산 등 `tests/*/*.test.mjs` 실행
- `Run-Studio.cmd --check`로 브라우저를 띄우지 않고 서버를 준비한 뒤 `npm run test:studio`로 홈 화면, 제작 도구, 문서와 이전 시안 링크를 검사합니다.
- `npm run test:studio:v4`로 자료 대조, 편집과 복원, Git 조회와 좁은 화면을 검사합니다. 저장·복원은 격리된 복사본에서 실행합니다.
- `node tests/browser/browser-check.mjs` — 로컬 서버를 켠 뒤 산업단지, 이전 저장, 제작실, 기록실, 도감, 에디터와 전투 조작을 검사합니다. 설치된 Playwright 모듈 또는 `PLAYWRIGHT_PATH`에 지정한 `index.mjs`와 전용 Chromium을 사용합니다. 전용 브라우저 캐시는 `PLAYWRIGHT_BROWSERS_PATH`, `.local/pw`, 이전 설치 경로, Playwright 기본값 순으로 찾습니다.
- `godot\alpha\Run-Alpha.cmd --check` — Alpha 첫 실행, 전투 판정과 프롤로그를 검증합니다. `--review-story`는 그래픽 창에서 실행하고 검수 화면을 저장합니다.
- `node scripts/build/build-vercel.mjs` — 웹 본편의 공개 목록으로 `dist/`를 다시 만듭니다. 이 폴더에는 원본이나 배포 연결 정보를 보관하지 마세요. `npm run test:public`으로 공개본을 검증합니다. Alpha 웹 빌드는 [별도 절차](godot/alpha/README.md)를 따릅니다.
- `node tests/performance/benchmark.mjs` — 전투 계산 성능 측정
- 추가 검증과 과거 결과는 [VALIDATION.md](docs/검증/VALIDATION.md)에 기록합니다.

### 로컬 검수 결과 정리

검수와 빌드가 끝난 뒤 PowerShell에서 `./scripts/maintenance/clean-reviews.ps1`로 정리할 목록과 용량을 확인합니다. `./scripts/maintenance/clean-reviews.ps1 -Apply`를 실행하면 이전에 완료된 검수용 복사본과 웹 빌드를 삭제합니다. 최신 성공본은 검사 종류와 체형·무장 조합별로 유지합니다. Alpha의 `latest.txt`가 가리키는 빌드와 Vercel에 연결된 빌드도 보존합니다.

제작실과 공용 모션 검증 스크립트는 성공한 실행에서 만든 임시 게임 복사본만 자동 정리합니다. 화면, 로그, 요약과 실패한 실행은 보존합니다. 프로젝트를 재현하려면 실행 전에 `AEGIS_KEEP_REVIEW_PROJECT=1`을 지정합니다.

로컬 도구는 `.local/`에 둡니다. 기존 설치는 [정리 및 검증 기준](scripts/README.md)을 참고하세요. `test-output/`에는 배포 연결 폴더, 품질 비교 기준과 검수용 사용자 데이터가 있으므로 통째로 삭제하지 않습니다. [작업 중인 시안](tmp/README.md)은 계속 Git으로 관리합니다.

## 전장과 도감

| 메뉴 | 내용 |
| --- | --- |
| 폐쇄된 군수 산업단지 | 새 게임의 기본 전장. 16×12칸에서 레귤루스, 램파트와 팔라딘을 포함한 아군 7기로 적 8기를 상대합니다. [전장 지형 기획](기획문서/03_전장/01_전장%20지형과%20폐쇄된%20군수%20산업단지.md) |
| [맵 에디터](http://127.0.0.1:4179/map-editor.html) | 산업단지 지형과 높이, 아군·적군 및 중계기 위치를 편집하고 테스트합니다. [사용법](기획문서/05_UI/02_인게임%20맵%20에디터.md) |
| 고가 중계소 | 8×6칸에서 계단, 도약, 단차와 빔 차단을 시험합니다. |
| 광역 중계 기지 | 20×15칸 전투입니다. |
| 광역 기동 시험장 | 22×16칸에 16기가 배치됩니다. 사선 보기에서 먼 기체와 가까운 기체의 크기를 조절할 수 있습니다. |
| 기체 도감 | 기본 기체의 전투 연출과 특수 기체의 원화·3D 동작을 확인합니다. [램파트 쌍방패 보기](http://127.0.0.1:4179/mech-viewer.html?id=18-rampart) |
| 전체 기체 이미지 도감 | 기존 디자인 시안·투명 기본 이미지·이전 자세·부대 모음을 검색하고, 같은 기체의 이미지를 전환하거나 원본 PNG를 저장합니다. |
| [전장 그래픽 비교](http://127.0.0.1:4179/terrain-lab.html) | [산업단지 그래픽 기획](기획문서/03_전장/03_산업단지%20타일과%20건물%20그래픽%20개선.md)의 A/B/C 시점을 함께 조절합니다. |
| [타격 연출 비교 · 설정](http://127.0.0.1:4179/impact-lab.html) | 레귤루스의 창 찌르기·돌진·격파를 동시에 비교하고 확대와 진동, 충격파, 타격 정지, 반동, 이펙트 크기와 컷인을 조절합니다. 설정은 전투 진행과 별개로 저장됩니다. |
| 훈련 및 개발 시안 | 돌파 훈련, 시점 비교, 타격 연출, 조명·부품 시안을 엽니다. |

휠로 커서 기준 확대·축소, 빈 공간 드래그나 WASD로 화면 이동을 할 수 있습니다. 회전 가능한 사선 전장은 우클릭 좌우 드래그 또는 Q/E로 돌립니다. 상하 기울기는 작전 메뉴에서 켤 수 있으며 기본은 꺼져 있습니다. 새 전투는 전체 보기로 시작합니다. **기체 확대**로 선택한 기체에 접근하고, **전체 보기 → 확대 복귀**로 이전 배율과 위치를 다시 불러옵니다. 전체 보기에서 각도를 바꿨다면 선택한 기체를 중심으로 확대합니다. 전장이 화면을 벗어나면 오른쪽 위에 미니맵이 나타납니다.

**적 범위**는 모든 적의 공격권을 합친 빨간 외곽선을 표시합니다. 이동 후보를 가리키거나 임시 이동한 뒤에는 해당 칸에 접근해 공격할 수 있는 적과 고정 빔을 따로 집계합니다.

왼쪽 위 **시점**에서 평면·사선, 회전과 확대·축소를 조절합니다. **작전 목표**를 누르면 스테이지 이름과 승패 조건, 제한 턴을 확인할 수 있습니다. 하단 카드를 누르면 기체를 선택하고, 선택된 카드를 다시 누르면 상세 정보를 엽니다. 산업단지 외곽의 공장과 끊어진 고가도로는 배경이며 전투 판정에 포함되지 않습니다.

실제 전장의 기본 네 기체는 대기·이동·공격에 같은 기본 이미지와 몸체 배율을 사용합니다. 전열기는 조준 자세의 5연사·반동(총 피해 2), 포격기는 수평 포신의 충전·빔·반동, 방패기는 부스터 돌진·밀치기, 기동기는 돌진·검 궤적으로 공격을 표현합니다. 공격 중 별도 자세 이미지로 교체하지 않으며, 도감도 같은 전투 연출을 사용합니다.

## 프로젝트 폴더 안내

[Studio](studio/)는 개발용 시작 화면입니다. [웹 진입 화면](web/pages/)은 로컬 서버와 [공개 빌드](scripts/build/build-vercel.mjs)가 기존 루트 주소로 제공합니다. [기획](기획문서/README.md)과 [개발·검증 기록](docs/README.md)을 구분합니다.

| 작업 | 찾아갈 폴더 |
| --- | --- |
| 실제 전투 진입과 입력 | [web/src/game-screen.mjs](web/src/game-screen.mjs) → [web/src/app.mjs](web/src/app.mjs) |
| 판정·AI·저장 | [core/battle](core/battle/) |
| 맵 정의·편집 데이터 | [core/maps](core/maps/) |
| 시점·제스처·미니맵 | [web/src/camera](web/src/camera/) |
| 전장 표시·지형 조형 | [web/src/render](web/src/render/) · [web/src/terrain](web/src/terrain/) |
| 실전 기체와 연출 | [web/src/mechs](web/src/mechs/) · [web/src/effects](web/src/effects/) |
| 조작 메뉴·편집 화면·공용 스타일 | [web/src/ui](web/src/ui/) |
| 전투 기체 도감·전체 이미지 도감 | [web/src/gallery](web/src/gallery/) |
| 개별 기체 원화·도면·GLB·모션 | [mechs](mechs/README.md) |
| 제작실·비교 시안과 공용 3D 상세 화면 | [tools](tools/README.md) |
| 도감 목록·모델 내보내기·배포본 생성 | [scripts](scripts/) |
| 제작용 원본과 신규 시안 | [부품과 체형](production/README.md) · [신규 초안](production/drafts/README.md) |
| 이전 기체 시안·디자인 후보 | [작업 및 비교본](tmp/README.md) · [원화 후보](art/concepts/README.md) |
| 과거 실험 | [웹 시안](archive/web-prototypes/README.md) · [기체 연구](archive/mech-studies/README.md) · [Godot 이전 버전](godot/README.md) |
| 로컬 도구·검수 결과·웹 공개본 | `.local/` · `test-output/` · `dist/` |

공용 판정과 맵은 `core/`에, 브라우저 표시·입력은 `web/src/`에 둡니다. 제작 도구에서 필요한 구현을 불러옵니다. 예를 들어 실전의 [기체 렌더러](web/src/mechs/mech-renderer.mjs)를 [도색 비교](tools/mechs/paint-views.mjs)에서도 사용합니다.

## 코드와 데이터

| 파일 | 역할 |
| --- | --- |
| [core/battle/data.mjs](core/battle/data.mjs) | 병종의 체력, 이동, 공격, 이름과 공통 전투 상수 |
| [core/maps/stages.mjs](core/maps/stages.mjs) | 맵 크기, 지형, 단차, 목표, 카메라 지원과 초기 편성 |
| [core/battle/rules.mjs](core/battle/rules.mjs), [core/battle/planning.mjs](core/battle/planning.mjs), [core/battle/ai.mjs](core/battle/ai.mjs) | 이동·피해·빔 판정, 행동 미리보기, 적 행동 |
| [web/src/app.mjs](web/src/app.mjs), [web/src/render/render.mjs](web/src/render/render.mjs) | 입력과 전투 진행 연결, 전장과 UI 표시 |
| [web/src/mechs/sprites.mjs](web/src/mechs/sprites.mjs), [web/src/effects/effects.mjs](web/src/effects/effects.mjs) | 기체 프레임과 공격·이동·피격 연출 |
| [core/battle/storage.mjs](core/battle/storage.mjs) | 전투 저장 유효성 검사와 이전 형식 변환 |

새 스테이지를 만들 때 [core/maps/stages.mjs](core/maps/stages.mjs)에 맵 정의와 초기 배치를 추가합니다. 초기 배치 함수는 고유 유닛 ID, 시작 좌표와 선택 기체를 정하고, 기본 체력과 방패 수치는 [core/battle/data.mjs](core/battle/data.mjs)의 병종 정의를 사용합니다. 메뉴에 공개할 때는 `web/pages/index.html`과 `web/src/app.mjs`에서 전장 선택 및 재도전을 연결합니다.

전투는 `aegis-front:v1`에 저장되며 현재 형식은 **7**입니다. 이전 형식을 변환할 때는 원본을 버전별 키로 백업합니다. 광역 기동 시험장 플레이는 일반 전투 저장과 분리돼 있으며 새로고침하면 초기 배치로 돌아갑니다.

## 세계관과 시나리오 제작 스킬

새 AI는 [시작 문서](story/README.md) → [핵심 설정](story/00_핵심설정.md) → [인물 색인](story/characters/README.md) 순으로 읽습니다. [공개표](story/secrets/정보공개시점.md)는 제작진용입니다.

Codex에서 저장소를 열고 `$aegis-story` 뒤에 원하는 작업을 적습니다.

```text
$aegis-story 공국의 이름 후보를 다섯 개 제안해줘. 아직 확정하지 마.
$aegis-story 리베르의 첫 출격을 리아의 시점으로 작성해줘.
$aegis-story 프롤로그에서 인물들이 아직 모르는 사실을 말하는지 검토해줘.
$aegis-story 방금 선택한 공국 이름을 확정하고 관련 문서와 변경 기록에 반영해줘.
```

새 PC에서는 저장소 루트에서 PowerShell로 [스킬 원본](skillsets/aegis-story/SKILL.md)을 설치한 후 새 대화를 엽니다. 아래 명령은 기존 설치본을 덮어쓰지 않습니다.

```powershell
$homeDir = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
$target = Join-Path $homeDir 'skills/aegis-story'
if (!(Test-Path $target)) {
    New-Item -ItemType Directory -Path $target -Force | Out-Null
    Copy-Item -LiteralPath './skillsets/aegis-story/SKILL.md' -Destination $target
}
```

스킬이 없는 AI에는 “story/README.md와 skillsets/aegis-story/SKILL.md를 읽고 작업해줘”라고 요청하세요. 설정 변경만으로 게임 데이터는 바뀌지 않습니다.

## 캐릭터 일러스트 제작 스킬

Codex에서 `$aegis-character-art`를 입력하고 인물과 원하는 작업을 적습니다. [스킬 원본](skillsets/aegis-character-art/SKILL.md)에 [4번 화풍](art/characters/style-study/4.png)과 [8인 초상화](art/characters/portraits/index.html)가 포함되어 있습니다. 리베르는 [도감 비교판 A안](art/characters/drafts/01-hero/cast-fit/A.png), 여성 파일럿과 아버지는 원안 기준입니다.

```text
$aegis-character-art 제국 소속 25세 여성 저격수 에이스를 그려줘.
$aegis-character-art 주인공의 원래 얼굴과 정비복을 유지하고 미소, 분노, 놀람을 각각 투명 PNG로 만들어줘.
$aegis-character-art 레지스탕스 여성 파일럿의 얼굴과 머리핀을 유지하고 겨울 야전복으로 바꿔줘.
```

기본 출력은 인물별 투명 PNG 흉상(목표 1024×1536)입니다. 시안은 `art/characters/drafts/<인물ID>/`에 버전별로 저장합니다. 전신·컷인·표정 세트가 필요하면 요청에 적습니다. 기존 인물의 얼굴을 지키려면 인물명과 바꿀 부분을 함께 지정하세요. [캐릭터 아트 가이드](story/guidelines/캐릭터아트가이드.md)에서 복식과 검수 기준을 확인할 수 있습니다.

다른 PC에서 처음 설치할 때는 저장소 루트에서 아래 PowerShell 명령을 실행합니다. 기존 설치본이 있으면 변경 사항을 먼저 비교하세요.

```powershell
$homeDir = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
$target = Join-Path $homeDir 'skills/aegis-character-art'
if (Test-Path -LiteralPath $target) { throw '이미 설치된 스킬입니다.' }
New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
Copy-Item -LiteralPath './skillsets/aegis-character-art' -Destination $target -Recurse
```

설치 후 새 대화에서 호출합니다. 목록에 나타나지 않으면 Codex를 재시작하세요. 기준 이미지는 설치 시 복사되므로 승인본을 바꾸면 프로젝트 스킬의 `assets/`와 설치본을 함께 갱신합니다.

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
- 설치할 때는 `skillsets/aegis-mech-concepts` 폴더 전체를 사용자 스킬 경로인 `$CODEX_HOME/skills` 또는 기본 `~/.codex/skills`에 복사합니다. 목록에 나타나지 않으면 새 대화에서 확인합니다.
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
- [전체 기체 이미지 도감](http://127.0.0.1:4179/mech-gallery.html)에 기존 자료도 함께 모았습니다. 현재 67개 항목, 원본 이미지 85장을 등록했습니다. 새로운 이미지를 추가한 뒤 `node scripts/build/build-mech-gallery.mjs`를 실행하면 폴더에 있는 시안과 게임용 버전을 다시 수집합니다. 같은 기체의 이전 자세는 상세 보기에서 확인하며 게임에 자동 적용하지 않습니다.
- [단일 이미지 공격 연출 시안](http://127.0.0.1:4179/single-sprite-preview.html)에서 오로라의 5연사와 바스티온의 방패 밀치기를 각각 또는 동시에 재생할 수 있습니다. 확대/전장 크기, 반복 재생, 모션 줄이기를 비교합니다. 전장 작전 메뉴의 ‘훈련 및 개발 시안’에서도 열 수 있습니다.

- 3D 상세 화면이 있는 기체는 도감에서 바로 해당 화면으로 연결됩니다. 그 외 기체를 선택하면 부스터 이동과 무장별 공격을 재생합니다. 같은 기본 PNG 한 장을 고정하고 코드 이동·반동·추진 불꽃·잔상·PixelFX로 표현합니다. 등록된 `sprite.json`의 발사점·추진 위치를 읽으며, 정보가 없는 기체는 추정값을 쓰고 ‘무기 발사점 조정’으로 화면에서 수정할 수 있습니다(현재 페이지에서만 유지). 디자인 시안은 배경·문구를 보존하며 부대 모음 2장은 개별 동작 대상에서 제외합니다. 닫기·탭 숨김에서 연출을 정리하고 모션 줄이기와 정지를 제공합니다.

- [국가별 병사 4세트](assets/special-mechs/game-ready/soldier-sets.html): 청백 정규군·적흑 중장군·사막 연합군·북방 기동군의 전열형·방패형·기동형·포격형 총 16종입니다. 국가는 디자인 검토용 가칭이며 설정 확정이 아닙니다. 기동형은 중형 쌍검을 사용합니다. 각 기체의 `v001/base.png`, `sprite.json`, 원본 생성 프롬프트 `generation.json`, 알파·원본 해시 검사 `checks.json`을 보관합니다. 디자인 구성은 `soldier-sets.json`에서 관리하고 `node scripts/export/finalize-soldier-assets.mjs`와 `node scripts/export/build-soldier-sheet.mjs`로 메타데이터·비교 페이지를 갱신합니다.

## 기획과 협업

- [에이전트 협업 가이드](<에이전트/00_개발 총괄.md>)에서 역할별 담당 범위, 작업 인계 예시와 최종 검수 절차를 확인할 수 있습니다.
- [세계관 바이블](story/README.md)에서 현행 설정과 [과거 자료](story/archive/README.md)를 구분합니다.
- [AGENTS.md](AGENTS.md)는 협업 규칙, [LESSONS.md](LESSONS.md)는 작업에서 확인한 교훈입니다.
- [UX 검토](docs/검증/UX_REVIEW.md)와 [타격감 검토](docs/검증/HIT_FEEL_REVIEW.md)에서 관련 설계 배경을 확인할 수 있습니다.
