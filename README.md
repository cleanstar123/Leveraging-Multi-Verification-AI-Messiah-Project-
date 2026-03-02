# Messiah - Multi-AI Verification System

두 AI(OpenAI, Anthropic)의 답변을 웹 검색 기반으로 팩트체크하여 더 정확한 답변을 선택하는 시스템입니다.

## 시스템 흐름

```
사용자 질문
    │
    ▼
┌──────────────────┐
│ 질문 분류         │  ← GPT-4o-mini
│ (classifier.js)  │
└────┬─────────┬───┘
     │         │
 realtime   general
     │         │
     ▼         ▼
┌─────────┐ ┌─────────────┐
│ 웹 검색  │ │ 직접 질의    │
│ + RAG   │ │ (검색 없음)  │
└────┬────┘ └──────┬──────┘
     │             │
     ▼             ▼
  OpenAI + Anthropic 동시 응답
          │
          ▼
┌──────────────────────────┐
│ 팩트체크 비교 (comparator)│  ← GPT-4o + Tavily 검색
│                          │
│ 1. 사실적 주장 추출       │
│ 2. 검색 결과와 크로스체크  │
│ 3. 할루시네이션 탐지       │
│ 4. 4개 기준 채점          │
│ 5. 승자 선택              │
└────────────┬─────────────┘
             │
             ▼
      최종 답변 반환
```

## 질문 분류 기준

| 유형 | 설명 | 예시 |
|------|------|------|
| `realtime` | 검색이 필요한 최신 정보 | 기업 실적, 출시일, 뉴스, 수치/통계 |
| `general` | 검색 없이 답변 가능한 지식 | 개념 설명, 알고리즘, 프로그래밍 이론 |

## 평가 기준 (각 1~10점)

| 항목 | 설명 |
|------|------|
| 정확성 | 검색 결과와 대조한 사실 일치도 |
| 완성도 | 질문에 대한 답변의 충분함 |
| 실용성 | 실제 활용 가능한 정보인지 |
| 가독성 | 문장 구성과 포맷 |

## 프로젝트 구조

```
src/
├── index.js                  # 진입점
├── ai/
│   ├── classifier.js         # 질문 유형 분류 (realtime/general)
│   ├── orchestrator.js       # 메인 오케스트레이터
│   ├── ragOrchestrator.js    # RAG 기반 질의 (검색 + AI)
│   ├── comparator.js         # 팩트체크 비교 판정
│   ├── openai.js             # OpenAI API 래퍼
│   └── anthropic.js          # Anthropic API 래퍼
└── search/
    └── webSearch.js          # Tavily 웹 검색
```

## 설치 및 실행

```bash
npm install
```

`.env` 파일에 API 키 설정:

```
OPENAI_API_KEY=your-key
ANTHROPIC_API_KEY=your-key
TAVILY_API_KEY=your-key
```

실행:

```bash
node src/index.js
```

## 사용 기술

| 패키지 | 용도 |
|--------|------|
| `openai` | GPT-4o / GPT-4o-mini API |
| `@anthropic-ai/sdk` | Claude Sonnet 4 API |
| `@tavily/core` | 웹 검색 API |
| `dotenv` | 환경 변수 관리 |

## 자동 커밋

Windows 작업 스케줄러를 통해 30분마다 변경사항이 있을 경우 자동 커밋/push됩니다.

```bash
# 작업 확인
schtasks /query /tn MessiahAutoCommit

# 작업 삭제
schtasks /delete /tn MessiahAutoCommit /f

# 수동 실행
scripts\auto-commit.bat
```
