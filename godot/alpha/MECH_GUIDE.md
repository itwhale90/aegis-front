# 인간형 메카를 Alpha에 등록하고 검수하는 방법

[기체 제작실](../../mechs/README.md) · [기획 원안](<../../기획문서/06_기술/11_메카 제작 표준화와 Godot 공용 모션 적용 계획.md>) · [Alpha 실행](README.md)

## 한 대를 추가하는 순서

저장소 루트의 PowerShell을 사용한다. 예시 ID가 이미 있으면 다른 번호를 고른다.

```powershell
npm.cmd run mech:new -- 90-pike 파이크 scout
npm.cmd run mech:build -- 90-pike
```

1. `tmp/90-pike`에서 제작한다. [공용 관절](../../web/src/mechs/humanoid.mjs)의 이름과 부모 관계를 유지하고 팔 길이와 어깨 폭은 기체에 맞춘다. 초안의 기본 형상과 무장 연결부를 먼저 8방향에서 확인한다.
2. 원화, 3D 모델, 클립, 도면과 제작 원본을 완성한다. 창을 쓴다면 [레귤루스](../../mechs/05-regulus/presentation.json), 양손 클로는 [펜리르](../../mechs/09-fenrir/presentation.json), 검과 소형 방패는 [팔라딘](../../mechs/10-paladin/presentation.json), 쌍방패는 [램파트](../../mechs/18-rampart/presentation.json)를 참고한다.
3. `presentation.json.example`을 `presentation.json`으로 복사하고 실측값을 입력한다. 아래는 전용 찌르기 클립이 없는 기체의 예다. 분사축은 장착점의 로컬 방향으로 조정한다.

```json
{
  "schemaVersion": 1, "enabled": true, "profile": "lance",
  "scale": 0.012, "weight": 1, "span": 0.21, "chest": [0, 74, 21],
  "clips": {"idle":"hover","move":"boost","hit":"hit"},
  "sockets": {
    "jets": [
      {"node":"nozzleL","axis":[0,0,-1]},
      {"node":"nozzleR","axis":[0,0,-1]}
    ]
  },
  "effects": {"jet":"32ceff","impact":"ffb53e"},
  "motion": {"hoverPitch":0.95,"approach":1.1,"jetPower":1.1,"hitStop":1,"cameraShake":1}
}
```

4. `mech.json`에 `"presentation": "presentation.json"`을 연결한다. 웹 본편 기체는 `battle`에 실제 구현된 병종·고유 특성, 공격, 클립을 설정한다. 예시 기체의 창 돌진 피해가 필요하면 `scout`의 `charge` 판정과 설명을 적용한다. 전용 웹 동작은 기존 제작실 절차를 따른다. 도감만 공개할 기체는 전장 등록을 생략한다.
5. 기체 버전과 역할을 확정하고 같은 ID가 비어 있을 때만 승인한 폴더를 `mechs/90-pike`에 넣는다. 아래 명령으로 웹 명단과 Alpha 규칙 번들을 함께 갱신한다. `godot/alpha/roster.mjs`와 `game/catalog.json`은 생성 결과다.

```powershell
npm.cmd run mechs
node godot/alpha/build-rules.mjs
node godot/alpha/prepare.mjs
node godot/alpha/verify-alpha.mjs
npm.cmd run mech:check
npm.cmd run mech:verify -- --frames
```

6. [Alpha 실행기](Run-Alpha.cmd)에서 폐쇄된 군수 산업단지를 고른다. 출격 편성에서 10번째 기체부터 **다음**을 눌러 교체한다. 처음에는 인접한 적을 공격하고, 이어 이동 후 공격한다. 제동과 복귀, 스킵, 피해 미리보기, 저장 복원과 아군·적군 양쪽 배치를 확인한다.

## 적용 범위와 장착점

- [패키지 검사기](../../scripts/mech/mech-presentation.mjs)가 GLB에서 필수 관절과 클립을 찾는다. `enabled:false`인 초안은 Alpha 명단에 들어가지 않는다. `battle`이 없는 펜리르는 `alphaField`로 실전 규칙을 연결한다. `preview`만 있으면 검사기에서 명시적으로 요청한 시연 목록에만 포함된다. 시연 피해가 실전으로 넘어가지 않는다.
- 병종은 판정에 쓰고 `profile`은 연출을 결정한다. `lance`는 기본 찌르기와 보너스 돌진, `rend`는 공중 추격 3연격, `sword`는 사선 베기와 검방 연격, `bash`는 방패 밀치기다. 네 유형 모두 인접 근접 판정을 전제로 한다. 전장에서 기체별 GLB 공격 동작을 바로 재생할 때는 `tactical`을 쓴다.
- `clips.attack`을 지정하면 해당 GLB 클립을 쓴다. 생략하면 같은 유형의 전용 클립이 있는 첫 기체를 찾아 중립 대비 회전 변화량을 적용한다. 전용 클립 이름이 잘못되었거나 원본이 없으면 준비 단계에서 중단한다. 좌우가 다른 무장과 장비 전용 이동은 개별 클립으로 보완한다.
- +Y가 위, +Z가 전방이다. L/R은 정면 화면 기준이다. `chest`는 모델 기준 표면 탐색 시작점이고 `sockets.chest`의 `node, offset`은 관절 로컬 좌표다. 후자가 우선한다. GLB 단위에서 `scale`을 한 번만 적용한다. `span`은 양손 타격 접점 사이 반폭을 Godot 월드 단위로 지정한다. `weight`는 반동에 쓰인다.
- 창은 `rig.tip` 방향을 정규화해 `rig.length`를 곱한다. 클로는 좌우 각 3개의 `digits`에 L/R을 붙이고 `rig.trackedTip.offset`을 좌우로 반사한다. 쌍방패는 좌우 무기 노드, 방패 중심, 법선, 폭과 높이를 갖는다. 직접 지정할 때는 `sockets.tips` 배열에 `node, offset, side`를 넣고 순서는 L, LLLRRR, LR을 각각 따른다. 방패에는 `width, height, axis`도 필요하다. 중복된 장착점 이름은 GLB 루트부터 전체 경로로 지정한다.
- `sockets.jets`가 없으면 `rig.exhaust`를 사용한다. 추진구가 없으면 빈 배열을 지정한다. 장착점이 없으면 경고하고 해당 효과를 생략한다. 기존 2구 기체의 전장 이동 궤적은 유지하므로 새 장착점의 실제 위치와 색을 사용하려면 각 분사축을 지정한다. 발은 기본적으로 양쪽 발목 아래 메시에서 최저점을 구한다. `sockets.feet`로 좌우 기준점 두 개를 지정할 수 있다.
- `motion` 배율은 각각 0.5~1.5, 기본 1이다. 부유 기울기, 돌진 속도 분배, 분사 출력, 타격 정지, 화면 흔들림 순이다. 판정, 피해량과 타격 시각은 바뀌지 않는다.

## 전장에서 재생하는 무장 동작

- `tactical`은 `clips.attack`과 `clips.down`을 필수로 지정한다. `beats.attack`은 0~1 구간에서 발사 또는 근접 접촉이 일어나는 시점의 배열이다. 재생 길이는 GLB에서 가져온다. 플린트의 5연사와 스파이어의 2연사는 각각 피해를 한 번만 적용한다.
- [플린트](../../mechs/37-flint/presentation.json)는 소총, [크래그](../../mechs/38-crag/presentation.json)는 단일 방패, [스위프트](../../mechs/39-swift/presentation.json)는 주 블레이드을 `rig.weapon`에 둔다. 기본 접점은 `rig.tip` 방향과 `rig.length`로 구한다. 크래그의 방패는 R 한 장이고 스위프트의 보조 블레이드은 `rig.secondary.weapon`과 `rig.secondary.tip`을 쓴다.
- [스파이어](../../mechs/40-spire/presentation.json)는 소총 사격과 어깨포 발사를 분리한다. 어깨포는 `rig.trackedTips.beam`의 `node`와 `offset`으로 포구를 추적하고 `clips.beam`의 `beats.beam` 시점에 빔을 발사한다.
- Alpha의 `--review`에서 적색 중대 기본 편성과 방패기 선두 교체를 검사한다. `mech:verify`는 각 기체의 전장 판정과 대결 연출에서 피격자·방어자로 참여할 때의 접점을 확인한다.

## 검과 보조 방패의 독립 접점

- `sword`는 정면 화면 L의 `rig.hand`에 검을 연결한다. 검끝은 `rig.tip` 단위 방향과 `rig.length`로 구한다. R의 `rig.secondary.hand`와 `weapon`은 독립 장착점이다. `rig.secondary.tip`은 방패 앞면까지의 로컬 좌표이고, 방어면은 방패 한 장에만 생긴다. 양손 클로를 방어할 때 양쪽 발톱은 같은 방패의 서로 다른 점에 닿아야 한다.
- [단일 타격과 연격](sword-actions.mjs)에서 `time`은 장면 초 단위, `phase`는 GLB 클립의 0~1 구간이다. 기본 베기는 50%, 연격은 방패 타격 20%, 올려베기 42.5%, 내려찍기 70%를 쓴다. `clips.combo`와 `guard.clip`은 두 장비에 맞는 전용 클립이 필요하다. 다른 무기나 체형을 연결할 때는 실제 관절에 부착된 검끝과 방패 앞면의 방향을 먼저 확인한다.
- [검방 관절 처리](game/sword_rig.gd)와 [전투 화면](game/fight.gd)은 Alpha에서만 확장한다. V5에는 새 타임라인을 넣지 않는다. `event.bonus`가 활성화된 연격은 세 번 접촉해도 판정은 한 번만 반영한다. 방어 성공 여부는 전투 결과의 `event.parried`를 따른다.
- 검수에서는 효과를 끄고 방패 접점, 올려베기와 내려찍기의 검 각도, 망토와 손목의 겹침을 확인한다. 효과를 켜면 검의 실제 양 끝이 그린 궤적이 타격 정지 동안 유지되는지 확인한다. `mech:verify`는 전 기체와의 기본 대전 외에도 검방 프로필의 연격과 방어를 각각 대조한다.

## 재검증

```powershell
npm.cmd run mech:smoke
npm.cmd run mech:rebuild
npm.cmd test
node --import ./tests/godot/alpha-probe.mjs --test tests/godot/alpha-rules.test.mjs
.\godot\Verify-All.ps1
.\godot\archive\field-v6\Verify-V6.ps1
$engine = '.\godot\shared\runtime\Godot_v4.8-stable_win64_console.exe'
& $engine --headless --path godot/archive/duel-v5/game --script (Resolve-Path godot/shared/check-v5-baseline.gd)
& $engine --headless --path godot/alpha/game --import
& $engine --path godot/alpha/game --fixed-fps 30 -- --review
& $engine --path godot/alpha/game -- --sockets
```

`--sockets`는 근접 연출에서 장착점과 무기 궤적, 방어면, 몸통과 발 접점을 표시한다. 일반 실행에서는 꺼진다. V5 원본 60Hz 상태 해시는 Windows Godot 4.8 stable 기준이다. 버전·플랫폼 변경 시 먼저 동일 환경에서 원본을 측정한다. 기준을 자동으로 덮어쓰지 않는다.

스위프트 V05의 `presentation.json`은 `passThrough: true`를 사용한다. 전술형 기동기의 양팔 궤적과 이동 경로만 바꾼다. 주 블레이드의 타격 시점에서 기체 오프셋을 한 번 계산한다. GLB에는 팔과 기울기만 담고 전장에서 적 뒤로 통과해 복귀한다. `--review --record-pass`를 함께 쓰면 적색 중대의 실제 공격 프레임을 `test-output/swift-pass`에 30fps 순서로 저장한다.

[벨카 V04](<../../기획문서/02_메카/14_벨카 연방 양산기와 얼굴 이미지 제작 기준.md>)의 전술형은 이동 전체에서 `boost`를 재생한다. 본체의 가속과 제동 각도는 GLB가 담당한다. `tactical.gd`는 타일 경로, 도약 높이, 수평 방향을 적용한다. 개별 가속·제동 클립도 웹 비교실에서 재생해 전환부와 복귀를 검사한다.

`mech:verify`는 V4와 V5의 기존 판정과 재생 목록을 보존하는지 확인한다. 이어 `test-output/presentation-*` 아래 별도 게임에만 99-probe를 추가한다. GLB에서 두 공격 클립을 삭제하고 어깨 폭을 12%, 팔 링크의 Y 길이를 7%, 전체 배율을 4% 늘린다. 별도 추진구가 없는 상태에서 편성, 실제 공격 판정, 중립 회전 이식, 전후 대전 조합, 긴 프레임에서의 명중 횟수와 역재생 복귀를 확인한다. 접점 오차 상한은 기존 V5와 같은 월드 0.01이다. `--frames`는 효과를 켜고 끈 시점별 PNG를 남긴다. 검증용 기체 ID는 정식으로 사용하지 않는다.
