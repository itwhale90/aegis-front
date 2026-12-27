# 실행 환경과 검수 결과 관리

저장소 루트에서 명령을 실행한다. Windows PC에서 게임만 할 때는 [Run-Alpha.cmd](../godot/alpha/Run-Alpha.cmd)를 실행하면 된다.

## 자동화와 테스트

| 폴더 | 역할 | 주요 명령 |
| --- | --- | --- |
| [build](build/) | 웹 공개본, 도감, Alpha 명단 생성 | `npm run build:web`, `npm run mechs` |
| [mech](mech/) | 기체 초안과 도면, 모션 제작, 패키지 판독 | `npm run mech:new`, `npm run mech:build`, `npm run mech:plan` |
| [blender](blender/) | Blender에서 실행하는 공용 프레임과 조형 스크립트 | 기체별 `06-production/build.py`에서 호출 |
| [foundry](foundry/) | [공용 부품](../production/parts/) 등록과 제작실 조립 | `npm run foundry:split`, `npm run foundry:build` |
| [verify](verify/) | 독립 복사본에서 기체 재현, 게임 연동 검수 | `npm run mech:rebuild`, `npm run mech:verify`, `npm run foundry:alpha` |
| [export](export/) | 병사 시트와 템페스트 내보내기 | `node scripts/export/build-soldier-sheet.mjs` |
| [maintenance](maintenance/) | 원화 자르기와 검수 결과 정리 | 아래 결과 정리 참조 |

[tests](../tests/)의 `battle`은 전투 규칙, `godot`은 Alpha, `mech`는 정식 기체, `studio`는 제작실, `web`은 화면과 리소스, `performance`는 성능을 검사한다. 자동 테스트는 해당 폴더 바로 아래에 `*.test.mjs`로 추가한다. [browser](../tests/browser/)의 실제 브라우저 검수는 서버를 실행한 후 별도로 진행한다.

## 위치

| 위치 | 보관 기준 |
| --- | --- |
| [현재 게임](../godot/alpha/) · [공용 자료](../godot/shared/) | 대사·전투 규칙·폰트·효과음·모션 원본. 이전 실험판 없이 시작할 수 있어야 한다. |
| [정식 기체](../mechs/README.md) · [새 초안](../production/drafts/) · [기존 작업본](../tmp/README.md) | `npm run mech:new`는 새 초안 폴더에 만든다. `npm run mech:build`와 `npm run mech:plan -- NN-slug --draft`는 새 초안을 먼저 찾고 없으면 기존 작업본을 찾는다. |
| [미확정 원화](../art/concepts/README.md) · [과거 조형](../archive/mech-studies/README.md) | 재사용 후보와 제작 이력을 보존한다. |
| [이전 Godot](../godot/README.md) · [웹 시안](../archive/web-prototypes/README.md) | 과거 버전 재현과 비교에 사용한다. 로컬 웹 시안은 기존 루트 URL로 열 수 있다. |
| `.local/` | PC별 개발 도구. Git과 웹 배포에서 제외한다. |
| `godot/shared/runtime/` · `godot/alpha/runtime/` | 엔진, 웹 내보내기 템플릿, PC용 도구와 규칙 번들. 오프라인 실행에 필요할 수 있다. |
| `test-output/` | 검수 결과와 실행용 웹 빌드. 폴더 전체 삭제 금지. |
| `dist/` | `npm run build:web`으로 다시 생성하는 웹 공개본. 원본을 두지 않는다. |

## 개발 도구

- Blender 4.5를 사용한다. `BLENDER` 환경 변수에 실행 파일을 지정하거나 `.local/blender-4.5.3-windows-x64/blender.exe`에 둔다. 옛 설치 위치와 PATH도 인식한다.
- Playwright는 전용 Chromium을 사용한다. `PLAYWRIGHT_PATH`는 Playwright의 `index.mjs`, `PLAYWRIGHT_BROWSERS_PATH`는 브라우저 캐시의 절대 경로로 지정한다. 이 프로젝트의 캐시 위치는 `.local/pw`이다. 시스템 Chrome은 사용하지 않는다.
- 구형 템페스트를 다시 내보낼 때는 `npm install --prefix .local/lancer-tools three@0.180.0`으로 준비한다. V6 웹 번들 도구는 `.local/v6-tools`에 둔다. 별도의 Alpha 런처는 도구의 해시를 확인하고 필요하면 자동으로 준비한다.
- 이전 PC의 `test-output/`에만 도구가 있으면 관련 프로세스를 끈 뒤 같은 이름의 하위 폴더만 `.local/`로 옮긴다. 새 위치에 이미 파일이 있으면 먼저 버전과 내용을 대조한다.

## 검증 순서

1. `npm test`로 규칙, 리소스, 저장 호환성을 확인한다.
2. `godot\alpha\Run-Alpha.cmd --check`로 프롤로그를 검증한다. `--review-story`는 화면 검수에 쓴다. [이전 버전 검사](../godot/Verify-All.ps1)는 별도다.
3. `npm start` 후 다른 터미널에서 `npm run test:browser`로 웹 전장, 구 저장 이어하기, 제작실, 기록실, 도감, 맵 편집을 검사한다. `node tests/browser/browser-studio.mjs`로 무장 교체와 내보내기를 확인한다.
4. `npm run mech:smoke -- standard rifle`로 Blender 초안을 만들고 `npm run mech:verify`로 기체 등록·전투 접점·원상 복귀를 확인한다.
5. `npm run build:web`은 공개 페이지와 링크를 검사한다. `npm run test:public`은 로컬 서버를 사용하지 않고 공개본의 모든 HTML을 전용 Chromium으로 연다. Alpha 웹은 [별도 빌드](../godot/alpha/README.md) 후 `node tests/browser/browser-prologue.mjs`로 확인한다.

## 결과 정리

- `verify-foundry-alpha`, `verify-frames-alpha`, `verify-presentation`은 성공 후 각자 이번 실행에서 만든 게임 복사본을 비운다. 로그·요약·캡처와 실패한 실행은 남는다. 임시 프로젝트를 보존할 때는 `AEGIS_KEEP_REVIEW_PROJECT=1`을 지정한다.
- 빌드와 검수를 모두 종료한 뒤 PowerShell에서 `.\scripts\maintenance\clean-reviews.ps1`로 범위와 용량을 확인한다. 목록을 검토하고 `-Apply`로 실행한다. 완료된 이전 실행만 대상으로 하며 체형별 최신 결과, 최신 웹 빌드와 Vercel에 연결된 폴더는 제외한다.
- `test-output/alpha-web/latest.txt`와 해당 사이트, `.vercel/`, `mech-baseline/`, `alpha-user/`, `mech-user/`는 유지한다. 개인 기록과 검수용 데이터를 웹에 올리지 않는다. 최초 실행 검사는 기존 캐시를 지우지 말고 별도 폴더에서 한다.
