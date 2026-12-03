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

// 효과 검증 지표(effectiveness_check.metric)의 공정 파라미터 영문 컬럼명 → 한글 이름(+단위)
export const PROCESS_PARAM_LABELS = {
  desmear_rate_mg_cm2: '디스미어 제거량(mg/cm²)',
  cooling_rate_c_min: '적층 냉각 속도(°C/min)',
  cure_temp_c: '솔더마스크 경화 온도(°C)',
  current_density_asd: '도금 전류 밀도(ASD)',
  line_width_dev_um: '회로 선폭 편차(μm)',
  ni_bath_mto: '니켈 도금욕 수명(MTO)',
  outline_dev_um: '외형 치수 편차(μm)',
  oxide_weight_g_m2: '흑화 피막 중량(g/m²)',
  rinse_conductivity_us_cm: '수세수 전도도(μS/cm)',
  seal_bar_temp_c: '포장 실링 온도(°C)',
  spindle_load_pct: '드릴 스핀들 부하(%)',
  spray_pressure_bar: '에칭 분사 압력(bar)',
  exposure_mj_cm2: '노광 에너지(mJ/cm²)',
  conveyor_m_min: '컨베이어 속도(m/min)',
  aoi_defects_per_panel: 'AOI 패널당 결함 수',
  bath_temp_c: '산화 처리조 온도(°C)',
  press_peak_temp_c: '적층 최고 온도(°C)',
  press_pressure_kgf_cm2: '적층 압력(kgf/cm²)',
  registration_offset_um: '층간 정합 오차(μm)',
  hit_count_per_bit: '드릴 비트 타수(hits)',
  hole_position_um: '홀 위치 오차(μm)',
  eless_cu_um: '무전해 동도금 두께(μm)',
  bath_cu_g_l: '도금욕 구리 농도(g/L)',
  aoi_sensitivity_level: 'AOI 검사 민감도',
  sm_thickness_um: '솔더마스크 두께(μm)',
  ni_thickness_um: '니켈 도금 두께(μm)',
  au_thickness_um: '금 도금 두께(μm)',
  osp_thickness_um: 'OSP 피막 두께(μm)',
  sn_thickness_um: '주석 도금 두께(μm)',
  bake_hours: '포장 전 베이킹 시간(h)',
}

const PARAM_CODE_RE = new RegExp(`\\b(${Object.keys(PROCESS_PARAM_LABELS).join('|')})\\b`, 'g')

export function formatMetricLabel(metric) {
  if (!metric) return '—'
  return String(metric).replace(PARAM_CODE_RE, (code) => PROCESS_PARAM_LABELS[code] || code)
}
