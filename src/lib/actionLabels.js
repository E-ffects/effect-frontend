// 대책(시정조치)의 구분·유형·상태: 코드 → 한국어 이름과 한 줄 설명. 알림 및 재발 관리, 대시보드 추이가 함께 쓴다
// 대책 = 원인이 확정된 뒤 같은 불량이 다시 나오지 않도록 현장에서 실제로 고친 일

export const ACTION_ROLE = { OCCURRENCE: '발생 대책', ESCAPE: '유출 대책', PREVENTION: '예방 대책', HORIZONTAL: '수평 전개' }
export const ACTION_ROLE_HELP = {
  OCCURRENCE: '불량이 생기지 않도록 공정·설비를 고칩니다',
  ESCAPE: '검사에서 못 걸러낸 것을 걸러내도록 보완합니다',
  PREVENTION: 'FMEA 같은 관리 기준·체계를 바꿉니다',
  HORIZONTAL: '같은 설비·라인 전체로 확대 적용합니다',
}

export const ACTION_CATEGORY = { INSPECTION: '검사 강화', PROCESS_EQUIPMENT: '설비 개선', PROCESS_LOCAL: '공정 조건', SYSTEM: '시스템·기준', SUPPLIER_SCAR: '공급사 시정' }

export const ACTION_STATUS = { IMPLEMENTING: '시행 중', MONITORING: '효과 확인 중', EFFECTIVE: '효과있음', NOT_EFFECTIVE: '효과없음' }
export const ACTION_STATUS_HELP = {
  IMPLEMENTING: '대책을 현장에 적용하는 중입니다',
  MONITORING: '시행했고, 같은 불량이 다시 들어오는지 지켜보는 중입니다',
  EFFECTIVE: '시행 후 같은 불량이 다시 나오지 않았습니다',
  NOT_EFFECTIVE: '시행 후에도 같은 불량이 다시 나왔습니다',
}
export const ACTION_STATUS_TONE = { IMPLEMENTING: 'gray', MONITORING: 'blue', EFFECTIVE: 'green', NOT_EFFECTIVE: 'red' }
