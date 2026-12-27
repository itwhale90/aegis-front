# Godot 프로젝트

[인간형 메카 등록과 공용 모션 검수](alpha/MECH_GUIDE.md) · [Alpha 전장](alpha/README.md)

현재 게임은 [Alpha](alpha/)에서, 공용 전투 연출과 원본 리소스는 [shared](shared/)에서 관리한다. [archive](archive/)는 실험 재현용이다. Alpha 실행과 내보내기는 이 보관 폴더를 읽지 않는다. GitHub에서 aegis-front 전체를 받으면 된다. 이 문서의 경로는 godot 폴더 기준이다.

## 실행

**Alpha**는 Windows x64에서 [Run-Alpha.cmd](alpha/Run-Alpha.cmd)를 더블클릭한다. 처음에는 인터넷 연결이 필요하다. Node.js, Godot과 번들 도구를 자동으로 준비하므로 아래 설치 절차를 생략한다. [준비와 문제 해결](alpha/README.md#시작하기)

**[Alpha 2](alpha2/README.md)**는 [Run-Alpha2.cmd](../Run-Alpha2.cmd)로 시작한다. 남문부터 정비소와 첫 출격 결과까지 진행하거나 별도 연습을 선택할 수 있다. 웹 테스트는 4392 포트를 쓴다.

**이전 실험 버전**은 Windows 64비트와 Node.js 20 이상을 권장한다. 최초 한 번 PowerShell에서 `.\shared\Install-Godot.ps1`을 실행한다. 공식 Godot 4.8 stable을 내려받아 해시를 확인한 후 shared/runtime에 설치한다. 이후 실행기를 더블클릭하면 해당 버전의 리소스를 준비하고 임포트한 뒤 창을 연다.

| 버전 | 실행기 또는 소스 | 용도 |
|---|---|---|
| [Alpha](alpha/README.md) | [Run-Alpha.cmd](alpha/Run-Alpha.cmd) | 6개 병종과 14종 기체, 5개 전장, 웹 에디터 JSON 연동과 이어하기. 필요한 도구 자동 준비 |
| 비교판 | [Run-Godot.cmd](archive/comparison/Run-Godot.cmd) | 6×5 전장의 이동·공격·피격, Compatibility |
| V1 | [synth.mjs](archive/duel-v1/synth.mjs) | 초기 효과음 9개 생성. 인수인계본에 전투 장면은 없다. |
| V2 | [Run-V2.cmd](archive/duel-v2/Run-V2.cmd) | 레귤루스와 펜리르의 고정 공방, 총 5회 타격 |
| [V3.4](archive/duel-v3/README.md) | [Run-V3.4.cmd](archive/duel-v3/Run-V3.4.cmd) | 무장 접촉과 차단을 기체별로 비교. [기존 비교 이미지](archive/duel-v3/Compare.html) |
| [V4](archive/duel-v4/README.md) | [Run-V4.cmd](archive/duel-v4/Run-V4.cmd) | 본편 판정에서 생성한 시연 데이터, HP·실드, 타임라인, 생략과 배속 |
| [V5](archive/duel-v5/README.md) | [Run-V5.cmd](archive/duel-v5/Run-V5.cmd) | 공중 콤보·지면 제동·돌파·차단과 결과 재생, 16개 사례 |
| [V6](archive/field-v6/README.md) | [Run-V6.cmd](archive/field-v6/Run-V6.cmd) | 폐쇄된 군수 산업단지 16×12, Windows 및 [V6 웹 플레이](https://aegis-front-v6.vercel.app/) |

Alpha는 실행기의 --check로 준비하고 [프로젝트](alpha/game/project.godot)를 연다. 과거 실험은 먼저 `node shared/prepare.mjs`로 비교판 및 V2~V5 리소스를 준비한다. 비교판은 archive/comparison/godot/project.godot, 대결은 각 archive/duel-v*/game/project.godot을 연다. V6는 전용 실행기 또는 `node archive/field-v6/prepare.mjs`로 준비한 뒤 archive/field-v6/game/project.godot을 연다. 대결판 개별 준비는 `node shared/prepare.mjs duel-v3`처럼 폴더명을 전달한다. V3.4와 V4는 별개 실험이며 V3.4의 모든 연출이 V4에 반영된 상태는 아니다.

## 관리 기준

- [shared](shared/)에서 엔진 설치와 실행, [한글 폰트와 라이선스](shared/fonts/), [효과음 12개](shared/sfx/), [전투 코드와 동작](shared/combat/)을 관리한다. [공용 준비 코드](shared/resources.mjs)가 프로젝트의 리소스 폴더로 복사한다.
- V2와 V3.4는 당시 GLB를 그대로 보관한다. 비교판은 V2의 레귤루스와 공용 Noto Sans KR 및 OFL을 사용한다. V5는 당시 동작을 대조할 수 있도록 독립된 스크립트와 시간표를 유지한다. V4와 V5는 웹 [mechs](../mechs/)와 [전투 규칙](../core/battle/)을 읽는다. 본편 기체나 수치를 바꿨다면 V4와 V5를 각 실행기로 다시 연다.
- 비교판은 인수인계본의 스크립트에 실행 장면과 프로젝트 설정을 보완했다. [비교 기록](archive/comparison/COMPARISON.md)의 외부 웹 예제, 내보내기 결과물과 V1 전투 소스는 원본 ZIP에 포함되지 않았다. [인수인계 원본](archive/GODOT_HANDOFF.zip)은 보관용이다.
- 엔진, 임포트 캐시, 자동 복사된 자산, 시연 데이터, 영상과 신규 캡처는 Git에서 제외한다. shots는 기존 대조 자료로 보존하고 재검증 결과는 review에 쓴다. Vercel 배포에서 godot 전체를 제외한다.

## 검증

`.\Verify-All.ps1`을 그래픽 창을 열 수 있는 Windows 환경에서 실행한다. V1 효과음의 해시, 비교판의 이동·공격·피격 결과, V2의 5회 타격, V3.4의 12개 조합을 효과 켜기와 끄기로 각각 검사하고 V4의 두 카메라 및 9개 대결을 확인한다. V5는 두 시점에서 2,232개 표본을 검사하고 16개 사례를 재생한다. 성공하면 ALL PASS가 표시된다. V6는 별도로 archive/field-v6/Verify-V6.ps1에서 실제 전장 입력과 판정을 검사한다.

비교판 출력은 archive/comparison/evidence/godot-*, 대결 캡처는 해당 버전의 review, 실행 로그는 review 및 각 버전의 review에 저장된다. 웹 본편 검사는 저장소 루트에서 `npm test`로 실행한다.
