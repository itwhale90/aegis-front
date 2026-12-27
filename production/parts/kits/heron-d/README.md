# 헤론 D06 · 일반형 기본 체형

[기체 제작실](http://127.0.0.1:4179/tools/foundry/index.html?kit=heron-d) · [경량·표준·중장 비교](http://127.0.0.1:4179/tools/foundry/frames/index.html?kit=heron-d) · [소총 파지 비교](http://127.0.0.1:4179/tools/foundry/frames/index.html?kit=heron-d&weapon=rifle&pose=attack)

![동일 배율에서 부유하는 세 체형](frames.png)

## 국장판 비교

[전신 비교](http://127.0.0.1:4179/tools/foundry/frames/index.html?kit=heron-d&mode=plates) · [국장판 확대](http://127.0.0.1:4179/tools/foundry/frames/index.html?kit=heron-d&mode=plates&focus=shoulder)

A는 원본, B는 두께와 장착 방향을 유지한 채 판과 문양의 두 축을 20% 늘린 형태다. C는 바깥 면을 전방으로 24° 돌리고 청색 쐐기형 판에 흰색 테두리와 두 겹의 날개를 붙였다. 세 안은 체형과 무장, 동작을 공유한다. 그림을 누르면 해당 안을 GLB로 내보낼 수 있다. 비교 모드에서 선택한 판은 제작실 설계를 덮어쓰지 않는다.

## 제작실

제작실에 저장된 설계가 없으면 D06 표준형에서 시작한다. **D06 복원**은 선택한 체형과 무장을 유지하고 일반형 부품, 로엔 도색, 양쪽 청색 국장판을 복원한다. **이전 기본형**은 기존 SD-02 외장과 F 배색을 적용한다. 외장 세트와 세 모듈 버튼은 도색과 무장을 건드리지 않는다. **로엔 도색**은 기존 배색 배정과 문양을 초기화하므로 전용 도색은 먼저 저장한다.

D06의 작은 센서 헤드는 [별도 부품](head.glb)이다. 일반형 제작은 [loadStudio](../../../../tools/foundry/design.mjs)의 `general(frame, weapon)`에서 시작한다. `generalPart(recipe, 'arms' | 'torso' | 'legs')`는 선택 모듈만 장착한다. 설계에는 16개 장착 위치와 무장을 따로 기록한다. GLB 내보내기는 관절을 보존하고 같은 부모·재질을 묶는다. 알파용은 세부 메시를 유지한다.

| 체형 | 어깨 축 간격 | 착용 기준 |
|---|---:|---|
| 경량 | 43 U | 견갑과 몸통 폭 86%, 머리 폭 94%. 팔·다리는 관절 간 길이에 맞춘다. |
| 표준 | 50 U | D06 장갑과 머리의 원본 좌표를 유지한다. |
| 중장 | 60 U | 머리 폭은 105.5%로 제한한다. 견갑 외장을 3.3 U 낮추고 무릎 앞판과 정강이 사이에 여유를 둔다. |

세 체형은 SD-02 공용 28점을 유지한다. [체형 맞춤 코드](../../../../tools/foundry/frames/heron.mjs)에서 종아리 추진기와 거치대를 함께 교체하고 분사 방향을 무릎 좌표로 변환한다. 비무장 손은 D06 중립 손가락 자세를 사용한다. 무장 동작은 제작실 공용 모션을 따른다. 소총은 기존 플린트의 B → C를 사용한다.

## D05에서 이어받은 세 모듈


[3D 파츠 검토실](../../../drafts/42-heron-d/02-blueprint/model.html) · [조립 예시](../../../drafts/42-heron-d/06-production/build.py) · [검수 기록](../../../drafts/42-heron-d/06-production/부위별%20검수.md)

SD-02 표준형의 중립 28점과 100 U 축척을 사용한다. 3개 모듈은 각각 독립적으로 장착한다. 장갑의 세부 조각은 부모 관절에 남겨 팔꿈치, 손가락, 무릎과 발목을 움직인다. 이 모듈 원본은 독립 검수용 동작을 포함한다.

| 모듈 | 포함 범위 | 고정되는 위치 |
|---|---|---|
| [arms](arms.glb) | 양쪽 견갑과 국장, 상완부터 손끝 | 견갑은 waist 아래 별도 pauldron, 팔은 shoulder, 손목 아래 grip과 digits·tips·thumb |
| [torso](torso.glb) | 흉갑·배·등과 양쪽 허리 장갑 | 흉갑과 복부는 waist, 허리 하단과 골반은 Hull |
| [legs](legs.glb) | 양쪽 허벅지, 무릎, 정강이, 종아리 추진기, 발 | hip → knee → ankle, 분사는 vector → vernier |

## Blender 조립

[공용 프레임](../../../../scripts/blender/humanoid-frame.py)을 만들고 표준 색상 키가 있는 재질을 준비한다. 필요한 모듈만 한 번씩 호출한다. 왼팔·오른팔은 한 세트다. 정면 화면 왼쪽이 기체 오른쪽이며 노드 이름은 L이다.

```python
kit = runpy.run_path(str(root/'production/parts/kits/heron-d/build.py'))
for slot in ('arms', 'torso', 'legs'):
    kit['attach'](rig, slot)
```

원본 몸체에 장갑이 이미 있다면 같은 부위의 생성 호출을 교체한다. 팔의 소총 연결점은 gripL이다. 기존 소총 모션을 쓸 때 손목과 무기의 기준축을 유지한다. 이 Blender 조립 함수는 표준형용이다. 경량·중장 변환은 제작실에서 처리한다.

## 재생성과 확인

저장소 루트에서 아래 명령을 실행한다. 일반 초안 빌드만으로는 이 폴더의 모션 포함 파츠가 갱신되지 않는다.

```powershell
node production/drafts/42-heron-d/06-production/build.mjs
node production/parts/kits/heron-d/extract-head.mjs
node production/drafts/42-heron-d/06-production/check-parts.mjs
node --test tests/studio/foundry-heron.test.mjs
```

각 GLB는 원점과 부모 관절을 보존한다. 중립에서 몸통은 정지하므로 기본 자세를 쓰고 팔과 다리만 rest 클립을 재생한다. 나머지 동작은 같은 이름과 시간으로 재생한다. 게임용으로 통합할 때는 조립본 GLB 한 개를 사용한다. 구 제작실은 기존 SD-01 부품만 사용한다.


## 국장판과 하체 선택

[기체 제작실](../../../../tools/foundry/index.html?kit=heron-d)에서 A 기본형과 B 확대형, C 백익형을 어깨 부품으로 고른다. B는 12° 장착면에서 폭과 높이를 120%로 키운다. C는 24° 장착면과 이중 익판을 쓴다. 세부 조정에서 좌우 연동을 해제하면 한쪽씩 조합할 수 있다.

[하체 비교](../../../../tools/foundry/frames/legs.html)에서 같은 상체로 6종을 돌려 본다. A 기본 이족과 B 롤러 대시는 제작실에서 장착한다. C 역관절과 D 6륜 차륜, E 무한궤도, F 호버는 외형 검토용 정적 GLB다. D~F는 공용 골반의 위치를 유지하고 접지면을 15 U로 올렸다.

[RD-01 세 체형 대시](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller&pose=dash&yaw=90)에서 발목 자세와 제동을 비교한다. 제작실의 롤러 대시 버튼은 허리를 유지하고 허벅지부터 종아리 추진기까지 헤론 세트를 장착한다. 발만 바꾸려면 세부 조정에서 발을 교체한다. 기존 부유와 비행 동작은 유지된다. 롤러 전용 dash 클립은 가속과 제동을 포함하며 도로 표시는 검수용이다.

검증 명령은 `node --test tests/studio/heron-legs.test.mjs tests/studio/heron-plates.test.mjs`이다.

### RD-02 후륜형

[발 확대 비교](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller2&pose=dash&yaw=90&focus=feet)에서 허리 · 다리 항목으로 RD-01과 RD-02를 전환한다. [제작실](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2)에서 후륜 RD-02를 선택하면 발목 뒤로 뻗은 지지대, 덮개가 달린 구동륜과 낮은 앞코를 장착한다. RD-02에는 발마다 반지름 6 U의 후륜과 2.5 U의 앞꿈치 보조륜이 하나씩 있다. 두 축은 모든 대시 키프레임에서 같은 거리를 구르며, 발이 앞뒤로 움직이는 거리도 포함한다. 전장 이동 규칙과 기존 RD-01 설계 ID는 그대로다.

#### RD-02 하체 비율

헤론 D06 허벅지와 정강이에 RD-02를 결합하면 무릎 축을 경량과 표준에서 11 U, 중장에서 5 U 올린다. 중립 자세에서 골반과 발목 사이의 수직 길이는 경량 23 + 25 U, 표준 22 + 24 U, 중장 19 + 20 U다. 기존 체형의 키와 바퀴 접지면은 유지한다. 다른 기체의 다리에 RD-02 발만 붙이면 그 기체의 관절 비율을 따른다.

무릎 보호판은 허벅지와 정강이가 이루는 각도의 절반을 따라간다. 원본 동작과 대시가 준비된 뒤 양쪽 보조 회전을 GLB에 기록한다. 정강이는 발목에서 최대 30% 좁아지고, 후륜 축은 발목 뒤 23.5 U에 놓인다. [대시 전신 비교](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller2&pose=dash&yaw=90)에서 가속과 제동을 확인한다.

#### RD-02 지상 대시

[경량·표준·중장 측면](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller2&pose=dash&yaw=90)과 [소총 사선](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller2&weapon=rifle&pose=dash&yaw=30)에서 확인한다. 제작실이 D06 허벅지와 정강이, RD-02를 함께 조립하면 같은 대시가 GLB에 포함된다.

- 0~11%에 발을 고정하고 무릎을 접는다. 11~28%에 골반을 앞쪽으로 밀어 뒷다리를 편다.
- 28~58%에 앞무릎을 굽힌 채 상체를 약 50° 숙이고 센서는 진행 방향을 본다. 비무장은 앞무릎 반대쪽 팔을 접고, 소총은 총구를 들어 진행 방향을 유지한다.
- 58~79%에 골반을 뒤로 빼고 앞발로 받친다. 92%까지 앞발을 회수하고 정지한 뒤 무게중심을 되돌린다.
- 바퀴의 회전 거리는 노면 이동량, 골반 전진량, 발목의 상대 이동량을 합산한다. 무장과 체형을 바꿔도 앞뒤 차축이 동시에 접지해야 한다.

#### 전장 기동 비교

[폐쇄된 군수 산업단지](../../../../tools/foundry/frames/run.html) 중앙 도로에서 D06 부유형과 RD-02가 동시에 출발한다. 부유형은 웹 전열기의 이동 시간과 가감속을 따르고, 후륜형은 비교용으로 평균 속도를 125%로 잡았다. 동일 속도에서는 두 기체의 이동 곡선까지 일치시킨다. 이펙트와 카메라를 바꿔도 이동 거리는 유지된다. 7칸과 10칸은 장거리 동작 검수용이며 전투의 이동력과 별개다.

#### Godot Alpha 2 전장

[실행과 검수](../../../../godot/alpha2/README.md) · [RD-02 내보내기](../../../../scripts/mech/build-heron-rd.mjs)

표준 D06에 후륜형과 소총을 결합한 모델을 `node scripts/mech/build-heron-rd.mjs`로 생성한다. 도로에서는 dash 클립을 경로에 맞게 재생하고 각 차축의 실제 변위로 회전량을 덮어쓴다. 정지·사격·피격에서 앞뒤 바퀴를 고정하고, 회전과 이동 취소 뒤에도 같은 접지점을 유지한다. 등록 정보와 총구·차축 치수는 [Alpha 2 시험 기체 목록](../../../../godot/alpha2/trials.mjs)에 둔다.

#### 공용 돌격 방패

제작실에서 **문양 → 적용 부위 → 방패**를 선택한다. [로엔](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2&weapon=shield&pose=hover&yaw=15)과 [발테르](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2&weapon=shield&shieldMark=crest-empire&pose=hover&yaw=15)는 같은 본체에 방패 문양만 다르다. 헤론 실드의 Alpha 2 기본 출력은 로엔 수호익이다. 기존 벨카 크래그 원본과 램파트 쌍방패는 별도 보존한다.

| 검수 항목 | 관찰과 결정 |
| --- | --- |
| 앞판 | [적흑 방패병](../../../../assets/special-mechs/game-ready/soldier-crimson-shield/v001/base.png)의 두꺼운 상하 캡, 볼트 4개, 안쪽 잠금쇠 2개, 바깥쪽 발광 슬롯을 기준으로 삼았다. 제국의 카일과 암보스 설정화에 방패가 없어 해당 병사 이미지를 형태 참고용으로 사용했다. |
| 접점 | 기존 44 × 78 U 방어면, 손잡이와 지지대를 유지한다. 앞판은 손에서 전방 5 U에 장착하고 충돌 기준면은 19 U에 둔다. 국장은 상단 색판에 직접 투영한다. |
| 돌진 | [건담 에볼루션의 하이페리온](https://news.xbox.com/en-us/2023/02/01/gundam-evolution-season-3-defencer/)의 전방 방호와 돌격, [아머드 코어 VI의 어설트 부스트](https://news.xbox.com/en-us/2023/08/24/five-things-you-should-know-armored-core-6-fires-of-rubicon/)의 근접 접근을 참고했다. 다음 시간값은 헤론용으로 설계했다. |
| 타이밍 | 1.2초 동작의 첫 24%에 중심을 낮추고 방패를 닫는다. 50%에 수직으로 밀어붙이며 전장에서는 75 ms 멈춘다. 57%에 팔과 무릎이 충격을 받고 차축 제동 후 대기 자세로 돌아온다. |
| 검증 | [체형 비교](../../../../tools/foundry/frames/index.html?kit=heron-d&legs=roller2&weapon=shield&pose=attack&yaw=90)에서 접지와 손목을 보고 Alpha 2에서 용광로 밀치기, 피해 1회, 방어 유지를 확인한다. |

#### 공용 광선 쌍날 · F 고속 통과 베기

제작실에서 **공용 광선 쌍날 → 광선 발광색**을 고른다. [로엔 공국](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2&weapon=blades&pose=attack&spectrum=roen), [발테르 제국](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2&weapon=blades&pose=attack&spectrum=walter), [흑기사단](../../../../tools/foundry/index.html?kit=heron-d&legs=roller2&weapon=blades&pose=attack&spectrum=black)은 같은 장갑과 동작을 쓴다. 설계 파일의 선택값은 `spectrum`이며 생략하면 로엔으로 표시된다. 효과음은 재생 옆에서 켠다. 기존 스위프트 원본과 이전 제작실은 그대로 둔다.

| 시간 | 동작과 소리 |
| --- | --- |
| 0.00~0.31초 | 무릎을 누르고 양팔을 뒤로 모은다. 0.12초에 충전을 시작하고 0.235초부터 양손의 광선을 켠다. |
| 0.31~0.55초 | 롤러를 가속하며 뒷다리를 뻗는다. 오른손만 낮게 내밀어 0.55초에 칼날 길이의 80% 지점으로 표적 옆을 스친다. |
| 0.55~0.755초 | 속도를 유지하며 적을 통과한다. 스치는 소리와 함께 짧은 잔상을 남기고 0.70초에 접촉 지점에서 절단광과 금속 파열음, 피해를 한 번 발생시킨다. |
| 0.755~1.105초 | 무릎으로 관성을 받으며 미끄러진다. 기체를 돌려 복귀를 시작하고 광선을 끈다. |
| 1.105~1.45초 | 적 옆으로 돌아와 원래 칸과 방향에 정착한다. 기존 이탈 규칙을 유지한다. |

[고속 통과 베기 시안](../../../../art/concepts/parts/heron-blades/F.png)과 [아르케 건담의 전진 베기 해설](https://w.atwiki.jp/gundamexvsmbon/pages/141.html), [아머드 코어 VI의 돌입 설명](https://news.xbox.com/en-us/2023/08/24/five-things-you-should-know-armored-core-6-fires-of-rubicon/)을 참고했다. 두 팔의 검끝은 `edgeR`과 `edgeL`의 로컬 +Z 38 U이다. 제작실 표적과 전장 진입 경로는 오른날의 0.55초 위치에서 계산한다. 제작실에서 효과를 끄면 표적도 사라진다. GLB에는 표적이나 전장 복귀 경로를 넣지 않는다.

Alpha 2 자유 편성에서 **헤론 쌍날**을 넣어 검수한다. 로엔형을 기본으로 사용하고 기존 출격 명단은 유지한다. 기체를 갱신할 때는 저장소 루트에서 `node scripts/mech/build-heron-rd.mjs`, 효과음을 수정하면 `node godot/alpha2/blade-sound.mjs`를 실행한다. `Run-Alpha2.cmd --check`로 오른날 접촉, 지연 판정, 건너뛰기, 복귀와 이탈을 검사한다.
