# Godot 빔 포격 시안

`launch.png`, `impact.png`와 `frames/`는 Godot Alpha 2 Forward+ 전장에서 RN-01 관통형의 지면 지정 빔을 캡처한 자료다. Studio 이펙트 연구실의 **빔 포격 → Godot 전장 캡처 보기** 버튼은 `frames/manifest.json`의 27개 WebP 프레임을 재생한다. 소리는 Eteru Survival 원본 OGG 3개를 별도로 재생한다.

기본 전투 시연: `Run-Game.cmd --review-beam`. 시연은 이 프레임 자료를 덮어쓰지 않는다. 프레임을 다시 제작할 때만 Godot을 `--review-beam --capture-beam` 인수로 실행하고 `manifest.json`의 파일 목록과 발사·명중 프레임을 다시 확인한다.

시각 효과는 `godot/alpha2/game/beam_fx.gd`에서 Godot 3D 오브젝트로 구현했다. Eteru GIF의 영상이나 Three.js 코드를 Godot에 그대로 이식한 결과가 아니다. 음원의 출처와 사용 조건은 [Eteru 효과음 기록](../eteru-audio/README.md)을 따른다.
