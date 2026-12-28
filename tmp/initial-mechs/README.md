# 초기 기체 보관함

초기 전장 모델의 원본을 보관한다. Git으로 관리하며 임시 파일 정리 대상에서 제외한다.

| 대상 | 원본과 관련 자료 |
| --- | --- |
| 워든·워든 S·스트라이더·아이기스 | [공용 조형과 자세](models/escort-model.mjs) · [워든 설정화](art/warden/) · [기본 체형 Blender 원본](art/mechs/) · [아이기스 파츠](assets/aegis-classic/) |
| 랜서 | [모델과 조형 공용 함수](models/lancer-model.mjs) · [GLB](assets/lancer.glb) |
| 템페스트 | [모델과 일제사격](models/tempest-model.mjs) · [GLB](assets/tempest.glb) |
| 초기 기체 공통 | [스프라이트와 모델](assets/) · [부위별 이미지](assets/mech-studio/) |
| 벨카 연방 4종 | [제작 원본 및 복원 방법](velka/README.md) |

## 호환 범위

- [기존 웹 모듈](../../web/src/mechs/)의 세 진입점은 이곳의 모델을 다시 내보낸다. 구형 전투 자료 변환과 공용 조형 부품이 같은 소스를 읽는다.
- [호환 경로 목록](../../scripts/build/initial-mechs.mjs)에 등록된 파일은 로컬 서버에서 이전 주소로도 열린다. 공용 도감과 제작실에 쓰는 런타임 자료는 그대로 유지한다.
- 공개 사이트는 [웹 빌드](../../scripts/build/build-vercel.mjs)가 허용한 모델 모듈과 그림만 원래 주소로 출력한다. 이 폴더 전체나 Blender 제작 원본을 공개하지 않는다.
