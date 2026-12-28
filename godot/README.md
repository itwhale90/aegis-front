# AEGIS FRONT · 단일 게임 운영

[Run-Game.cmd](../Run-Game.cmd)로 실행한다. [alpha2](alpha2/README.md)는 PC와 브라우저가 함께 쓰는 유일한 게임 소스다. 이후 기능은 이 폴더에 통합하고 새 버전 폴더를 만들지 않는다. 기존 저장 공간과 배포 주소를 유지하기 위해 내부 식별자는 alpha2를 유지한다.

- 전투 규칙은 [core](../core/)와 [engine.mjs](alpha2/engine.mjs), 전장 연출은 [game](alpha2/game/)에서 관리한다.
- [shared](shared/)는 폰트, 음향, 전투 리그 및 엔진을 제공한다. 준비 과정에서 생성되는 game/v5는 리소스 경로다.
- PC 검수는 루트에서 Run-Game.cmd --check, 그래픽 검수는 Run-Game.cmd --review-roller 또는 --review-story를 실행한다.
- 웹은 alpha2/Build-Web.ps1로 같은 소스를 내보내고 Run-Studio.cmd로 연다. 로컬 게임 포트는 4392, Studio는 4179다. 웹 내보내기를 새로 하면 실행 중인 서버도 다음 요청부터 새 빌드를 제공한다.
- 로컬 웹판이 준비되면 맵 에디터의 테스트로 Godot 편성 화면에 맵을 전달한다. 그 외에는 JSON을 내보낸 뒤 자유 작전의 맵 파일 불러오기를 사용한다.

비Godot 웹판은 프로젝트 바깥의 AEGIS-FRONT-Web-Original.zip에 보관했다. 빈 폴더에 압축을 풀고 그 안에서 로컬 HTTP 서버로 index.html을 연다. 플레이어 저장 데이터는 포함하지 않는다. 기존 Godot 실험판은 Git 이력으로만 확인한다.
