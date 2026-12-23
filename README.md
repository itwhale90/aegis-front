# AEGIS FRONT

브라우저에서 플레이하는 턴제 메카 SRPG 전투 프로토타입입니다. 위치, 고저차, 빔 차단과 병종 간 협력을 시험할 수 있습니다.

## 실행과 검증

Node.js 20 이상에서 프로젝트 폴더를 열고 `npm start`를 실행합니다. 기본 주소는 [로컬 전투](http://127.0.0.1:4179/)입니다. 빌드나 외부 패키지 설치 없이 실행됩니다.

- `npm test` — 전투 규칙, 저장 복원, 카메라 계산 등 `tests/*.test.mjs` 실행
- `node tests/browser-check.mjs` — 기본 브라우저 회귀 검사. 로컬 서버를 실행하고 `PLAYWRIGHT_PATH`에 설치된 Playwright의 `index.mjs` 경로를 지정합니다.
- `node tests/benchmark.mjs` — 전투 계산 성능 측정
- 추가 검증과 과거 결과는 [VALIDATION.md](VALIDATION.md)에 기록합니다.

## 전장과 도감

| 메뉴 | 내용 |
| --- | --- |
| 고가 중계소 | 새 게임의 기본 전장. 8×6칸에서 계단, 도약, 단차와 빔 차단을 시험합니다. |
| 광역 중계 기지 | 20×15칸 전투입니다. |
| 광역 기동 시험장 | 22×16칸에 16기가 배치됩니다. 사선 보기에서 먼 기체와 가까운 기체의 크기를 조절할 수 있습니다. |
| 기체 도감 | 워든·아이기스·스트라이더·랜서의 대기, 공격, 피격을 확인합니다. 공격과 피격은 실전 연출을 사용합니다. |
| 훈련 및 개발 시안 | 돌파 훈련, 시점 비교, 타격 연출, 조명·부품 시안을 엽니다. |

휠로 커서 기준 확대·축소, 빈 공간 드래그나 WASD로 화면 이동을 할 수 있습니다. 회전 가능한 사선 전장은 우클릭 좌우 드래그 또는 Q/E로 돌립니다. 상하 기울기는 작전 메뉴에서 켤 수 있으며 기본은 꺼져 있습니다. 작은 화면에는 전장 안에 미니맵이 표시됩니다.

## 코드와 데이터

| 파일 | 역할 |
| --- | --- |
| [src/data.mjs](src/data.mjs) | 병종의 체력, 이동, 공격, 이름과 공통 전투 상수 |
| [src/stages.mjs](src/stages.mjs) | 맵 크기, 지형, 단차, 목표, 카메라 지원과 초기 편성 |
| [src/rules.mjs](src/rules.mjs), [src/planning.mjs](src/planning.mjs), [src/ai.mjs](src/ai.mjs) | 이동·피해·빔 판정, 행동 미리보기, 적 행동 |
| [src/app.mjs](src/app.mjs), [src/render.mjs](src/render.mjs) | 입력과 전투 진행 연결, 전장과 UI 표시 |
| [src/sprites.mjs](src/sprites.mjs), [src/effects.mjs](src/effects.mjs) | 기체 프레임과 공격·이동·피격 연출 |
| [src/storage.mjs](src/storage.mjs) | 전투 저장 유효성 검사와 이전 형식 변환 |

새 스테이지를 만들 때 [src/stages.mjs](src/stages.mjs)에 맵 정의와 초기 배치를 추가합니다. 초기 배치 함수는 고유 유닛 ID, 시작 좌표와 선택 기체를 정하고, 기본 체력과 방패 수치는 [src/data.mjs](src/data.mjs)의 병종 정의를 사용합니다. 메뉴에 공개할 때는 `index.html`과 `src/app.mjs`에서 전장 선택 및 재도전을 연결합니다.

전투는 `aegis-front:v1`에 저장되며 현재 형식은 **7**입니다. 이전 형식을 변환할 때는 원본을 버전별 키로 백업합니다. 광역 기동 시험장 플레이는 일반 전투 저장과 분리돼 있으며 새로고침하면 초기 배치로 돌아갑니다.

## 기획과 협업

- [스토리 기획](STORY_DESIGN.md)과 [인물 후보](CHARACTER_CANDIDATES.md)에 검토 중인 설정을 보관합니다.
- [AGENTS.md](AGENTS.md)는 협업 규칙, [LESSONS.md](LESSONS.md)는 작업에서 확인한 교훈입니다.
- [UX 검토](UX_REVIEW.md)와 [타격감 검토](HIT_FEEL_REVIEW.md)에서 관련 설계 배경을 확인할 수 있습니다.
