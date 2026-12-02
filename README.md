# WWS2 · World War Simulator 2

브라우저에서 실행되는 세계 전쟁 시뮬레이션 (PC·모바일). 241개 지역 중 하나를 골라 외교·경제·군사로 세계를 이끕니다.

- 플레이: https://sigco3111.github.io/wws2-world-war/
- 시나리오: 현대 2026, 냉전 1962, 2차대전 1939, 1차대전 1914 (국경은 현대 지도 기반 근사)
- 모드: 일반(영토 50%), 도전(세계 정복), 관전(AI만), 시드 공유(URL 해시), 저장 슬롯 3개, 기록실·업적

## 빌드
```
npm install
node tools/build-data.mjs   # data_raw/ (World Bank) 필요
node build.mjs              # index.html 생성
```

## 라이선스
자체 코드는 MIT (LICENSE). 외부 자료의 라이선스는 CREDITS.md 참고.
