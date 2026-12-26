# 실제 구현 비교: 기존 웹 방식과 Godot

## 결론

**Godot에서도 기존 레귤루스 모델·모션을 바꾸지 않고 작은 전장의 이동·공격·피격을 구현할 수 있었다. 현재 본게임을 바로 교체할 근거는 부족하며, 3D 제작 흐름을 더 시험하는 독립 프로젝트로 유지하는 편이 적절하다.**

이번 작업에서 확인한 Godot의 이점은 3D 오브젝트·범위 표시·라벨·카메라를 같은 장면과 수명 관리 체계 안에 둘 수 있다는 점이다. 현재 웹 방식의 이점은 기존 JavaScript 판정·HTML UI·도감·제작 화면을 이어갈 수 있다는 점이다. 엔진이 전술 규칙을 대신 제공하지는 않았다.

## 무엇을 만들었나

| 항목 | 웹 비교판 | Godot 비교판 |
|---|---|---|
| 실행 | 브라우저, Three.js r180 + HTML/SVG | Windows, Godot 4.8 Compatibility |
| 전장 | 6×5칸, 장애물 3개 | 동일 |
| 기체·대상 | 레귤루스 R15 1종, 훈련 표적 1개 | 동일 |
| 기체 자산 | regulus.glb 2,153,136바이트 | 원본과 바이트 동일 |
| 가져온 클립 | hover / boost / thrust / rush / hit / down | 동일한 6개 이름 확인 |
| 시연 | 부유·부스터 이동·창 공격·피격 | 동일 |
| 규칙 | 이동 3칸, 인접 공격 2, 피격 1 | 동일 |
| 시간 | 이동 1.1초, 창 1.6초, 피격 1.5초 | 동일 |

원본 본게임 전체와 축소 Godot 시안을 직접 비교하지 않았다. 웹 쪽도 기존 기술 조합으로 같은 조건의 작은 참조 구현을 만들었다. 이 비교판에는 캠페인, 편성, 저장 호환, 여러 병종 AI, 건물 파괴 등 본게임의 전체 기능이 없다. 원본의 저장 데이터에 접근하지 않는다.

## 실제로 확인한 결과

1. **자산 재사용:** 원본 GLB와 두 사본의 SHA-256이 일치했다. 형상·관절·무기를 다시 만들지 않았다. Godot 가져오기로 AnimationPlayer가 생성됐고 6개 클립을 재생할 수 있었다.
2. **규칙 일치:** 장애물, 이동 예산, 사거리, 연출 중 중복 입력, 피해 중복 적용 등을 포함한 공통 검사 14개를 통과했다. GDScript와 JavaScript의 최종 상태 및 이벤트 기록을 대조했다.
3. **실제 실행:** Godot 네이티브 창에서 자동 시나리오를 실행해 대기·이동·창 명중·피격·완료 화면을 저장했다. 브라우저에서는 타일 이동, 창 공격, 피격 버튼을 직접 실행하고 콘솔 오류가 없음을 확인했다.
4. **결과 일치:** 양쪽 모두 `(3,2)` 이동 → 표적 HP `6→4` → 레귤루스 HP `6→5`, 이동·공격 완료 상태였다.
5. **원본 보존:** 검사 시 원본 프로젝트 HEAD는 `a73cb24`, Git 작업 트리는 깨끗했다. 새 소스·사본 자산·포터블 도구·결과는 형제 폴더에만 기록했다.

기계가 읽을 수 있는 통합 결과는 [verification.json](evidence/verification.json)에 있다.

## 개발하면서 드러난 차이

| 작업 | 이번 웹 구현 | 이번 Godot 구현 | 의미 |
|---|---|---|---|
| 모델·클립 로딩 | GLTFLoader, AnimationMixer, 클립 선택·시간 갱신 연결 | PackedScene 인스턴스와 가져온 AnimationPlayer 사용 | 모델 포팅 비용은 낮았지만 클립과 전투 이벤트 연결은 양쪽 모두 작성했다. |
| 타일과 라벨 표시 | SVG 다각형·HTML 라벨을 카메라 좌표로 매핑 | 3D 타일과 Billboard Label3D 배치 | 3D 요소가 늘어나면 Godot의 통합 장면 구조가 유리할 가능성이 있다. |
| 가림 처리 | SVG 표시가 3D 물체 위에 그려지므로 깊이 처리가 별도 문제 | 동일 3D 세계의 깊이 버퍼 사용 | 웹에서는 본게임의 기존 가림 처리 계층까지 고려해야 한다. |
| 이동·공격 연출 | requestAnimationFrame, 클립 시간·변환·명중 동기화 | Tween, AnimationPlayer, 같은 정규화 명중 시간 | 명중 타이밍을 데이터로 분리해두면 어느 쪽에서도 재현할 수 있다. |
| 효과 수명 | Three.js 객체 제거와 geometry/material 해제 | Tween 후 Node.queue_free | Godot는 장면 객체 수명 관리에 사용할 기본 기능이 있다. |
| 전술 판정 | JavaScript 코드·데이터를 이어가기 쉬움 | GDScript로 별도 구현하고 결과 대조 | 기존 전투 규칙을 그대로 복사하는 전환은 아니다. |
| UI | 기존 HTML·CSS·도감 흐름 활용 가능 | Control·CanvasLayer·테마 구성 | 본게임의 메뉴·도감·에디터를 옮기는 비용은 이번보다 크다. |
| 브라우저 공유 | 서버와 URL로 실행 | 이번에는 네이티브만 검증 | 웹 우선 배포 결정에는 Godot 웹 출력 실험이 추가로 필요하다. |

현재 구현은 양쪽 모두 전장을 코드로 생성했다. Godot 편집기에서 장면을 직접 조립하는 작업 속도나 AnimationTree 기반 모션 편집 효율을 정량 비교했다고 볼 수 없다. `regulus-preview.tscn`은 가져온 기체를 따로 살펴보기 위한 장면이다.

## 화면과 성능을 해석하는 범위

Godot는 1280×800 네이티브 창 안에서 640×400 SubViewport를 최근접 확대로 표시했다. 웹은 브라우저 실제 창 크기에 따라 렌더링 크기가 바뀌며 검수 기록 당시 543×539였다. 측정 시간도 달랐다.

양쪽 프레임 시간 중앙값은 기록상 약 16.7ms였지만, 이것은 **해당 PC의 작은 장면 실행 진단**이다. Godot가 웹보다 빠르다거나 느리다는 결론을 내릴 통제된 벤치마크가 아니다. 평균 실행 성능·메모리·초기 로딩·다수 기체·배포 크기도 비교하지 않았다.

색감과 외곽선 차이 역시 현재 광원·톤매핑·색공간·후처리 설정 차이가 포함돼 있다. 기존 본게임의 픽셀 팔레트 처리와 타격 연출 전체를 재현한 시안은 아니다.

## 지금 프로젝트에 적용할 판단

- **현행 유지:** 브라우저 공유, 기존 도감·맵 에디터·전투 UI를 활용하며 게임 규칙과 콘텐츠를 계속 만들기 좋다.
- **Godot 병행 검토:** 기체 수가 늘면서 3D 장면·카메라·모션·이펙트 수명 관리가 주된 개발 비용이 된다면 이번 분리 프로젝트에서 이어 시험할 가치가 있다.
- **전환 결정 전:** 동일 해상도·동일 동작을 쓰는 웹 출력, 기체 4종, 선택·취소·저장 복원과 맵 하나의 전체 전투까지 확인해야 한다. 기존 JavaScript 규칙과 데이터의 이식·검증 비용도 포함해야 한다.

## 파일과 재현

- 실행: [README](README.md), `Run-Godot.cmd`, `Run-Web.cmd`
- 규칙: `godot/scripts/battle_state.gd`, `web-reference/lib/battle-state.mjs`
- 장면·연출: `godot/scripts/battle.gd`, `web-reference/main.mjs`
- 조건: `shared/scenario.json`
- 상태·이벤트 일치: `evidence/godot-rules.json`, `evidence/web-rules.json`
- 실행 기록: `evidence/godot-runtime.json`, `evidence/web-runtime.json`
- 화면: `evidence/godot-idle.png`, `godot-moved.png`, `godot-attack-contact.png`, `godot-hit-contact.png`, `godot-hit-finished.png`

Godot는 [공식 Windows 배포본](https://godotengine.org/download/archive/4.8-stable/)을 사용했다. [Godot 웹 출력 문서](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)에 있는 출력 제약은 후속 웹 빌드 판단 시 다시 확인한다.
