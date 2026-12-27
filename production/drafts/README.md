# 신규 기체 작업실

[제작 기준](../../mechs/README.md)과 [공용 부품](../README.md)을 확인한다. 루트에서 `npm run mech:new -- NN-slug 기체명 line standard rifle`로 시작하고 `npm run mech:build -- NN-slug`로 빌드한다. NN-slug를 빈 번호와 새 이름으로 바꾼다. [프레임·외장 비교](http://127.0.0.1:4179/tools/foundry/frames/index.html)에서 체형부터 검수한다.

신규 초안의 폴더 구성은 완성 패키지와 같다. 원화와 도면, 프레임, 동작을 검수한 뒤 정식 등록할 때 기체 폴더 단위로 `mechs/`로 옮긴다. 이전 [tmp](../../tmp/README.md) 시안은 같은 이름으로 복제하지 않는다.
