# 웹 시안 보관함

저장소 루트에서 `npm start`를 실행하고 [전장 메뉴](http://127.0.0.1:4179/)의 **훈련 및 개발 시안**을 연다. [도구 목록](../../tools/README.md)에서도 예전 링크를 그대로 사용할 수 있다.

| 분류 | 보관 화면 |
| --- | --- |
| 워든 | `warden-study`, `warden-design`, `warden-finish`, `warden-fit` |
| 아이기스 | `aegis-new`, `aegis-parts`, `aegis-rig`, `shield-preview` |
| 기체와 동작 | `frame-lab`, `lancer-3d`, `tempest-field`, `walk-preview`, `single-sprite-preview`, `squad-views`, `paint-views` |
| 전장과 표시 | `team-preview`, `tactics-view-preview`, `elevation-stage`, `terrain-lab` |
| 도감 이전 주소 | `regulus-art`에서 레귤루스 상세 화면으로 연결 |

각 파일에 `.html`을 붙여 기존 루트 주소로 접근한다. 예를 들어 [워든 시안](http://127.0.0.1:4179/warden-study.html)은 로컬 서버가 이 폴더에서 읽어 제공한다. 상대 경로의 기준이 루트이므로 보관함 주소로 들어와도 같은 주소로 이동한다.

새 시안을 보관할 때는 고유한 소문자 영문·숫자·하이픈 파일명을 사용하고 기존 루트 파일과 중복되지 않게 한다. [공개 빌드](../../scripts/build/build-vercel.mjs)는 이 폴더와 `<!-- local-only -->`에서 `<!-- /local-only -->`까지의 메뉴를 제외한다. `node --test tests/web/layout.test.mjs`로 두 종류의 링크를 검사한다.
