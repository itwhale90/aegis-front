# 09 펜리르 F23

[도감 상세](http://127.0.0.1:4179/mech-viewer.html?id=09-fenrir) · [개발 이력](../../tmp/09-fenrir/README.md) · [조형 비교](../../tmp/09-fenrir/compare.html)

- 도감용 F23이다. 기존 전장 시연의 임시 전투 규칙은 포함하지 않았다.
- F23의 형상과 동작을 유지하고 [메인 일러스트](03-illustration/main-twin.png)의 흰 장갑, 보라색 외장, 청록색 발광부를 [팔레트](05-motion/palette.mjs)에 맞췄다. [기체 카드](03-illustration/card-twin.png)와 [돌진 전신](03-illustration/rush-twin.png)은 별도 구도이며 [얼굴](03-illustration/face-twin.png)은 메인의 왼쪽 위 (528, 234)부터 348×348픽셀을 그대로 추출했다. 최초 원본은 돌진 전신의 원본 링크로 열 수 있다.
- [F23 제작 원본과 재현 절차](06-production/README.md)에서 조형, 팔레트, 손동작, 완성 도면을 함께 검수한다. 프로젝트 루트에서 `node scripts/verify/verify-production.mjs 09-fenrir`를 실행하면 배포 파일과 이전 시안을 보존하고 별도 폴더에 결과를 만든다.
- 좌우 종아리의 원형 노즐은 무릎 아래 바깥 장갑에 걸치며 분사는 노즐 중심에서 시작한다. 카드 아래까지 이어지는 발톱과 분사가 가려지지 않도록 카드 하단의 페이드 효과를 껐다.
- 메인 33°, 카드 25°, 얼굴 16°, 돌진 전신 33°의 기본 시점을 사용한다. 전신과 얼굴에서 양 부스터의 앞창이 바이저보다 위에 오는지 F23과 대조한다. 사선에서는 가까운 왼쪽 측면의 긴 발광선과 먼 오른쪽의 어두운 안쪽 면이 다르게 보인다. 얼굴 확대에서 화면 밖으로 나가는 부분은 그대로 자른다.
- [초기 설계도](02-blueprint/blueprint.svg)는 보관된 F01 중립 GLB에서 정면과 측면을 같은 축척으로 투영했다. 프로젝트 루트에서 `node tmp/09-fenrir/06-production/initial-plan.mjs`로 재현한다. F23 완성 도면과 부품 도면은 별도로 유지한다.
- [8방향 검수](http://127.0.0.1:4179/mech-check.html?id=09-fenrir)는 시안의 분사 효과와 전장 시점을 사용한다. 클로 확대는 gripL 아래의 손과 발톱만 표시한다. 기본 선은 3px와 2px다.
- 새 버전의 검수와 목록 갱신은 [등록 순서](../README.md)를 따른다.
