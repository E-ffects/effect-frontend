# E!ffect Frontend

PCB 반품(RMA) 분석 서비스 E!ffect의 웹 화면입니다. 고객대응관리자는 반품을 접수하고 고객에게 회신하며, 품질관리자는 AI 에이전트가 찾은 원인 후보를 확인해 판정합니다.

**서비스 주소: https://u1-2.skala-us.com** (캠퍼스 네트워크에서만 접속됩니다)

### 시연 계정

| 역할 | 아이디 | 비밀번호 | 로그인 후 첫 화면 |
|---|---|---|---|
| 품질관리자 (QA) | `qa_good` | `Qa_good123!` | 품질 대시보드 |
| 고객대응관리자 (CS) | `cs_good` | `Cs_good123!` | 고객대응 대시보드 |

로그인한 계정의 역할에 따라 메뉴와 첫 화면이 달라집니다.

## 화면

| 역할 | 경로 | 화면 |
|---|---|---|
| 고객대응관리자 | `/cs/dashboard` | 접수·회신 현황, KPI |
| | `/cs/intake` | 반품 접수 (고객 메일 `.eml`을 올리면 항목 자동 채움 → 분석 시작) |
| 품질관리자 | `/quality/dashboard` | 불량 추이, 반복 불량, 품질 조치 우선순위 |
| | `/quality/approvals` | 원인 판정 (L3 승인, L1·L2 확인) |
| | `/quality/patterns` | 불량 패턴과 주요 원인 |
| | `/quality/recurrence` | 알림, 재발·대책 효과 관리 |
| | `/quality/reports` | AI 보고서 생성·검토·PDF |
| 공통 | `/rmas`, `/rmas/:id/case` | RMA 조회, 케이스 (에이전트 7단계 진행, 원인 후보, 유사 사례, 회신) |
| | `/m` | 모바일 화면 |

오른쪽 아래 버튼으로 여는 AI 어시스턴트는 모든 화면에서 쓸 수 있습니다. 역할에 맞지 않는 경로로 들어가면 권한 없음(403) 화면이 나옵니다.

## 배포 구성

AWS EKS(네임스페이스 `u1-2`)에서 돌아갑니다. 브라우저는 주소 하나만 알면 되고, 경로에 따라 Ingress가 나눠 보냅니다.

```
브라우저 ─▶ https://u1-2.skala-us.com (Ingress)
              ├─ /      ─▶ frontend (nginx, 이 저장소)
              └─ /api   ─▶ backend (Spring) ─▶ AI 서버 (FastAPI·LangGraph)
```

- 화면은 서버 주소를 코드에 적지 않고 같은 도메인의 `/api`로만 요청합니다. 화면이 AI 서버를 직접 부르지 않습니다.
- frontend 컨테이너는 Vue 빌드 결과를 nginx가 80번 포트로 서빙합니다(`Dockerfile`, `nginx.conf`). 화면 경로는 모두 `index.html`로 돌려 새로고침해도 화면이 유지됩니다.
- 매니페스트는 [E-ffects/effect-deployment](https://github.com/E-ffects/effect-deployment)의 `k8s/`에 있습니다.

## 배포 방법

`main`에 머지하면 GitHub Actions(`.github/workflows/deploy.yml`)가 자동으로 배포합니다. 보통 1분 안팎에 끝납니다.

1. Docker 이미지를 빌드해 ECR에 `frontend-<커밋 해시>` 태그로 올립니다.
2. `effect-deployment`의 `k8s/kustomization.yaml` 이미지 태그를 그 커밋으로 바꿉니다.
3. `kubectl apply -k`로 EKS에 반영하고, 새 frontend 파드가 뜰 때까지 기다립니다(`rollout status`).

- **배포 확인:** 저장소의 Actions 탭에서 Deploy 실행 결과를 보거나, `effect-deployment`의 `newTag: frontend-…`가 머지 커밋과 같은지 봅니다.
- **되돌리기:** 문제가 생긴 PR을 revert해 `main`에 머지하면 이전 화면으로 다시 배포됩니다.
- `main`에 머지하는 순간 운영 화면이 바뀌므로, 작업은 브랜치에서 하고 PR로 올립니다.

## API 연결 규칙

모든 호출은 `src/lib/api.js` 한곳에서 처리합니다.

- **응답:** Spring 공통 형식 `{code, message, content}`에서 `content`만 꺼냅니다.
- **오류:** `message`를 화면 문구로 씁니다. 백엔드가 응답하지 않으면 nginx가 "서버에 연결할 수 없습니다"를 JSON으로 돌려줍니다.
- **인증:** 로그인 토큰을 `Authorization: Bearer` 헤더로 보냅니다. 401이 오면 한 번 재발급(`/api/auth/reissue`)하고 다시 보내며, 그래도 401이면 로그인 화면으로 이동합니다.
- **AI 일시 불가:** 503이 오면 화면 위에 AI 상태 안내를 띄웁니다.

## 개발

```bash
npm ci
npm run dev:mock   # 백엔드 없이 목업 API로 실행 (아이디에 cs가 들어가면 고객대응관리자)
npm run dev        # 로컬 Spring(:8000)에 연결. 다른 주소는 API_TARGET=... 으로 지정
npm run build      # dist/ 생성
```

```
src/
  views/          화면 (mobile/ 은 /m 아래 모바일 화면)
  components/     공용 컴포넌트 (case/ 케이스 화면, charts/ 차트, ui/ 기본 요소)
  lib/api.js      API 호출 (인증·오류 처리)
  mock/           목업 API와 샘플 데이터
  router.js       경로와 역할별 접근
public/pcb3d/     케이스 화면 PCB 3D 모델(.glb)과 적층 정보
```

기술: Vue 3, Vite 6, Tailwind CSS v4, vue-router, lucide-vue-next, three.js(PCB 3D), html2pdf.js(보고서 PDF)
