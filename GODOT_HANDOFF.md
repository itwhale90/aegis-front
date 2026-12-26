# AEGIS FRONT | Godot 개발 인수인계

> 다음 AI에게 전달할 요약
> 이 프로젝트는 체력과 피해량을 암산할 수 있는 턴제 메카 SRPG다. 웹 본편과 Godot 실험 프로젝트가 병행되고 있다. **전투 연출을 이어갈 때는 aegis-duel-v2/game/project.godot을 열고, 전술 규칙과 웹 호환성은 aegis-godot-comparison에서 확인한다.** 기존 웹 본편과 이전 시안은 비교 기준으로 보존한다. Godot 전면 이전은 아직 확정되지 않았다. 먼저 사용자의 새 요청이 연출, 전술 규칙, 제작 도구 중 어디에 해당하는지 확인한다.

## 1. 프로젝트 지도

작업 PC의 기준 폴더는 `D:\8. Develop\SRPG`다. 아래 경로와 명령은 이 폴더 기준이다. 네 프로젝트는 형제 폴더다. [본편 GitHub](https://github.com/itwhale90/aegis-front)만 복제하면 별도 Godot 작업물이 포함된다고 가정하지 않는다.

| 폴더 | 무엇을 확인할 수 있나 | 시작점 |
|---|---|---|
| aegis-front | JavaScript, HTML, CSS, SVG, Three.js 본편. 전술 규칙, 도감, 기체 제작·검수, 맵 도구 | AGENTS.md, README.md, mechs/README.md, src/ |
| aegis-godot-comparison | 레귤루스 1기와 표적을 둔 6×5 전장. Three.js와 Godot PC·웹 비교 | godot/project.godot, web-reference/main.mjs, shared/scenario.json |
| aegis-duel | PC Forward+ 대결 V1. 레귤루스 창 → 펜리르 단일 클로 → 창 강습. 효과음 원본 포함 | game/duel.gd, synth.mjs, Run-Duel.cmd |
| aegis-duel-v2 | **최신 PC 대결 V2**. 직접 관절 제어와 클로 3연타, 총 5회 타격 | game/duel.gd, game/rig.gd, Run-V2.cmd |

비교판 README의 ‘연출 비교 v2’는 **훈련 표적 실험의 두 번째 버전**이다. 두 기체의 대결 V2와 구분한다. PC 대결은 정해진 순서로 반복 재생하는 연출 시안이다. 이동할 칸을 선택하거나 AI와 턴을 주고받는 기능은 여기에 없다.

## 2. 게임 방향과 엔진 선택

- 전술 화면에서는 이동·공격 범위, 체력 칸, 실드, 피해 미리보기가 우선이다. 본편의 방패 밀치기는 1칸 밀기와 충돌 추가 피해를 포함한다. 대결 시안의 수치로 본편 밸런스를 바꾸지 않는다.
- 기체는 부유 대기와 부스터 이동이 기본이다. 무기와 손의 연결, 실제 총구·창끝·클로에서 나오는 효과, 공격 전 준비와 공격 후 관성, 피격자의 반응을 중요하게 본다. 작은 전장과 8방향에서 실루엣도 확인한다.
- 장기 목표는 국가별 양산기와 등장인물 전용기, 고유 무장·모션을 늘리는 것이다. 일반 전투는 빠르게, 주요 공격은 가까운 카메라로 보여주는 방향을 검토했다. 배속·생략은 본편 통합 시 고려할 기능이다.
- **현재 권장안**은 웹 제작실과 데이터·GLB 제작 흐름을 살리고, Godot을 PC 전투와 연출의 후보로 검증하는 것이다. 기존 웹은 도감·편성·편집 UI, 링크 배포와 빠른 반복에 강하다. Godot은 장면, 조명, 카메라, 애니메이션과 오디오를 한 실행 환경에서 다루기 좋다. 이전 시 UI·저장 호환·AI·판정 이식 비용이 생긴다.
- 3D 자산만 만들 목적이라면 기존 도구와 필요시 Blender를 검토한다. GLB로 메시와 구워진 동작은 공유할 수 있지만 Godot 전용 셰이더·파티클·카메라 로직은 자동 이전되지 않는다. 웹 본편에 Godot 전투를 삽입하는 방식은 입력·상태·로딩 동기화가 추가된다. 아직 채택하지 않았다.

## 3. 실행과 재현

Windows에서 Godot 4.8 stable 공식 포터블을 사용했다. 두 대결 실행기는 비교판의 runtime/godot 폴더를 참조한다. 폴더를 따로 옮겼다면 Godot 4.8에서 각 game/project.godot을 직접 열거나 실행기 경로를 수정한다. 새 환경에서는 최초 GLB·WAV 임포트가 필요하다.

~~~powershell
# 아래 실행 예시 중 필요한 것만 선택
.\aegis-duel-v2\Run-V2.cmd
.\aegis-duel\Run-Duel.cmd
.\aegis-godot-comparison\Run-Godot.cmd
.\aegis-godot-comparison\Run-Web.cmd
~~~

V2는 약 12초의 동작에 타격 정지가 더해진다. Space 일시정지, R 처음부터, S 0.35배속, C 고정 전경과 연출 카메라 전환, M 음소거, F 전체화면, Esc 종료. 먼저 C로 전신의 움직임과 무기 접촉을 보고 S로 느리게 확인한 뒤 연출 카메라로 돌아오면 문제를 구분하기 쉽다.

웹 서버에는 Node.js가 필요하다. Run-Web.cmd 실행 후 [Godot Web](http://127.0.0.1:4182/web-godot/index.html)과 [Three.js](http://127.0.0.1:4182/web-reference/index.html)에서 전체 데모를 비교한다. Godot 쪽에는 연출 ON/OFF가 있다. 로컬 주소는 서버가 실행 중인 PC에서만 유효하다. 웹 출력은 비교판의 Web 프리셋으로 생성하며 소스를 수정하면 다시 내보내야 한다. PC 대결 V2가 이 웹 주소로 실행되지는 않는다.

## 4. 대결 V2 구현을 읽는 순서

모든 경로는 aegis-duel-v2/game 기준이다.

1. project.godot → duel.tscn → duel.gd의 _ready(). 두 GLB를 0.012 배율로 인스턴스화한다. 모델 로컬 +Y가 위, +Z가 전방이다. 0번은 레귤루스, 1번은 펜리르다.
2. rig.gd의 _init(), seek(), blend(). AnimationPlayer를 수동으로 샘플링하고 준비·공격·후속·가속·피격 자세를 저장한다. 매 프레임 hover를 기준으로 Transform3D를 보간한다. 오른손은 좌우 노드 교환과 X축 반사를 사용한다.
3. rig.gd의 hover(), attack(), react(), bend(). 허리·목·어깨·팔꿈치·손목·고관절·무릎·발목·부스터에 회전을 더한다. 양손 내려찍기는 허리와 목의 비틀림을 줄인다. 현재 구조는 개별 Node3D 관절과 코드 보간이다. AnimationTree나 범용 전신 IK는 아직 도입하지 않았다.
4. duel.gd의 _process(). clock은 동작 시간, idx는 세 공방의 번호, beat는 다섯 타격의 번호, hits는 이미 발생한 타격 수다. 실제 시간표는 MARKS, STOP, POWER가 정한다. 남아 있는 TIMES와 NAMES는 V1 흔적이다. 수정 기준으로 쓰지 않는다.
5. 접근과 후퇴는 루트 이동, 자세는 rig.gd, 마지막 오차는 미리 계산한 reach와 실제 tip()을 이용해 보정한다. freeze 동안 동작 시계는 멈추지만 파편·발광 감쇠·카메라 충격은 계속된다. C 고정 시점에서 기체가 과하게 미끄러지면 먼저 루트 보정량을 확인한다.
6. combat_fx.gd는 ImmediateMesh로 노즐·무기 궤적, 섬광, 충격파, 파편을 그린다. deck.gd는 야간 플랫폼, 도시, 그림자, 안개, SSAO와 발광을 구성한다. 카메라와 명중 광원은 duel.gd에서 제어한다.
7. sfx/에는 직접 합성한 WAV 9개가 있다. 원본 생성기는 SRPG 기준 aegis-duel/synth.mjs다. V2에서는 세트 번호 idx로 파일을 고르고 beat로 재생 중복을 막는다. 공격·충돌마다 음높이와 음량이 다르다. V1의 생성기는 상대 경로 game/sfx에 기록하므로 V1을 보존하려면 별도 작업 폴더에서 실행한다.

### 자산과 기준점

| 기체 | 본편 원본 → V2 파일 | 내장 클립과 접촉점 |
|---|---|---|
| 레귤루스 R15 | aegis-front/mechs/05-regulus/04-model/regulus.glb → regulus.glb | hover, boost, thrust, rush, hit, down. lance 로컬 Vector3(.78,-.34,.7).normalized() × 92 |
| 펜리르 F23 | aegis-front/mechs/09-fenrir/04-model/model.glb → model.glb | hover, boost, rend, hit, down. tip1L 오프셋 (8,-13,-2.2), tip1R은 X 반전. 양손은 두 중앙 손톱 끝의 중점 |

추진 기준점은 nozzleL/R, 클로 궤적은 tip0~2의 L/R이다. 모델은 사본이므로 본편 변경이 자동 반영되지 않는다. 새 기체는 본편 mechs/README.md, 각 mech.json과 src/mechs/humanoid.mjs, standard-rig.mjs, pixel-ink.mjs를 먼저 확인한다. 기체 ID, 병종, 전장 개체 ID를 구분한다.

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

~~~powershell
# SRPG 폴더에서 실행. 캡처를 다시 만들면 기존 shots 이미지가 갱신된다.
$engine = '.\aegis-godot-comparison\runtime\godot\Godot_v4.8-stable_win64_console.exe'
& $engine --headless --path .\aegis-duel-v2\game --import
& $engine --path .\aegis-duel-v2\game --rendering-method forward_plus --quit-after 830 -- --shots

# 별개인 6×5 비교판의 규칙과 실행 기록 확인
.\aegis-godot-comparison\Test-Comparison.ps1 -Capture
~~~

- **V2 실측 기록**은 aegis-duel-v2/test.log다. RTX 2070 SUPER, Vulkan Forward+에서 CONTACT 0~4 및 V2 PASS 5 [4, 1]을 확인했다. shots/0.png~4.png는 순서대로 다섯 타격이다. 로그의 접촉 오차는 지정한 목표점과 보정된 무기 끝의 거리다. 장갑 메시 충돌, 양손 각각의 접촉, 프레임 사이 자세의 자연스러움이나 실제 청감까지 보장하지 않는다.
- **비교판 기록**은 aegis-godot-comparison/evidence/verification.json이다. 14개 규칙 검사에서 JS와 Godot 결과가 일치했다. 이동 3칸, 인접 공격 2, 피격 1 후 [3,2], 본인 HP 5, 표적 HP 4다. Godot 웹 데모에서도 같은 최종 상태를 확인했다. 이 스크립트가 V2나 브라우저를 자동 검증하는 것은 아니다. verify.mjs는 본편 Git 상태와 기존 증거 파일도 읽는다.
- **성능 판단은 보류**한다. 비교판의 해상도, 연출 범위와 실행 환경이 다르다. PC Forward+와 웹 Compatibility의 그래픽 기능도 다르다. 현재 결과로 특정 엔진이 더 빠르다고 결론 내릴 수 없다.

## 6. 후속 개발 제안 — 미확정

1. V2의 빠른 진입과 복귀, 클로 세 타 사이 연결, 창끝이 목표를 따라갈 때 몸통이 흔들리는지 고정 카메라와 슬로모션에서 확인한다. 두 기체의 키와 거리가 바뀌는 경우도 별도 검증한다.
2. 지금은 두 기체와 시간표가 코드에 고정돼 있다. 세 번째 기체를 넣기 전에 무장 기준점, 타격 이벤트, 카메라, 효과음과 피해 적용 시점을 데이터로 분리하는 방안을 검토한다.
3. 사격·방패 밀치기·빔을 추가한 작은 플레이 가능 전장에서 선택, 이동 미리보기, 공격 예측, 실드와 충돌, 적 턴까지 검증한다. 전체 본편 이전 여부는 이후 결정한다.
4. 동일 해상도·동일 카메라·동일 효과 조건에서 8/16/32기와 64기 부하 상황의 프레임 시간, 드로우 콜, 메모리와 로딩을 비교한다. 새 기체 한 종을 등록하고 수정하는 시간도 기록한다.

추가 자료는 aegis-godot-comparison의 README.md, COMPARISON.md, LESSONS.md와 [Godot 웹 내보내기](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html), [AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html)를 참고한다. 초기 비교 문서와 최신 코드가 다르면 프로젝트별 실행 기록과 실제 소스를 우선한다.
