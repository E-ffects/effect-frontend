// 재분류에 고를 수 있는 증상 소분류 18종 (데이터셋 symptom_definition). 정보 부족·분류 불가는 증상이 아니라 제외한다
// /api/meta에는 아직 소분류 목록이 없어 여기에 둔다
export const SYMPTOMS = [
  { code: 'ELEC01', major: '전기적 불량', name: '오픈(단선)' },
  { code: 'ELEC02', major: '전기적 불량', name: '쇼트' },
  { code: 'ELEC03', major: '전기적 불량', name: '간헐 오픈(열·진동 후)' },
  { code: 'ELEC04', major: '전기적 불량', name: '임피던스 규격 이탈' },
  { code: 'ELEC05', major: '전기적 불량', name: '절연저항 저하·누설' },
  { code: 'SOLD01', major: '납땜·실장 불량', name: '납 젖음 불량' },
  { code: 'SOLD02', major: '납땜·실장 불량', name: '접합 계면 파단(블랙패드 의심)' },
  { code: 'SOLD03', major: '납땜·실장 불량', name: '패드 들뜸' },
  { code: 'STRC01', major: '구조·적층 불량', name: '리플로 후 블리스터' },
  { code: 'STRC02', major: '구조·적층 불량', name: '층간 박리(디라미네이션)' },
  { code: 'STRC03', major: '구조·적층 불량', name: '휨 규격 초과' },
  { code: 'STRC04', major: '구조·적층 불량', name: '홀·배럴 크랙' },
  { code: 'APPR01', major: '외관 불량', name: 'PSR 들뜸·박리' },
  { code: 'APPR02', major: '외관 불량', name: '동 노출·스크래치' },
  { code: 'APPR03', major: '외관 불량', name: '이물·오염·변색' },
  { code: 'DIM01', major: '치수·가공 불량', name: '외형 치수 이탈' },
  { code: 'DIM02', major: '치수·가공 불량', name: '홀 위치 편차·홀 막힘' },
  { code: 'MARK01', major: '식별·추적 불량', name: '라벨·Date code 불일치' },
]
