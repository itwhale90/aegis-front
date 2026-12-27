# 시안 보관함

전장과 도감은 [정식 기체 패키지](../mechs/README.md)를 읽는다. 이 폴더의 기존 작업본과 비교 버전은 유지한다. 새 작업은 [신규 초안](../production/drafts/README.md)에서 시작한다. Git으로 관리하며 Vercel 본편 배포에서 제외한다.

## 기체별 제작 이력

| 대상 | 보관 위치 |
| --- | --- |
| 레귤루스 | [R15 이전 조형과 비교](../archive/mech-studies/regulus/README.md) |
| 펜리르 | [F23 제작 기록](09-fenrir/README.md) · [손 구조](http://127.0.0.1:4179/tmp/09-fenrir/hand.html) · [이전 조형](http://127.0.0.1:4179/tmp/09-fenrir/compare.html) |
| 팔라딘 | [초안과 부위별 검수](10-paladin/README.md) |
| 램파트 | [제작 과정](18-rampart/README.md) · [단계별 비교](http://127.0.0.1:4179/tmp/18-rampart/model.html) |
| 벨카 연방 | [V01](../archive/mech-studies/velka-v01/) · [V03 4종](velka-v03/README.md) · [V04 스위프트](velka-v04/README.md) · [버전 비교](http://127.0.0.1:4179/mech-lineup.html?unit=velka&compare=39-swift) |
| 벨카 개별 작업본 | [플린트](37-flint/) · [크래그](38-crag/) · [스위프트](39-swift/) · [스파이어](40-spire/) |

## 원화 및 인물 시안

- [메카 디자인 후보](../art/concepts/README.md) · [인물 시안 보관함](characters/index.html) · [현재 초상화](../art/characters/portraits/index.html)

- [주인공 부대](../art/concepts/heroes/) · [국가와 배색](../art/concepts/lineups/) · [워든](../art/concepts/warden/) · [부품별 설계](../art/concepts/parts/) · [기병과 파생형](../art/concepts/variants/)
- [기병 원화](../art/concepts/experiments/assets/cavalry/) · [초기 스프라이트와 조립 실험](../art/concepts/experiments/assets/)
- 부대 원화 [파일럿](../assets/special-mechs/pilot-lineup.png) · [지원과 라이벌](../assets/special-mechs/support-rival-lineup.png)
- 아이기스 [어깨 장착부](../assets/aegis-classic/shoulder-socket.png) · [가려진 팔](../assets/aegis-classic/hidden-arm.png)
- 펜리르 [돌진](../mechs/09-fenrir/03-illustration/main-lunge.png) · [쌍부스터](../mechs/09-fenrir/03-illustration/main-twin.png)

새 초안은 `tmp/번호-이름/` 아래에 만든다. Blender의 중간 출력 `06-production/blockout.glb`는 재생성되므로 Git에서 제외한다. 원본 Blender 파일, 생성 스크립트와 모션이 포함된 `04-model/model.glb`는 유지한다.
