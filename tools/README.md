# 기체 제작 도구

[국가별 표준기](foundry/issue.html)에서 양국 12대를 비교하고 [제작실](foundry/index.html)에서 조립한다. [손 파츠 검수](foundry/hands.html)와 [체형 검수](foundry/frames/index.html)를 지원한다. 아래 외장·도색·비행 시안은 로컬 회귀 검사용이다.

[Run-Studio.cmd](../Run-Studio.cmd)로 [제작 도구](http://127.0.0.1:4179/studio/#tools)를 연다. `npm start`로도 같은 주소를 이용할 수 있다. [부품과 초안](../production/README.md)은 제작 화면과 분리한다.

## SD-02 기체 제작실

개발용 [제작실](http://127.0.0.1:4179/tools/foundry/index.html)과 비교실은 로컬에서 실행한다. Vercel 본편은 [정식 등록한 기체](../mechs/README.md)를 사용한다.

| 작업 | 기본값과 검수 화면 |
| --- | --- |
| 체형과 조립 | [경량·표준·중장](http://127.0.0.1:4179/tools/foundry/frames/index.html) · [제피르·베스퍼·매머드](http://127.0.0.1:4179/tools/foundry/examples/index.html) · [외장 세트](../production/parts/kits/README.md) |
| 도색과 문양 | 기본은 F 투톤. [기존 도색 비교](http://127.0.0.1:4179/tools/foundry/examples/index.html?paint=compare) · [배색 8종](http://127.0.0.1:4179/tools/foundry/examples/patterns.html) · [투톤 A–F](http://127.0.0.1:4179/tools/foundry/examples/patterns.html?set=duo) |
| 하체 | 기본은 D 수평 부유. [비행 비교](http://127.0.0.1:4179/tools/foundry/flight/index.html?compare=CD&yaw=0) · [공용 동작](../web/src/mechs/sd-flight.mjs) |
| 소총 | 부유·이동 B → 양손 사격 C → 복귀 B. [기존과 비교](http://127.0.0.1:4179/tools/foundry/rifle/index.html?compare=hybrid&clip=attack&yaw=65) · [A–D](http://127.0.0.1:4179/tools/foundry/rifle/index.html?compare=all) · [파지 계산](../web/src/mechs/sd-rifle.mjs) |

[부품 조립 기준](<../기획문서/02_메카/15_개발용 메카 부품 조립과 생산 표준.md>) · [프레임과 동작 검수](<../기획문서/02_메카/16_무장과 독립된 공용 프레임 3종과 검수 기준.md>) · [구 제작실](http://127.0.0.1:4179/tools/foundry/index.html?legacy=1)

## 도감과 기존 비교 화면

| 폴더 | 화면 |
| --- | --- |
| [mech-viewer](mech-viewer/) | [레귤루스 설계도와 R15](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) · [기체 등록 방법](../mechs/README.md) |
| [frame](frame/) | [프레임 제작실](http://127.0.0.1:4179/frame-lab.html) · [인간형 메카 제작실](http://127.0.0.1:4179/mech-workshop.html) |
| [warden](warden/) | [A–O 비교](http://127.0.0.1:4179/warden-study.html) · [장갑·자세](http://127.0.0.1:4179/warden-finish.html) · [비율](http://127.0.0.1:4179/warden-fit.html) · [설계도](http://127.0.0.1:4179/warden-design.html) |
| [aegis](aegis/) | [방패·조명](http://127.0.0.1:4179/shield-preview.html) · [부품 원화](http://127.0.0.1:4179/aegis-parts.html) · [조립](http://127.0.0.1:4179/aegis-new.html) · [장착점](http://127.0.0.1:4179/aegis-rig.html) |
| [mechs](mechs/) | [랜서](http://127.0.0.1:4179/lancer-3d.html) · [템페스트](http://127.0.0.1:4179/tempest-3d.html) · [템페스트 전장](http://127.0.0.1:4179/tempest-field.html) · [편대](http://127.0.0.1:4179/squad-views.html) · [도색](http://127.0.0.1:4179/paint-views.html) |
| [motion](motion/) | [비행 조정](http://127.0.0.1:4179/flight-lab.html) · [이동·타격](http://127.0.0.1:4179/walk-preview.html) · [단일 이미지 공격](http://127.0.0.1:4179/single-sprite-preview.html) |
| [field](field/) | [지형](http://127.0.0.1:4179/terrain-lab.html) · [피아 표시](http://127.0.0.1:4179/team-preview.html) · [고가 중계소](http://127.0.0.1:4179/elevation-stage.html) · [시점 비교](http://127.0.0.1:4179/tactics-view-preview.html) |

실제 게임에서 기체가 어떻게 보이는지 확인하려면 [전장](http://127.0.0.1:4179/) 또는 [전투 기체 도감](http://127.0.0.1:4179/mech-codex.html)을 연다. [전체 이미지 도감](http://127.0.0.1:4179/mech-gallery.html)에는 실전에 투입되지 않은 디자인도 있다.
