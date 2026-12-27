# AEGIS FRONT · Godot Alpha 2

[PC 실행](../../Run-Alpha2.cmd) · [로컬 웹](http://127.0.0.1:4392/) · [기존 Alpha](../alpha/README.md) · [공용 전투 자료](../shared/)

저장소 전체가 있는 Windows x64 PC에서 루트의 **Run-Alpha2.cmd**를 실행한다. 필요한 도구와 공용 리소스는 첫 실행에서 준비한다. 기존 Run-Game.cmd와 Studio의 기본 Alpha 링크는 계속 기존 버전을 연다.

- **프롤로그 · 공국의 마지막 날**에서 시작하면 남문 수비대, 수도 방어, 마지막 피난로를 거쳐 10년 뒤 정비소로 이어진다. 첫 출격 후 회수 대화와 전투 결과가 이번 시연의 끝이다.
- **첫 출격 연습**은 정비소부터 시작한다. 진행 기록을 바꾸지 않고 타이틀로 돌아올 수 있다. 연습 도중 앱을 닫으면 연습 상태는 남지 않는다.
- **이어하기**는 마지막 대사나 확정한 전투 명령에서 재개한다. 완료 후에는 결과 화면을 다시 볼 수 있다. 처음부터 시작하면 확인을 거쳐 Alpha 2의 이야기 기록만 교체한다.
- **자유 작전 선택**에서는 기존 전장과 편성 기능을 사용한다.

## 첫 출격 · 오늘 저녁은 내가 함

D5로 두 걸음 물러나 들것이 나갈 길을 열고 G4에서 사선을 막는다. 지도 위 표시된 칸, 화면 오른쪽 아래의 이동·엄호 버튼, Enter 키 중 하나를 사용한다. 두 상황은 입력을 기다리며 턴을 소모하지 않는다.

이후 6턴 안에 세 기 모두 집결선에 진입하거나 적을 모두 격파하면 승리한다. 서쪽과 남쪽 집결선은 함께 써도 된다. 먼저 도착한 기체는 계속 행동할 수 있다. 이동 후 같은 칸을 누르거나 대기·방어·공격으로 행동을 마친다. 적을 한 번 누르면 공격 결과가 보이고 한 번 더 누르면 확정한다. 전투 불능 기체가 나오거나 기한을 넘기면 전투를 재시도할 수 있다.

| 인물 | 기체 | 첫 출격에서 확인할 점 |
|---|---|---|
| 리베르 | 01 구형 유인기 | 이동 2칸. 강제 제동 이후 무장이 잠긴다. 방어하면 사격 피해가 1 줄어든다. |
| 리아 | 05 경량 순찰기 | 이동 5칸. 출발점에서 두 칸 이상 떨어진 곳에서 베기 피해가 2에서 3으로 오른다. |
| 브루노 | 03 중장갑기 | 이동 3칸. 방패를 전개하면 지도의 동서로 한 칸 떨어진 아군 대신 사격을 맞고 피해를 2 줄인다. |

첫 기동 때 옆 장갑을 스치는 탄은 전투 피해에 포함하지 않는다. 이후 01이 입은 실제 피해로 외장 정비 단축 여부를 기록한다. 04 회수 작업 참관은 후속 장면용 조건으로만 남는다. 제동 기록의 수치와 원인은 공개하지 않는다. 전투 밸런스와 특성명은 이번 알파의 시험값이고, [스토리 초안](../../story/drafts/프롤로그와1부_돌아올자리.md)의 확정 상태를 바꾸지 않는다.

## 다음 작전 제작

| 수정할 내용 | 위치 |
|---|---|
| 장면과 작전의 연결, 초기 카메라 거리, 아군 좌석과 무전 조건 | [campaign.json](game/story/campaign.json) |
| 인물의 초상화와 특성 설명 | [pilots.json](game/story/pilots.json) |
| 한국어 대사와 장면 순서·무전 묶음 | [dialogue.ko.json](game/story/dialogue.ko.json) · [sequence.json](game/story/sequence.json) |
| 지형, 출격 좌표, 집결선, 사거리와 기한 | [first-sortie.json](campaign/first-sortie.json) |
| 이동, 엄호, 예상 피해와 턴 판정 | [first-sortie.mjs](campaign/first-sortie.mjs) · [engine.mjs](engine.mjs) |
| 진행 기록과 연출 | [story_director.gd](game/story/story_director.gd) · [charge.gd](game/story/charge.gd) · [dialogue.gd](game/story/dialogue.gd) |
| 전장 화면과 결과 | [sortie_hud.gd](game/story/sortie_hud.gd) · [report.gd](game/story/report.gd) |

대사 ID를 유지하면 대사를 고쳐도 그 위치에서 이어진다. 좌석 ID는 작전마다 재사용한다. 수도에서 L은 루카스이고 첫 출격에서 L은 리아다. 작전별로 조종사와 기체를 연결하고, 조종사 이름으로 판정을 분기하지 않는다. 대사·편성·연결 검사는 [prepare.mjs](prepare.mjs)에서 수행한다. 새 규칙은 엔진에 등록하고 공격 미리보기, 확정 결과, 재시작과 저장 복원을 함께 검증한다.

PC는 Alpha 2 전용 Godot 사용자 폴더에 story-1.json과 alpha-1.json을 따로 쓴다. 웹은 aegis-front:godot-alpha2:story:v1과 aegis-front:godot-alpha2:v1을 사용한다. 기존 버전의 저장은 가져오거나 덮어쓰지 않는다.

## 검수

저장소 루트에서 실행한다. 자동 검수는 플레이어의 저장을 쓰지 않는다.

```powershell
.\Run-Alpha2.cmd --check
.\Run-Alpha2.cmd --review-story
node --test tests/godot/alpha2-sortie.test.mjs
```

그래픽 검수는 test-output/alpha2-play에 실제 플레이 화면을 남긴다. 전체 경로는 남쪽 철수, 별도 연습 검수는 서쪽 철수와 브루노의 엄호를 확인한다. 연습 검수는 준비를 마친 뒤 다음과 같이 실행한다.

```powershell
.\godot\shared\runtime\Godot_v4.8-stable_win64_console.exe --path godot/alpha2/game --resolution 1008x567 --audio-driver Dummy --fixed-fps 30 --quit-after 5000 -- --review-story --sortie-review
```

웹은 기존 Alpha와 같은 Godot 4.8 Web 내보내기 템플릿을 사용한다. 출력은 test-output/alpha2-web이며 배포 설정은 기존 버전과 분리한다.

```powershell
.\godot\alpha2\Build-Web.ps1
node godot/alpha2/serve-web.mjs
```

서버가 실행 중일 때 별도 터미널에서 `node tests/browser/browser-alpha2.mjs`를 실행한다. Playwright 전용 Chromium과 Playwright 모듈이 필요하다. 테스트는 격리된 브라우저에 정비소 체크포인트를 넣고 구조 직전과 회수 대화에서 새로고침한다. 전체 프롤로그의 실제 연결은 PC 검수에서 확인한다.
