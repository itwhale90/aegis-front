---
name: aegis-audio
description: Aegis Front의 효과음(SFX), 환경음, 배경음악(BGM), 국가·인물 테마를 SynthDive로 제작·수정하거나 Studio 음량, 시네마틱 동기화, 루프와 출처를 검수할 때 사용한다.
---

# Aegis Front 음향 제작

## 매 작업의 시작과 종료

[SynthDive 프로젝트 오디오 지침](https://github.com/zaffre001/synthdive/blob/main/docs/composition/project-audio.md)을 따른다. [작품 색인](../../art/audio/audio-context.json)에서 역할별 context와 version을 찾고 [장면 기록](../../art/audio/prologue/context.json)의 current.accepted(사용자 채택), resume_from(다음 작업), in_game(실제 적용)을 대조한다. null은 미채택이다. 파일명과 최신 날짜로 선택하지 않는다. 이 두 JSON은 작업 기록이며 렌더 입력이 아니다.

- 작업 전 무엇이 소리를 내며 언제 무엇을 알려야 하는지, 유지할 단서와 이번에 바꿀 한 가지를 남긴다. 개별 요구를 전체 결정으로 확대하지 않는다.
- Studio에서 음악만, 효과음만, 함께 듣기를 같은 구간과 시점으로 비교한다. 한산한 구간과 강박, 연타, 무음, 대사와의 충돌도 구분한다. 같은 배경에 서로 다른 동작 두 가지도 놓는다.
- 해당 장면 feedback에 사용자 원문·대상·조건을 기록한다. 작품 일관성, 사건 식별, 반복 피로를 따로 평가한다. 자동 측정과 사람이 들은 결과를 분리한다. 반복되는 경향은 proposals에, 명시적 공통 지시만 decisions에 근거와 함께 갱신한다. 승인 전에는 accepted를 변경하지 않는다.

## 장면과 소리 설계

1. 대상 버전과 장면을 확인한다. 기존 카탈로그와 재생 코드를 읽고 재사용할 ID를 찾는다. 설정이 관련되면 [스토리 가이드](../aegis-story/SKILL.md)에 따라 해당 시점에 공개된 정보만 사용한다.
2. 장면별로 `장면 ID / 화면 사건 / 시작 기준과 지연(ms) / 음원 ID / 반복 여부 / 종료 사건과 페이드(ms) / 우선순위`를 기록한다. 대기 시간이 가변인 대화는 줄 진입·퇴장에 연결한다. 전체 영상의 시작부터 누적 시간을 재면 빠른 넘김 때 어긋난다.
3. 국가마다 박자·템포, 리듬, 음색, 짧은 동기와 종지 방식을 정해 기록한다. 기존 `empire`(96 BPM)와 `roen`(80 BPM)은 [악보 코드](../../godot/alpha2/render_score.py)에서 실제 차이를 확인한다. 같은 국가의 의전·전투·패배에서는 동기를 남기고 악기 수나 속도·화성을 바꾼다.
4. 인물은 소속과 별개로 알아들을 수 있는 독창적인 짧은 리듬이나 음정 윤곽과 대표 음색을 정한다. 인물의 결정이 중심인 순간에 국가 테마의 한 성부를 교체하거나 빈 마디에 응답시킨다. 정체 공개 전의 암시나 새 설정은 기획 의도를 확인한다. 기존 곡을 모사하지 않는다.
5. 효과음은 동작의 준비·접촉·잔향을 분리한다. 예를 들어 군화는 첫 발 접지에 강세를 맞추고 후속 발의 간격·세기·좌우를 조금씩 달리한다. 발사와 착탄은 각 이벤트에 붙이고 차단·관통·격파는 화면 없이도 구별되게 한다. 무전과 중요한 신호가 겹치면 배경의 밀도나 레벨을 먼저 줄인다.

## 재현 가능한 렌더

[공식 저장소](https://github.com/zaffre001/synthdive)와 [설치 안내](https://github.com/zaffre001/synthdive/blob/main/INSTALL.md)를 참조한다. 기존 환경을 우선 사용한다. 새로 준비할 때는 게임 저장소 밖에서 Python 3.12 가상환경과 아래 고정 버전을 사용한다. 전체 악기 자료가 커서 디스크 여유를 확인한다.

```powershell
git clone https://github.com/zaffre001/synthdive.git
git -C synthdive checkout --detach 646085d287668636a51b1bff9b4af6686e0644ad
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install numpy==2.3.5 -e ./synthdive
.\.venv\Scripts\synthdive.exe sfx pickup --seed 7 -o output/check.wav
```

가상환경을 활성화한 뒤 게임 루트에서 변경한 종류만 렌더한다. 기존 WAV를 덮어쓰기 전에 사용자 수정 여부를 확인한다.

```powershell
python godot/alpha2/render_prologue.py
python godot/alpha2/render_score.py
node godot/alpha2/prepare.mjs
```

- [프롤로그 효과음](../../godot/alpha2/render_prologue.py)의 합성 레이어와 음악 렌더러의 악보를 원본으로 관리한다. 시드·템포·마디·음색·엔벌로프·출력 경로를 보존한다. CLI로 실험할 때는 `--score-out`으로 악보를 남기고 `synthdive render`로 재현한다.
- 기본은 SynthDive 순수 합성 48 kHz 스테레오 WAV다. 음악은 정확한 마디 길이로 자르고 잔향을 첫 마디로 이어 붙인다. 단발음은 여운이 끝나도록 길이를 확보한다.
- 렌더별 도구 커밋·악보·소스·라이선스와 표시 의무를 기록한다. CLI의 `attribution_required`를 확인하고 Python 직접 호출에서 필드가 없으면 실제 악기와 샘플 출처를 추적한다. 표시가 필요하면 원저작자·자료명·원문 링크·라이선스와 변경 사항을 배포 크레딧에 반영하고 권리가 불명확한 자료는 제외한다.

## 연결과 검수

- [음원 목록](../../art/audio/catalog.json)에 안정적인 ID와 경로를 연결한다. 기준 음량(`base`)과 Studio에서 조정한 dB 값(`db`)을 구분하고 기존 조정을 보존한다. 준비 단계와 실행 단계에 같은 보정을 두 번 더하지 않는다. 생성본 직접 수정은 피한다.
- 각 파일의 길이·채널·샘플레이트·피크·RMS·무음 여부와 루프 경계 차이(`boundary_delta`)를 검사한다. 반복 구간은 두 바퀴 이상 들어 클릭·박자 밀림·잔향 단절을 확인한다. 동시 재생 시에도 출력이 잘리지 않는지 확인한다.
- [Studio 음향](http://127.0.0.1:4179/studio/#audio)에서 단독 재생과 조절·저장·다시 열기를 확인한다. 준비 후 실제 게임에서 정상 속도, 빠른 넘김, 스킵, 재진입, 음소거를 비교한다. 같은 곡의 불필요한 재시작, 이전 장면의 예약음과 중복 루프를 정리한다. 오디오 실패가 전투 판정이나 대화 진행을 막지 않게 한다.
- 변경한 ID·장면·재생 시점·출처와 측정값을 인계한다. 자동 검사, 실제 청취, 화면 동기 확인을 구분하고 확인하지 못한 항목을 명시한다.

국가·인물 테마를 설계하거나 변주할 때 [테마별 단서와 장면별 변형](themes.md)을 확인한다. 프롤로그 음량 변경 후에는 godot/alpha2/check_mix.py로 48가지 조합을 확인한다.

## 전투곡

[용광로 제작 기록](../../art/audio/furnace/source.md)과 해당 context를 확인한다. Studio 후보와 게임 수록곡을 분리하고 변주 음원은 본곡과 디코딩 후 샘플 수를 맞춘다. 반복 경계와 실제 발사·착탄 믹스, 변주 진입 시 위상 오차를 따로 확인한다.
