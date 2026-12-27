# 워든 장갑 비교와 Blender 제작 절차

[장갑 비교](../../archive/web-prototypes/warden-finish.html)는 제작실의 편집값과 별도로 W 기본 비율을 사용한다. P는 기존 조립형, Q는 Three.js로 조형을 보강한 버전이다. R과 S는 Q의 같은 렌더 결과를 팔레트로 양자화한다. S에는 깊이와 부품 번호로 계산한 경계와 접촉 음영을 더한다. T와 U는 Blender GLB를 공유하고 U에만 S와 같은 처리를 적용한다.

## 편집 기준

- art/warden/01-model.png의 사선 원화를 기준으로 흉부와 어깨 표식을 맞췄다. 방열구와 내부 연결부는 추정했다.
- art/warden/source/warden.blend에는 23개 Socket_ 장착점과 자식 메시가 있다. 이름과 원점을 유지한다. 수동 수정은 별도 사본에 저장한다. 생성 스크립트는 기존 원본과 GLB를 교체한다.
- assets/warden/warden.glb는 부유 상태의 강체 조립본이다. 수동 내보내기에는 GLB, +Y 위쪽, 모디파이어 적용을 선택하고 장착점을 포함한다. 자세는 웹의 공용 프레임에서 계산하며 파일에는 모션 클립이 없다.

## 재생성

프로젝트 루트에서 Blender 4.5.3 LTS 포터블을 test-output에 푼 환경을 기준으로 한다. 도구 자체는 Git에 포함하지 않는다.

```powershell
node scripts/mech/warden-sockets.mjs
& .\.local\blender-4.5.3-windows-x64\blender.exe --background --factory-startup --python-exit-code 1 --python scripts/blender/build-warden.py
node --test tests/mech/warden-finish.test.mjs
```

장착점은 tools/warden/warden-sockets.mjs에서 관리한다. 게임 좌표 (x,y,z)는 Blender에서 (x,-z,y)로 변환한다. 테스트는 GLB 장착점의 월드 행렬과 조준 후 복귀를 확인한다. 간섭과 외곽선은 실제 화면에서 네 방향으로 확인한다.

GLTFLoader.js 및 BufferGeometryUtils.js는 three@0.180.0에서 가져와 import 경로만 변경했다. 라이선스는 assets/three/LICENSE에 있다.

## V 설계도와 비교

[워든 V 설계도](../../archive/web-prototypes/warden-design.html)에서 전신, 방향, 부품, 분해 그림과 실제 모델의 동일 축척 투영도를 본다. 방향 그림의 사선 두 컷은 같은 쪽이다. 좌우 형태는 Blender로 렌더링한 실측 6면을 기준으로 한다. 치수는 소총을 든 부유 자세의 평가된 메시 전체를 포함하며 단위는 BU다. 그림에 없는 깊이와 관절 뒷면은 추정했다.

공용 W 프레임과 U의 픽셀 후처리를 유지하고 V의 장갑 메시만 교체했다. 아래 명령은 별도 warden-v.blend와 warden-v.glb, 05-ortho.svg를 갱신한다.

```powershell
node scripts/mech/warden-sockets.mjs
& .\.local\blender-4.5.3-windows-x64\blender.exe -b --factory-startup --python-exit-code 1 --python scripts/blender/build-warden.py -- --variant-v
& .\.local\blender-4.5.3-windows-x64\blender.exe -b art/warden/source/warden-v.blend --python-exit-code 1 --python scripts/blender/warden-drawing.py
node --test tests/mech/warden-finish.test.mjs
```

## W 얼굴과 손목

W는 V 생성 후 머리, 양쪽 팔뚝과 손 메시를 교체한다. 공용 프레임의 W 체형과 시안 W는 별개다. 위 재생성 명령에서 --variant-v를 --variant-w로 바꾸면 warden-w.blend와 warden-w.glb가 생성된다. 6면 설계도는 V 전용이다.

장갑 비교의 원화와 비교 모드는 V 전신 원화를 고정하고 두 모델을 같은 카메라로 회전시킨다. 얼굴은 머리, 손목과 그립은 양손의 관절 위치를 따라 확대한다. 사선 부유 자세가 원화와 가장 가까우며 조준 자세에서도 원화는 바뀌지 않는다.

## X 얼굴

--variant-x는 W까지 조립한 뒤 머리 장갑을 교체한다. 중앙 핀과 목은 유지한다. 기존 W 파일에는 한쪽 관자와 볼이 손에 붙어 있어 비교 원본은 유지하고 생성기에서 부모를 수정했다. W를 재생성하면 이 수정이 반영된다. X는 양쪽 모두 머리에 연결되며 조준 자세에서도 양쪽 장갑 소속을 검사한다.

## X 비율 제작실

[비율 제작실](../../archive/web-prototypes/warden-fit.html)에서 초기 X, 초안, 원화 맞춤을 비교한다. 기존 X의 부유 자세와 V 전신 원화가 기준이다. 기본 표시는 원화 맞춤이며 외곽선과 부품 경계는 각각 2px다. 저장 슬롯 3개는 브라우저의 aegis-front:warden-fit:v1 전용 키를 사용한다. 저장 범위는 체형과 시점, 선 두께이며 원화와 모델의 투명도는 임시 표시값이다.

- tools/warden/warden-fit-data.mjs의 ref는 1086×1448 원화에서 추정한 16개 기준점과 머리 및 흉부 경계다. 피벗이 보이지 않는 부분과 발끝 중심에는 오차가 있다.
- 머리와 흉부는 외곽선 처리 전 투영한 메시의 최대 폭과 높이로 잰다. 뿔과 목은 머리 치수에서 제외하고 전체 높이에는 포함한다. 흉부에는 어깨 장갑과 등 장비가 포함되지 않는다.
- 관절 화면에서 중심 맞춤을 누르면 16개 점의 평균 위치 차이만큼 화면 위치를 조정한다. 평균 거리는 대응점 사이의 화면상 직선거리를 원화 전고로 나눠 평균한 값이다. 전체 높이를 맞춘 뒤 크기를 수동 변경하면 이 거리에도 반영된다.
- 원화 맞춤은 사선 한 장에 맞춘 실험값이다. 시점과 자세도 함께 변경하므로 다른 방향은 3D 탭에서 별도로 확인한다. 원본 GLB와 전장 모델은 변경하지 않는다.

## 워든 비행 자세

[비율·자세 제작실](../../archive/web-prototypes/warden-fit.html)의 비행 자세는 원화 맞춤 체형에 상체와 양팔, 양다리의 수동 회전을 더한다. 이전 자세 보기를 누르면 체형과 시점은 유지하고 자세 보정만 잠시 끈다. 팔과 다리 탭은 기체를 돌려도 주먹 쪽과 소총 쪽을 구분한다. 이 탭 초기화는 선택한 쪽만 초기화한다. 극단적인 조절값에서 장갑 간섭을 자동으로 제한하지 않는다.

- tools/frame/humanoid-hover.mjs가 매번 기본 부유 자세에서 시작해 보정을 더한다. 소총의 위치와 회전은 손목에 맞추며 손잡이 원점은 총열 배율의 영향을 받지 않는다.
- 소총 쪽 발끝의 원화 기준점을 (437, 1333)으로 정정했다. 3D 발끝은 부츠의 끝단 정점 중심을 측정한다. 보정 전 자료와 비교할 때는 두 자세 모두 같은 기준으로 다시 측정한다.
- 저장은 aegis-front:warden-fit:v2의 3개 슬롯을 사용한다. 해당 슬롯에 새 저장이 없으면 v1을 읽고 관절 보정값을 0으로 채운다. 기존 저장과 게임 모델은 유지한다.
