# 용광로 횡단 작전

SynthDive 646085d287668636a51b1bff9b4af6686e0644ad의 Python synth와 자체 합성 현·금관, 직접 작성한 악보만 사용했다. 외부 샘플과 기존 작품 음원은 없다. CLI의 attribution_required 필드는 사용하지 않는다. Python 3.12와 음향 스킬의 환경에 soundfile==0.13.1을 설치하고 저장소 루트에서 python godot/alpha2/render_furnace.py 실행 후 node godot/alpha2/prepare.mjs를 실행한다. 48 kHz 24비트 원본은 test-output/furnace에 생성된다. 배포본은 Vorbis다.

각 곡은 4박 32마디이며 길이와 디코딩 후 측정값은 catalog.json에 있다. A는 로엔의 상승 동기와 행진, B는 발테르의 반음과 포화 저음, C는 뜯는 음과 여백, D는 낮은 응답에서 현악과 주선율로 넘어간다. D는 8마디 도입, 8마디 교전, 4마디 휴지, 4마디 재진입, 8마디 주제 회귀다.

|사건|음원과 시작|종료|
|---|---|---|
|frontier 배치 / 복귀|D 즉시, 680ms 진입. 신규 배치만 sortie 1회|결과 360ms 감쇠 또는 이탈|
|아군 잔여 HP 합계 48% 이하|danger 우선, D와 같은 위치|상태 교체 320ms 감쇠|
|아군 x≥14 또는 적 HP 55% 이하|offense, D와 같은 위치|위기와 동일|
|승리 / 패배|D 감쇠 뒤 victory / defeat|5초 단발|

발사·착탄 때 28ms 감쇠, 200ms 유지, 350ms 복귀. Studio는 연타 구간을 한 번에 예약하고 게임은 실제 발생 이벤트로 갱신한다. Studio의 기존 음악은 발테르 도입부다. 게임에는 A~C를 싣지 않는다.

Godot --max-fps 30 -- --review-furnace-score --trace-sfx 검수에서 실전 소총·일제 사격 후 복제 상태로 위기·공세와 승패를 검사한다. 초기 위상 오차가 최대 89ms여서 진입 950ms 동안만 속도를 보정했다. 최종 실행 공세 0.58ms, 위기 3.33ms. 내부 녹음에서는 발사와 폭발이 분리되고 승리 신호가 전보다 덜 튀었다. 장시간 피로와 실기기 발열은 별도 확인이 필요하다.
