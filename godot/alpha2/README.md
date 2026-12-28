# AEGIS FRONT · Godot Alpha 2

## 양산기 표기

로엔 공국군은 RN, 발테르 제국군은 VT로 표시한다. 01은 공통 계열 번호이며 일반형·방어형·기동형·관통형·포격형·저격형은 뒤에 붙인다. 예를 들어 RN-01 저격형, VT-01 일반형으로 쓴다. 특수기는 고유명을 유지한다. service.mjs에서 관리하며 제작용 키와 저장 ID는 유지한다. 일반형·방어형·기동형·관통형에는 국가별 모델을 적용했다. 포격형과 저격형은 기존 모델을 사용한다.

[PC 실행](../../Run-Game.cmd) · [로컬 웹](http://127.0.0.1:4392/) · [공용 전투 자료](../shared/)

저장소 전체가 있는 Windows x64 PC에서 루트의 **Run-Game.cmd**를 실행한다. 필요한 도구와 공용 리소스는 첫 실행에서 준비한다.

- **프롤로그 · 공국의 마지막 날**에서 시작하면 남문 수비대, 수도 방어, 마지막 피난로를 거쳐 10년 뒤 정비소로 이어진다. 첫 출격 후 회수 대화와 전투 결과가 이번 시연의 끝이다.
- **첫 출격 연습**은 정비소부터 시작한다. 진행 기록을 바꾸지 않고 타이틀로 돌아올 수 있다. 연습 도중 앱을 닫으면 연습 상태는 남지 않는다.
- **이어하기**는 마지막 대사나 확정한 전투 명령에서 재개한다. 완료 후에는 결과 화면을 다시 볼 수 있다. 처음부터 시작하면 확인을 거쳐 Alpha 2의 이야기 기록만 교체한다.
- **자유 작전 선택**에서는 기존 전장과 편성 기능을 사용한다.

## 부유형 기본 이동과 기동형 도약

자유 작전에서 **폐쇄된 군수 산업단지 → 기체 편성 → 4번 슬롯** 순으로 들어가 아래 기체를 하나씩 배치한다. 기존 기본 편성과 저장 기록은 바뀌지 않는다. 출격 후 4번 기체를 두 번 누르면 가까이 볼 수 있다.

- **헤론 부유 소총**으로 중앙 도로를 오른쪽 세 칸 이동한다. B 급가속, D 순항, B 급제동 순서로 움직인다. 한 칸만 움직일 때는 상체를 덜 숙인다. 도착 후 같은 도로의 적 관통기를 조준하면 이동 사격까지 이어진다.
- **헤론 부유 쌍날**로 같은 도로를 오른쪽 여섯 칸 이동한다. 일반 이동 후 도약 구간에서만 C로 몸을 틀어 뛰어넘는다. 착지 후 바로 옆의 적을 선택하면 통과 베기를 확인할 수 있다.

두 헤론은 제작실에서 만든 동작을 그대로 재생한다. 다른 기체에는 같은 시점의 관절 목표를 체형에 맞춰 적용한다. 원래부터 숙인 기체는 몸체 기울기를 빼고 계산한다. 롤러의 지상 주행과 리베르의 첫걸음은 기존 동작을 유지한다.

## 헤론 RD · 롤러 대시

자유 작전에서 **폐쇄된 군수 산업단지**를 새로 시작한다. 4번 기체 헤론 RD를 한 번 누르면 선택되고, 다시 누르면 카메라가 접근한다. 중앙 도로에서 오른쪽 네 칸으로 이동하면 후륜 가속과 제동을 볼 수 있다. 세 칸 전진하면 같은 도로의 적 관통기를 소총으로 공격할 수 있다. 상단의 속도 버튼으로 0.5배속도 가능하다.

기존 세이브의 기체와 좌표는 그대로 유지한다. 새 기본 편성은 워든 자리에 헤론 RD를 넣고, 중앙 도로 앞줄에 헤론과 그 뒤에 램파트를 배치한다. 다른 자유 작전에서도 기체 편성에서 교체할 수 있다. 소총형은 전열형의 이동력 4칸, 제압 사격, 제자리 사격 피해 보너스를 유지한다.

방패형은 **기체 편성 → 다음 → 헤론 실드**로 교체한다. 같은 전장에서 소총형과 방패형을 함께 편성할 수 있다. 4번에 헤론 실드를 배치한 경우 첫 턴에 도로를 따라 오른쪽 한 칸 이동하고 아래쪽 적을 향해 방패 돌진을 쓰면 용광로로 밀어낼 수 있다. 방어를 선택하면 바퀴를 앞뒤로 벌리고 방패를 전면에 고정한다.

제작실에서 [B 정지 사격](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=rifle&pose=attack), [C 이동 사격](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=rifle&pose=rollingShot), [방패 돌진](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=shield&pose=attack), [방어](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=shield&pose=guard)를 개별 재생할 수 있다. 롤러 공통 자세는 tools/foundry/frames/roller-combat.mjs, 양손 파지와 반동은 roller-rifle.mjs에서 제작한다.

헤론 RD로 이동 없이 대각선 아래쪽 적을 공격하면 B로 사격한다. 이동을 취소해도 B로 돌아온다. 이번 행동에 이동한 뒤 공격을 확정하면 C로 전환해 도착 칸 안에서 짧게 전진하며 다섯 발을 쏘고 제동한다. 이동 경로에서 자동 발사하지 않는다. 두 동작 모두 실제 피해와 제압은 한 번만 적용한다.

산업단지 새 편성의 **5번 헤론 중포**는 관통형이다. 양손으로 몸 앞에서 긴 포를 받치고, 발을 벌린 뒤 같은 포구로 [일반탄](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=cannon&pose=attack)과 [관통 빔](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d&legs=roller2&frame=standard&weapon=cannon&pose=beam)을 발사한다. [세 체형 비교](http://127.0.0.1:4179/tools/foundry/frames/index.html?kit=heron-d&legs=roller2&weapon=cannon&pose=beam&yaw=90)에서 자세와 효과를 확인할 수 있다. 제작실 SD-02의 `cannon`은 양손 중포로 열리고 이전 어깨포는 `spire`로 선택한다. 기존 알파 2 세이브의 랜서와 스파이어는 그대로 유지한다.

저장 없이 자동으로 시연하려면 저장소 루트에서 `.\Run-Game.cmd --review-roller`를 실행한다. 직진, 취소, 코너링, 이동 재지정, 5연사, 램파트의 부유 이동과 적 턴, 방패형 재편성, 용광로 밀치기와 방어를 재생한다. 마지막에는 4번에도 중포를 편성해 대각선 단발과 이동 후 지면 지정 빔을 확인한다. 전용 모델은 `node scripts/mech/build-heron-rd.mjs`로 재생성한다. 도감의 등록 목록은 변경하지 않는다.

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
.\Run-Game.cmd --check
.\Run-Game.cmd --review-story
.\Run-Game.cmd --review-roller
node --test tests/godot/alpha2-sortie.test.mjs
```

그래픽 검수는 test-output/alpha2-play에 실제 플레이 화면을 남긴다. 전체 경로는 남쪽 철수, 별도 연습 검수는 서쪽 철수와 브루노의 엄호를 확인한다. 연습 검수는 준비를 마친 뒤 다음과 같이 실행한다.

```powershell
.\godot\shared\runtime\Godot_v4.8-stable_win64_console.exe --path godot/alpha2/game --resolution 1008x567 --audio-driver Dummy --fixed-fps 30 --quit-after 5000 -- --review-story --sortie-review
```

웹은 Godot 4.8 Web 내보내기 템플릿을 사용한다. 출력은 test-output/alpha2-web이며 PC와 동일한 소스에서 빌드한다.

```powershell
.\godot\alpha2\Build-Web.ps1
node godot/alpha2/serve-web.mjs
```

서버가 실행 중일 때 별도 터미널에서 `node tests/browser/browser-alpha2.mjs`를 실행한다. Playwright 전용 Chromium과 Playwright 모듈이 필요하다. 테스트는 격리된 브라우저에 정비소 체크포인트를 넣고 구조 직전과 회수 대화에서 새로고침한다. 전체 프롤로그의 실제 연결은 PC 검수에서 확인한다.

## 표준기 경량 모델과 비교

- 제작실의 일반 GLB와 기존 Alpha 분리형 출력은 유지한다. 게임용 경량 스킨은 완성된 조립 결과에만 적용하며, 편집에는 설계 JSON을 사용한다.
- prepare.mjs가 양국 12개 편제에서 게임용 GLB를 자동 생성한다. 정점 하나당 관절 하나를 사용하고 색상은 선형 16비트로 저장한다. 광선 날과 중심부는 색을 유지하도록 표면을 분리한다. 뼈대의 원래 관절 좌표계와 항등 역바인드 행렬을 한 쌍으로 유지한다.
- 기존 롤러 솔버가 발목, 차륜, 총구를 제어하도록 bone_link.gd가 필요한 뼈와 연결한다. 원거리 대기 기체만 갱신 간격과 LOD를 추가로 조절한다.
- 게임 실행 승인 후 이 폴더에서 node launch.mjs --bench-issue 를 실행하면 임시 원본을 생성하고 같은 전장을 두 번 측정한다. 원본은 웹 빌드에 포함되지 않는다. Studio 로컬 서버가 켜져 있을 때 [비교 화면](http://127.0.0.1:4179/godot/alpha2/compare.html)에서 review 폴더의 결과를 읽는다.
- 1280×720 고화질에서 각 버전 60프레임 예열, 120프레임씩 3회 측정. 시뮬레이션 시간은 고정하고 실제 프레임 간격으로 계산한다. GPU 메모리와 GLB 중간 파일은 더 커질 수 있으므로 드로우콜, 실제 패키지, 기기별 프레임 시간을 분리해서 평가한다.
