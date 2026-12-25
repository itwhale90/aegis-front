# 기체 자료 찾기

[전체 기체 도감](http://127.0.0.1:4179/mech-gallery.html)에서 기체를 고른다. 제작 자료는 이 폴더에서 도감 번호로 찾는다.

| 기체 | 제작 자료 | 바로 보기 |
| --- | --- | --- |
| 05 레귤루스 | [폴더 안내](05-regulus/README.md) · [기존 원화](05-regulus/01-reference/original.png) · [설계도](05-regulus/02-blueprint/blueprint.svg) | [R1 설계도와 R15 모션 비교](http://127.0.0.1:4179/mech-viewer.html?id=05-regulus#plan) |

기존 2D 시안은 [도감 자료](../assets/special-mechs/), 공용 배경은 [배경 폴더](../art/backdrops/), 이전 시안은 [보관함](../tmp/README.md)에서 찾는다.

## 새 3D 기체 등록

1. 도감 번호와 영문 이름으로 폴더를 만든다. [레귤루스 기체 정보](05-regulus/mech.json)를 참고해 폴더명과 id를 맞춘다. 기존 도감 시안을 옮겼다면 concepts 폴더에 동일한 ID를 중복 등록하지 않는다.
2. 원화와 도면, 일러스트, 모델을 각 폴더에 둔다. 이미지 경로는 해당 기체 폴더 기준이다. original은 도감용 투명 PNG다. plan은 설계도이며 title에 도면의 버전을 표시한다.
3. images의 첫 항목은 기본 그림이고 frames의 첫 항목은 전신이다. 이미지의 frame은 선택할 구도다. 무장 확대 구도에는 inspect를, 확대할 그림에는 detail로 배율과 중심을 지정한다.
4. 05-motion에 기체별 렌더링 모듈을 둔다. [레귤루스 예제](05-regulus/05-motion/view.mjs)처럼 clips, defaultLines, createView(canvas, modelURL)를 내보낸다. 첫 동작은 대기다. 자세와 무장 기준점은 기체별로 만들고 화면과 조작은 [공용 뷰어](../tools/mech-viewer/viewer.mjs)에서 관리한다.
5. 프로젝트 루트에서 `node scripts/build-mech-gallery.mjs`로 목록을 갱신하고 `npm test`로 확인한다. `node scripts/build-vercel.mjs`는 로컬 배포본을 만들며 기체 폴더에서 등록한 그림과 모델, 설정, 모션 모듈만 복사한다.
6. `mech-viewer.html?id=번호-이름`에서 모션을 확인한다. 주소 뒤에 `#plan`을 붙이면 설계도를 바로 연다. 도감 등록으로 전투 편성이 바뀌지는 않는다.
