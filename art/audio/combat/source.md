# 전투 단발 효과음 제작 기록

목표는 작은 스피커에서도 발사, 차단, 관통, 격파의 첫 단서를 구별하는 것이다. 기존 대사와 음악은 바꾸지 않았다. 기존 음원은 별도로 유지하며 이 세 시안의 사용자 채택 여부는 미정이다.

## 출처와 재현

- A는 [SynthDive](https://github.com/zaffre001/synthdive/tree/646085d287668636a51b1bff9b4af6686e0644ad) 순수 합성이다. Heejeong Park, MIT. Python 3.12와 NumPy 2.3.5에서 engine.synth를 직접 호출했다. 외부 악기 샘플은 쓰지 않았다. 시드는 1728에 CUES 순번을 더한 값이다.
- B는 [Atelier Eteru / SunneV](https://github.com/SunneV/Eteru-ThreeJS-VFX/tree/9a50389582d9892858f9e3331efd4a67bd135b02/assets/audio/survival) 효과음을 편집했다. [원본별 출처 및 해시](../../vfx/eteru-audio/source.json), [고지](../../vfx/eteru-audio/NOTICE.txt)를 참조한다. 47개 모두 SHA-256과 디코딩을 확인하고 각 용도에 두 가지 소리를 골랐다. 첫 강세에 맞춰 자르고 속도, 레벨, 지연을 다르게 했다.
- C는 합성음과 Eteru 편집음을 각자 절대 진폭 99.7백분위로 정규화한 뒤 1 대 0.73으로 혼합했다. B와 C의 Eteru 원본에는 Stability AI Community License가 기록되어 있어 [상업 배포 조건](https://stability.ai/license)을 별도 확인해야 한다.
- [렌더러](../../../godot/alpha2/render_combat.py)의 CUES에 길이와 원본명, 배속, 상대 크기, 지연을 기록했다. SynthDive 루트를 PYTHONPATH에 설정하고 Node가 playwright를 찾을 수 있게 한다. PLAYWRIGHT_BROWSERS_PATH에 설치한 전용 Chromium 캐시를 지정한 뒤 저장소 루트에서 `python godot/alpha2/render_combat.py`로 재생성한다. OGG를 Web Audio로 디코딩하는 단계에서만 Playwright 전용 Chromium을 사용한다. 기준 버전은 chromium_headless_shell-1234다.
- 합성은 48kHz다. 순간 피크를 부드럽게 제한하고 저역 통과 필터를 거쳐 모바일용 24kHz 모노 PCM16 WAV로 내보냈다. 재생 시점은 각 동작의 발사 또는 접촉 이벤트가 기준이다. charged는 선행 충전, blades는 통과, blast는 격파가 시작되는 순간을 기준으로 한다. 모든 파일은 반복하지 않는다.

## 파형 측정

아래 수치는 음량을 적용하기 전의 파일별 계산 결과다. 청취나 전장 동시 재생의 측정치는 별도로 검수한다. 51개 모두 최대 진폭 23197, 약 −3dBFS이고 시작과 끝 샘플이 0이라 경계 차이가 0이다.

| 시안 | 키 | 길이 ms | RMS dBFS | 최대 진폭 시점 ms |
|---|---|---:|---:|---:|
| A | rifle | 120 | -16.4 | 7.2 |
| B | rifle | 120 | -12.9 | 27.7 |
| C | rifle | 120 | -13.5 | 27.7 |
| A | support | 98 | -13.8 | 3.8 |
| B | support | 98 | -13.8 | 17.9 |
| C | support | 98 | -13.8 | 18.1 |
| A | shield | 375 | -14.6 | 94.1 |
| B | shield | 375 | -14.1 | 96.9 |
| C | shield | 375 | -14.0 | 92.8 |
| A | bash | 285 | -16.3 | 4.8 |
| B | bash | 285 | -13.6 | 42.8 |
| C | bash | 285 | -15.6 | 4.8 |
| A | blades | 275 | -15.1 | 56.6 |
| B | blades | 275 | -14.7 | 66.7 |
| C | blades | 275 | -14.9 | 56.6 |
| A | beam | 485 | -14.3 | 26.3 |
| B | beam | 485 | -12.8 | 85.5 |
| C | beam | 485 | -13.3 | 34.8 |
| A | charged | 350 | -12.6 | 159.1 |
| B | charged | 350 | -16.1 | 257.7 |
| C | charged | 350 | -12.7 | 257.7 |
| A | cannon | 545 | -16.7 | 5.6 |
| B | cannon | 545 | -13.5 | 33.3 |
| C | cannon | 545 | -15.6 | 27.1 |
| A | missile | 180 | -14.6 | 22.5 |
| B | missile | 180 | -13.1 | 95.3 |
| C | missile | 180 | -13.4 | 21.9 |
| A | sniper | 440 | -17.3 | 5.9 |
| B | sniper | 440 | -15.7 | 47.4 |
| C | sniper | 440 | -17.3 | 5.9 |
| A | hit | 151 | -15.6 | 2.2 |
| B | hit | 151 | -12.8 | 28.7 |
| C | hit | 151 | -14.1 | 3.1 |
| A | pierce | 237 | -16.7 | 2.1 |
| B | pierce | 237 | -15.4 | 44.9 |
| C | pierce | 237 | -15.9 | 13.5 |
| A | block | 293 | -16.4 | 16.9 |
| B | block | 293 | -13.2 | 56.1 |
| C | block | 293 | -15.7 | 13.4 |
| A | blast | 810 | -15.3 | 109.9 |
| B | blast | 810 | -13.7 | 166.8 |
| C | blast | 810 | -15.4 | 109.9 |
| A | boost | 400 | -13.9 | 12.5 |
| B | boost | 400 | -13.2 | 72.8 |
| C | boost | 400 | -13.2 | 34.2 |
| A | brake | 315 | -16.0 | 10.1 |
| B | brake | 315 | -15.0 | 29.0 |
| C | brake | 315 | -15.6 | 19.1 |
| A | detonate | 365 | -14.9 | 12.4 |
| B | detonate | 365 | -15.5 | 26.3 |
| C | detonate | 365 | -15.4 | 38.1 |
