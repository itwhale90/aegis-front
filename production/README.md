# 기체 제작 원본

[AEGIS FRONT STUDIO](http://127.0.0.1:4179/studio/#tools)에서 체형·외장·모션을 비교한다. 파일은 역할에 따라 한 곳에서 관리한다.

| 단계 | 위치 | 내용 |
| --- | --- | --- |
| 공용 부품 | [parts/frames](parts/frames/) · [parts/library](parts/library/) · [parts/kits](parts/kits/README.md) | 체형 원본과 관절 좌표, 기체에서 분리한 부품, 교체용 외장 |
| 조립과 비교 | [제작실](../tools/README.md) | 개발자용 화면, 조립 규칙, 예시 레시피 |
| 신규 기체 | [drafts](drafts/README.md) | 새 설계도와 검수 중인 모델 |
| 이전 작업 | [기존 시안](../tmp/README.md) | 제작 이력 및 과거 링크 보존 |
| 정식 등록 | [mechs](../mechs/README.md) | 기체별 원화·모델·모션·제작 소스 |

부품 조합은 개발 단계에서만 한다. 완성본은 기체별 패키지로 검수하고 도감과 게임에 등록한다. 공개 웹 빌드에는 이 폴더를 복사하지 않는다.
