# AEGIS FRONT | Godot 개발 인수인계

현재 플레이 빌드는 [Godot Alpha](../../godot/alpha/README.md)다. 공용 전투 연출은 [shared/combat](../../godot/shared/combat/)에서 관리하고, 전술 판정과 맵 정의는 웹과 공유한다. 이전 Godot 실험은 [archive](../../godot/archive/)에서 재현한다. 공용 전투 모션과 접점 검수는 V3.4, 판정 결과와 연출 재생은 V4를 참고한다. 두 시안의 장점을 합친 [V5](../../godot/archive/duel-v5/README.md)에서 공중 콤보와 지면 제동을 검수한다. 실제 전장에서의 선택·이동·공격·적 턴은 [V6](../../godot/archive/field-v6/README.md)에서 확인한다. 모바일 장시간 검증과 전면 이전 결정은 남아 있다.

## 1. 프로젝트 지도

저장소 루트 기준으로 [Godot 실행 가이드](../../godot/README.md)를 먼저 확인한다. V3.4와 V4는 각각 독립적으로 개발한 시안이다.

| 폴더 | 내용 |
|---|---|
| core/battle, core/maps | 웹과 Godot이 공유하는 전술 판정과 맵 정의 |
| web/src, mechs | 웹 UI와 도감, 기체 원본 |
| godot/archive/comparison | 레귤루스 훈련 전장 6×5, PC 비교판 |
| godot/archive/duel-v1 | 인수인계본에 남은 효과음 생성기 |
| godot/archive/duel-v2 | 레귤루스와 펜리르의 고정 공방 |
| godot/archive/duel-v3 | V3.4 모션 실험실과 접점 비교 |
| godot/archive/duel-v4 | 3종의 공용 전투 연출과 결과 표시 |
| godot/archive/duel-v5 | V3.4의 접촉·추격·제동과 V4의 판정·재생을 결합한 독립 시안. 펜리르는 시연 수치 사용 |
| godot/archive/field-v6 | [V6 전장 시안](../../godot/archive/field-v6/README.md). 웹 전투 규칙을 로컬 Node.js로 호출하고 Godot에서 산업단지와 전투를 재생 |
| godot/alpha | V7~V12 통합. PC는 지속 실행되는 Node.js 프로세스, 웹은 Web Worker로 같은 전투 규칙을 실행한다. 전용 실행기와 웹 빌드 및 저장을 사용한다. |
| godot/shared | Alpha 공용 연출·동작, 폰트와 라이선스, 효과음, 설치·실행 도구 |
| godot/archive | 비교판과 V1~V6, 인수인계 ZIP |

## 2. 게임 방향과 엔진 선택

- 전술 화면에서는 이동·공격 범위, 체력 칸, 실드, 피해 미리보기가 우선이다. 본편의 방패 밀치기는 1칸 밀기와 충돌 추가 피해를 포함한다. 대결 시안의 수치로 본편 밸런스를 바꾸지 않는다.
- 기체는 부유 대기와 부스터 이동이 기본이다. 무기와 손의 연결, 실제 총구·창끝·클로에서 나오는 효과, 공격 전 준비와 공격 후 관성, 피격자의 반응을 중요하게 본다. 작은 전장과 8방향에서 실루엣도 확인한다.
- 장기 목표는 국가별 양산기와 등장인물 전용기, 고유 무장·모션을 늘리는 것이다. 일반 전투는 빠르게, 주요 공격은 가까운 카메라로 보여주는 방향을 검토했다. 배속·생략은 본편 통합 시 고려할 기능이다.
- **현재 권장안**은 웹 제작실과 데이터·GLB 제작 흐름을 살리고, Godot을 PC 전투와 연출의 후보로 검증하는 것이다. 기존 웹은 도감·편성·편집 UI, 링크 배포와 빠른 반복에 강하다. Godot은 장면, 조명, 카메라, 애니메이션과 오디오를 한 실행 환경에서 다루기 좋다. 이전 시 UI·저장 호환·AI·판정 이식 비용이 생긴다.
- 3D 자산만 만들 목적이라면 기존 도구와 필요시 Blender를 검토한다. GLB로 메시와 구워진 동작은 공유할 수 있지만 Godot 전용 셰이더·파티클·카메라 로직은 자동 이전되지 않는다. 웹 본편에 Godot 전투를 삽입하는 방식은 입력·상태·로딩 동기화가 추가된다. 아직 채택하지 않았다.

## 3. 실행과 재현

Alpha는 Windows x64에서 [Run-Alpha.cmd](../../godot/alpha/Run-Alpha.cmd)를 실행한다. 공용 연출은 Alpha 준비 시 자동으로 복사된다.

과거 비교판은 Windows에서 Node.js와 Godot 4.8 stable을 사용한다. 엔진이 없으면 최초 한 번 godot/shared/Install-Godot.ps1을 실행한다. 이후 godot/archive/duel-v3/Run-V3.4.cmd 또는 godot/archive/duel-v4/Run-V4.cmd를 선택한다. 각 버전의 실행기가 리소스 준비와 최초 임포트를 담당한다.

V2의 조작은 Space 일시 정지, R 처음부터, S 0.35배속, C 시점 전환, M 음소거, F 전체 화면, Esc 종료다. 과거 웹 비교 데모의 배포 파일은 [원본 ZIP](../../godot/archive/GODOT_HANDOFF.zip)에 포함되지 않았다.

## 4. 대결 V2 구현을 읽는 순서

모든 경로는 godot/archive/duel-v2/game 기준이다.

1. project.godot → duel.tscn → duel.gd의 _ready(). 두 GLB를 0.012 배율로 인스턴스화한다. 모델 로컬 +Y가 위, +Z가 전방이다. 0번은 레귤루스, 1번은 펜리르다.
2. rig.gd의 _init(), seek(), blend(). AnimationPlayer를 수동으로 샘플링하고 준비·공격·후속·가속·피격 자세를 저장한다. 매 프레임 hover를 기준으로 Transform3D를 보간한다. 오른손은 좌우 노드 교환과 X축 반사를 사용한다.
3. rig.gd의 hover(), attack(), react(), bend(). 허리·목·어깨·팔꿈치·손목·고관절·무릎·발목·부스터에 회전을 더한다. 양손 내려찍기는 허리와 목의 비틀림을 줄인다. 현재 구조는 개별 Node3D 관절과 코드 보간이다. AnimationTree나 범용 전신 IK는 아직 도입하지 않았다.
4. duel.gd의 _process(). clock은 동작 시간, idx는 세 공방의 번호, beat는 다섯 타격의 번호, hits는 이미 발생한 타격 수다. 실제 시간표는 MARKS, STOP, POWER가 정한다. 남아 있는 TIMES와 NAMES는 V1 흔적이다. 수정 기준으로 쓰지 않는다.
5. 접근과 후퇴는 루트 이동, 자세는 rig.gd, 마지막 오차는 미리 계산한 reach와 실제 tip()을 이용해 보정한다. freeze 동안 동작 시계는 멈추지만 파편·발광 감쇠·카메라 충격은 계속된다. C 고정 시점에서 기체가 과하게 미끄러지면 먼저 루트 보정량을 확인한다.
6. combat_fx.gd는 ImmediateMesh로 노즐·무기 궤적, 섬광, 충격파, 파편을 그린다. deck.gd는 야간 플랫폼, 도시, 그림자, 안개, SSAO와 발광을 구성한다. 카메라와 명중 광원은 duel.gd에서 제어한다.
7. sfx/에는 직접 합성한 WAV 9개가 있다. 원본 생성기는 godot/archive/duel-v1/synth.mjs다. V2에서는 세트 번호 idx로 파일을 고르고 beat로 재생 중복을 막는다. 공격·충돌마다 음높이와 음량이 다르다. V1의 생성기는 상대 경로 game/sfx에 기록하므로 V1을 보존하려면 별도 작업 폴더에서 실행한다.

### 자산과 기준점

| 기체 | 본편 원본 → V2 파일 | 내장 클립과 접촉점 |
|---|---|---|
| 레귤루스 R15 | mechs/05-regulus/04-model/regulus.glb → regulus.glb | hover, boost, thrust, rush, hit, down. lance 로컬 Vector3(.78,-.34,.7).normalized() × 92 |
| 펜리르 F23 | mechs/09-fenrir/04-model/model.glb → model.glb | hover, boost, rend, hit, down. tip1L 오프셋 (8,-13,-2.2), tip1R은 X 반전. 양손은 두 중앙 손톱 끝의 중점 |

추진 기준점은 nozzleL/R, 클로 궤적은 tip0~2의 L/R이다. 모델은 사본이므로 본편 변경이 자동 반영되지 않는다. 새 기체는 본편 mechs/README.md, 각 mech.json과 web/src/mechs/humanoid.mjs, standard-rig.mjs, pixel-ink.mjs를 먼저 확인한다. 기체 ID, 병종, 전장 개체 ID를 구분한다.

### 5회 타격 시간표

동작 시계 기준이며 히트스톱과 배속 때문에 실제 경과 시간과 다를 수 있다.

| beat | 동작 | 명중 초 | 정지 ms | 피해 |
|---|---|---:|---:|---|
| 0 | 레귤루스 창 돌진 | 2.25 | 105 | 펜리르 2 |
| 1 | 펜리르 오른손 횡베기 | 5.12 | 35 | 0 |
| 2 | 왼손 올려베기 | 5.66 | 56 | 0 |
| 3 | 양손 내려찍기 | 6.48 | 146 | 레귤루스 2 합산 |
| 4 | 레귤루스 마지막 강습 | 9.68 | 185 | 펜리르 3 |

시안의 초기 HP는 각각 6이다. 3연타의 피격 연출은 세 번, 피해 적용은 한 번이다. 현재 시안은 시간에 맞춰 직접 HP를 차감한다. 본편에 통합할 때는 전술 규칙이 계산한 결과를 연출에 전달하고 배속·건너뛰기·재시작으로 중복 적용되지 않게 한다.

## 5. 검증 방법과 해석

저장소 루트에서 PowerShell로 `.\godot\Verify-All.ps1`을 실행한다. 이전 기록은 [비교판 검증 자료](../../godot/archive/comparison/evidence/verification.json)와 원본 ZIP의 aegis-duel-v2/test.log에 보관했다.

- V2의 기준 결과는 5회 접촉과 HP [4, 1]이다. 접촉 오차는 목표점과 무기 끝 사이의 거리다. 전체 장갑의 관통이나 자세의 자연스러움은 실제 화면에서 확인한다.
- 비교판은 이동 3칸, 공격 2, 피격 1 후 [3,2], 본인 HP 5, 표적 HP 4다. 과거 웹 비교 결과는 이번 PC 실행 검증과 구분한다.
- **성능 판단은 보류**한다. 비교판의 해상도, 연출 범위와 실행 환경이 다르다. PC Forward+와 웹 Compatibility의 그래픽 기능도 다르다. 현재 결과로 특정 엔진이 더 빠르다고 결론 내릴 수 없다.

## 6. 후속 개발 제안 — 미확정

1. V2의 빠른 진입과 복귀, 클로 세 타 사이 연결, 창끝이 목표를 따라갈 때 몸통이 흔들리는지 고정 카메라와 슬로모션에서 확인한다. 두 기체의 키와 거리가 바뀌는 경우도 별도 검증한다.
2. V3.4의 무장별 접촉과 V4의 타격별 결과 표시를 같은 기체와 시점에서 대조한다.
3. 사격·방패 밀치기·빔을 추가한 작은 플레이 가능 전장에서 선택, 이동 미리보기, 공격 예측, 실드와 충돌, 적 턴까지 검증한다. 전체 본편 이전 여부는 이후 결정한다.
4. 동일 해상도·동일 카메라·동일 효과 조건에서 8/16/32기와 64기 부하 상황의 프레임 시간, 드로우 콜, 메모리와 로딩을 비교한다. 새 기체 한 종을 등록하고 수정하는 시간도 기록한다.

추가 자료는 [비교 기록](../../godot/archive/comparison/COMPARISON.md)과 [Godot 웹 내보내기](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html), [AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html)를 참고한다. 초기 비교 문서와 최신 코드가 다르면 프로젝트별 실행 기록과 실제 소스를 우선한다.
