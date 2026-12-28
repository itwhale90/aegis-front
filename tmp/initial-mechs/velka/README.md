# 벨카 연방 초기 양산기 제작 원본

[플린트](37-flint/06-production/README.md) · [크래그](38-crag/06-production/README.md) · [스위프트](39-swift/06-production/README.md) · [스파이어](40-spire/06-production/README.md)

네 기체의 Blender 원본, 조형 스크립트와 검수 기록을 보관한다. 기존 저장 데이터, 기체 도감, 공용 파츠와 소총 자세를 유지하기 위해 실행용 모델, 이미지, 관절 설계도, 모션, 등록 파일은 기존 [mechs](../../../mechs/) 경로를 유지한다. 제작 원본은 공개 빌드에서 제외한다.

재현할 때는 루트에서 `npm run mech:rebuild -- 37-flint 38-crag 39-swift 40-spire`를 실행한다. 검증기가 이 폴더의 제작 원본과 실행용 자료를 임시 작업 폴더에서 합친다. 보관된 build.py를 이 위치에서 직접 실행하지 않는다.
