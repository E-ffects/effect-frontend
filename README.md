# E!ffect Frontend

PCB 반품(RMA) 분석 서비스 E!ffect의 웹 화면입니다. 고객대응관리자는 반품을 접수하고 고객에게 회신하며, 품질관리자는 AI 에이전트가 찾은 원인 후보를 확인해 판정합니다.

```bash
npm ci
npm run dev:mock   # 백엔드 없이 바로 화면 보기 → http://localhost:5173
```

목업 모드에서는 아이디에 `cs`가 들어가면 고객대응관리자, 그 밖은 품질관리자로 로그인됩니다(비밀번호 아무거나).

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
| | `/m/*` | 모바일 화면 |

오른쪽 아래 버튼으로 여는 AI 어시스턴트는 모든 화면에서 씁니다. 역할에 맞지 않는 경로는 `/error?code=403`으로 보냅니다(`src/router.js`).

## 실행

| 명령 | 용도 |
|---|---|
| `npm run dev:mock` | 목업 API(`src/mock`)로 실행. 백엔드 불필요 |
| `npm run dev` | 실제 백엔드에 연결. `/api` → `http://127.0.0.1:8000` (`API_TARGET`으로 변경) |
| `npm run build` | `dist/` 생성 |

실제 연결은 Spring(8000)이 먼저 떠 있어야 합니다. AI 서버는 Spring이 부르므로 화면이 직접 연결하지 않습니다.

## 구조

```
src/
  views/          화면 (mobile/ 은 /m 아래 모바일 화면)
  components/     공용 컴포넌트 (case/ 케이스 화면, charts/ 차트, ui/ 기본 요소)
  lib/api.js      API 호출 (인증·오류 처리 한곳)
  lib/state.js    로그인 상태
  mock/           목업 API와 샘플 데이터
  router.js       경로와 역할별 접근
public/pcb3d/     케이스 화면 PCB 3D 모델(.glb)과 적층 정보
```

## API 연결

모든 요청은 같은 도메인의 `/api` 상대경로로 갑니다(`src/lib/api.js`). 서버 주소를 코드에 적지 않으므로 개발에서는 Vite 프록시가, 배포에서는 nginx가 `/api`를 백엔드로 넘깁니다.

- **응답:** Spring 공통 형식 `{code, message, content}`에서 `content`만 꺼내 돌려줍니다.
- **오류:** `message`를 화면 문구로 씁니다. JSON이 아닌 응답이면 상태 코드별 기본 문구를 씁니다.
- **인증:** 로그인 토큰을 `Authorization: Bearer` 헤더로 보냅니다. 401이 오면 `/auth/reissue`로 한 번 재발급하고 같은 요청을 다시 보내며, 그래도 401이면 로그인 화면으로 이동합니다.
- **AI 일시 불가:** 503이 오면 화면에 AI 상태 배너를 띄웁니다.

## 배포

`main`에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가 바로 배포합니다.

1. Docker 이미지 빌드: Vue 빌드 결과를 nginx가 80번 포트로 서빙합니다(`Dockerfile`, `nginx.conf`).
2. ECR에 `frontend-<커밋 해시>` 태그로 올립니다.
3. `E-ffects/effect-deployment`의 이미지 태그를 바꿔 EKS에 반영합니다.

nginx는 화면 경로를 모두 `index.html`로 돌려 새로고침해도 화면이 유지되고, `/api`는 백엔드로 넘깁니다.

## 기술

Vue 3, Vite 6, Tailwind CSS v4, vue-router, lucide-vue-next, three.js(PCB 3D), html2pdf.js(보고서 PDF)
