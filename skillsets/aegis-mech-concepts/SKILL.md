---
name: aegis-mech-concepts
description: "Aegis Front의 SD 픽셀 메카 원화, 중립 설정화, 기체 카드와 얼굴 일러스트를 만들고 3D 제작으로 연결한다."
---

# Aegis 특수 기체 시안

사용자가 마음에 들어 한 01~24번 기체와 같은 시각 언어로 새로운 특수 기체 시안을 만든다. 이름·역할은 검토안이며 게임 적용이나 설정 확정을 의미하지 않는다.

## 모드 선택

- 정식 기체는 기본 1대다. [기체 제작실](../../mechs/README.md)에 따라 기존 도감 번호와 원화를 우선 확인한다. 원화는 투명 PNG로 보존하고 배경·글자·그림자·불꽃을 합치지 않는다. 임시 제작은 프로젝트 루트의 production/drafts/NN-slug에서 시작한다.
- 3/4 원화는 실루엣과 색의 기준이다. 중립 정면·양측면·후면·상면과 무장 해제 설정화는 같은 높이로 정렬한다. 가려진 깊이는 추정으로 표시한다. aegis-mech-3d로 관절과 외형을 확인하고 메인·세로 카드·얼굴을 마감한다.
- 아래 배경·제목·추진 불꽃 예시는 콘셉트 보드 전용이다. 시안 수는 사용자 지시를 따른다. 단일 이미지 코드 모션은 2D 전용 요청에서만 [기존 규칙](references/game-ready.md)을 사용한다.

## 본체와 장비의 일관성

[공통 비율과 팔라딘 예시](<../../기획문서/02_메카/13_인간형 메카 공통 제작 기준과 팔라딘 검수.md>)에 따라 겹친 장비를 분리한 중립 본체와 장착 상태를 모두 남긴다. 가까운 쪽과 먼 쪽의 가려진 판은 추정으로 기록한다. 머리 폭은 뿔과 안테나를 제외해 재고, 한쪽 장비는 정면 화면의 어느 손인지 명시한다.

대표 일러스트를 마감할 때 도감 원본, 설계 시트, 최종 모델의 사선 캡처를 함께 참조한다. 새 기체의 얼굴은 메인 일러스트에서 직접 잘라 쓴다. 별도 얼굴 그림을 생성하지 않는다. [벨카 연방 예시](<../../기획문서/02_메카/14_벨카 연방 양산기와 얼굴 이미지 제작 기준.md>)처럼 face.crop에 [x,y,너비,높이]를 기록하고 scripts/maintenance/Crop-MechArt.ps1로 추출한다. 메인 교체 시 좌표를 다시 확인한다. 카드와 함께 공용 격납고에서 눈·턱의 각도와 어깨 금속 테두리, 장비 장착 위치, 뿔 끝 잘림을 확인한다. 배경이 있는 초기 원본은 보존하고 투명 PNG로 잘못 표기하지 않는다.

## 기준 이미지

- 이 스킬 폴더 기준 `assets/style-balanced.png`는 균형형, `assets/style-heavy.png`는 중장갑형, `assets/style-agile.png`는 기동형 기준이다. 해당 역할의 기준 이미지를 직접 보고 이미지 생성 도구에 첨부한다. 사용자가 다른 기존 기체를 지정했다면 그 이미지가 우선한다.
- 도감 gallery.json과 concepts, game-ready, mechs의 모든 번호 및 영문 식별자를 확인하고 최대 번호 다음부터 이어간다. 현재 최초 제작분은 01~24번이다. 번호를 25로 고정하지 않는다. 기존 파일을 덮어쓰지 않는다.

## 콘셉트 보드의 시각 규칙

- 한 장에 한 기체, 정사각형 캔버스. 전신·무장·추진기가 잘리지 않도록 여백을 둔다.
- 화면 오른쪽을 향하는 정면 3/4 사선 포즈. 얼굴·가슴·양쪽 어깨가 보이는 멋있는 구도. 순수 측면이나 정면·후면 방향표로 바꾸지 않는다.
- 짧고 단단한 약 3등신 메카 비율. 무릎을 살짝 굽히고 발을 뒤로 당긴 공중 부유 자세.
- 등·허리·종아리에 실제 추진기 구조. 짧은 픽셀 추진 불꽃과 아래 작은 타원형 그림자. 과한 불꽃으로 기체를 가리지 않는다.
- 굵은 짙은 외곽선, 선명한 픽셀 덩어리, 제한된 팔레트, 재질당 3~4단계 명암, 좌측 위 광원. 기존 기준 이미지의 도트 밀도와 장갑 표현을 따른다.
- 거의 검정에 가까운 남색 단색 배경. 상단에 `25 NAME` 같은 작은 영문 번호·기체명만 표기한다. 통계·UI·인물 초상·풍경은 넣지 않는다.
- 실사·3D·부드러운 회화풍으로 전환하지 않는다. 기체를 실제 저해상도 게임 스프라이트로 변환하거나 배경 제거하는 일은 별도 요청일 때 진행한다.

## 기체별로 바꿀 요소

색상 교체만으로 수를 채우지 않는다. 머리, 어깨, 몸통 폭, 주무장, 등 장비, 추진기의 조합으로 서로 구별되는 실루엣을 만든다. 보통 균형형·중장갑형·기동형·지원형을 섞되 사용자 지정 역할이 우선이다. 장식 때문에 작은 화면에서 무장과 몸체가 구별되지 않게 하지 않는다. 개인 전용기다운 개성과 같은 공업 세계관의 통일성을 함께 유지한다.

기존 목록의 역할과 모양을 확인해 새 기체의 차이를 정한다. 기존 인물 설정이 필요한 요청이면 프로젝트의 `docs/과거기획/STORY_DESIGN.md`와 `docs/과거기획/CHARACTER_CANDIDATES.md`를 읽고 확정 전 후보를 구분한다. 모든 신규 기체에 기존 인물을 억지로 배정하지 않는다.

## 콘셉트 보드 생성과 저장

1. 번호·임시 이름·역할·팔레트·특징적인 무장을 짧게 정한다. 일반적인 시안 요청은 이 단계의 사용자 승인을 기다리지 않고 진행한다.
2. 이미지 생성에는 사용 가능한 `imagegen` 스킬과 내장 이미지 생성 도구를 사용한다. 기체마다 별도 호출하고 기준 이미지를 첨부한다. 아래 문장을 기반으로 고정 규칙과 해당 기체의 차이를 전달한다.

   > Create ONE original named-character mecha concept in the attached reference's exact retro pixel-art visual language. Square canvas, front three-quarter diagonal view facing screen right, compact three-head-tall mechanical proportions, hovering with bent knees and tucked feet, visible vector thrusters with short pixel exhaust, small oval shadow. Crisp chunky pixel clusters, thick graphite outlines, limited palette and 3–4 shade ramps, upper-left lighting. Entire body and weapon inside frame with generous margins. Plain nearly black navy background, small pixel-font numbered English name at top. Preserve the style; invent a distinct silhouette, head, shoulders, weapon and backpack. Design: [role, palette, silhouette, equipment]. Label: [number and name].

3. 요청한 수량을 모두 생성한다. 수량·라벨·전신 여백·포즈·그림체·주무장 방향·실루엣 차이를 확인한다. 명확한 누락이나 형태 오류가 있으면 해당 이미지를 수정한다. 생성이 실패하면 완료로 처리하지 말고 성공한 이미지를 저장한 뒤 부족한 수량을 알린다.
4. 생성된 원본 PNG를 출력 폴더에 `25-english-mech-name.png`처럼 복사한다. 기존 원본과 기존 시안을 보존한다. 실제 생성 결과의 경로를 사용하고 이전 생성 파일을 새 결과로 재사용하지 않는다.
5. 저장 파일 수와 원본 일치 여부를 확인한다. 결과 이미지를 사용자에게 보여주고 번호·기체명·짧은 역할 표, 저장 폴더 링크를 제공한다. 게임 적용은 요청받은 경우에만 별도로 진행한다.

## 호출 예시

- `$aegis-mech-concepts 12종 더 만들어줘`
- `$aegis-mech-concepts 중장갑 특수 기체 4종, 청록색 계열로`
- `$aegis-mech-concepts 15번 같은 날렵한 느낌으로 적 에이스 6종`
- `$aegis-mech-concepts 게임용 모드로 01번 워든 아크의 사격 준비 기본 이미지 한 장 만들어줘`
- `$aegis-mech-concepts 사격형과 방패형을 기본 이미지 한 장으로 공격 연출 시안 보여줘`

유지 관리 시에는 이 파일의 고정 규칙을 수정하거나 기준 PNG를 교체한다. 한 번의 변형 요청을 사용자 지시 없이 영구적인 스타일 변경으로 저장하지 않는다.
