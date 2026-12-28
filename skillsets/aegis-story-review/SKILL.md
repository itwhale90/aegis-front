---
name: aegis-story-review
description: 한국어 게임 대본의 구어체, 캐릭터 일관성, 감정과 전투 조건, 개선본의 누락과 스포일러를 검수한다.
---

# 원본과 개선본 감수

skillsets/aegis-story/SKILL.md의 공개 범위와 확정 기준을 따른다. 검토 요청에 원문을 변경하지 않는다.

첫 검토는 [초회 플레이 검수](../aegis-story/references/first-play.md)에 따라 화면에서 실제로 얻는 정보만 기록한다. 두 번째 검토에서 설정과 비교하고, 첫 검토에서 놓친 필수 단서와 의도적으로 남긴 의문을 따로 보고한다.

1. 원고, 게임, 개선안 세 출처를 구별한다. Alpha 2 기준 godot/alpha2/game/story/dialogue.ko.json의 lines[id]에서 speaker와 text를 읽고 story/drafts/prologue-v2.json의 lines[id] 문자열 및 notes[id]와 대조한다. 누락·추가·빈 값과 의도적으로 유지한 줄을 따로 센다. 무음 ID는 발화로 채우지 않는다.
2. story/guidelines/voices.json의 voices[speaker]로 청자별 높임과 호칭을 확인한다. 어미 반복, 번역투, 불필요한 대명사와 긴 문장은 후보로 표시한다. ‘한나’와 ‘후송 담당’처럼 실명과 직책 차이는 공개 의도를 확인할 때까지 치환하지 않는다.
3. 인물 이름을 가리고 읽은 뒤 다시 표시하고 관계 변화와 속마음을 검토한다. 화면에 보인 정보의 반복, 직전 질문을 들을 수 없는 화자의 반응, 너무 이른 정보 공개를 확인한다. 말투가 바뀌는 순간에는 촉발 사건을 찾는다.
4. 대사창 넘침과 실제 재생 시간은 화면에서 확인한다. 글자 수만으로 통과를 판정하지 않는다. 전투 장면은 skillsets/aegis-game-narrative/SKILL.md에 따라 이벤트 조건을 대조한다.
5. 결과는 ‘ID / 근거 / 영향 / 최소 수정안 / 미정 사항’으로 남긴다. 자동 검사, 낭독 판단, 실제 확인한 화면과 미실행 구간을 구분한다.
