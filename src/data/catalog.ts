import source from '../../shared-data/trauma/catalog.json?raw'

// Load one JSON string through the lazy route. Do not have TypeScript or Vue
// infer/proxy the tens of thousands of individual records.
export type TraumaRow = readonly [code: string, en: string, zh: string, kind: string, zone: string]
interface TraumaCatalog {
  rows: readonly TraumaRow[]
  sites: Record<string, string>
  lookup: Record<string, Record<string, number[][]>>
  nodes: Record<string, string>
}

export const { rows, sites, lookup, nodes } = JSON.parse(source) as TraumaCatalog

export const attribution = '衛生福利部中央健康保險署 2026 年「2023 年版中文版 ICD-10-CM/PCS（正式版）」'
  + '，使用 CM 於 2026-08-27 更新的中譯資料（https://data.gov.tw/dataset/177507）。'
  + '此開放資料依政府資料開放授權條款（Open Government Data License）進行公眾釋出，'
  + '使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款第 1 版 https://data.gov.tw/license'

export const categories: Record<string, string> = {
  contusion: '挫傷', abrasion: '擦傷', laceration: '表淺撕裂傷', open: '未明示開放傷',
  puncture: '穿刺傷', bite: '開放性咬傷', foreign: '表淺異物傷', insect: '非毒性昆蟲咬傷',
  superficial_other: '其他表淺損傷', sprain: '關節或韌帶扭傷', strain: '肌肉或肌腱拉傷',
  fracture: '骨折', dislocation: '脫臼或半脫位', joint_other: '其他關節或韌帶損傷',
  muscle: '肌肉、筋膜或肌腱損傷', crush: '壓砸傷', amputation: '創傷性截斷或撕脫傷',
  nerve: '神經損傷', vascular: '血管損傷', eye: '眼及眼眶損傷', brain: '顱內損傷',
  spinal: '脊髓損傷', internal: '內臟或頸部深層損傷', burn: '燒傷', corrosion: '腐蝕傷',
  other: '其他或未明示損傷',
}

export const zones: Record<string, string> = {
  head: '頭部', neck: '頸部', chest: '胸部', abdopelvis: '腹部、下背、骨盆及外生殖器',
  pelvis_fracture: '骨盆及骶尾骨骨折', shoulder: '肩及上臂', forearm: '肘及前臂',
  hand: '腕、手及手指', thigh: '髖及大腿', lowerleg: '膝及小腿', foot: '踝、足及腳趾',
  headneck: '頭頸部燒傷或腐蝕傷', upperlimb: '肩及上肢（腕手除外）', lowerlimb: '下肢（踝足除外）',
  torso_burn: '軀幹燒傷或腐蝕傷', internal_burn: '呼吸道及內部器官', general: '多處、未明示部位或面積',
}

// Reviewed against both 2026-08-27 names. Keep the published wording intact
// and surface material discrepancies rather than choosing one translation.
const discrepancy: Record<string, string[]> = {
  異物: ['S30.851S', 'S31.33XS'],
  骨折移位: ['S12.191K', 'S12.191S', 'S62.015K', 'S72.122S'],
  骨折癒合: [
    'S42.112G', 'S42.392P', 'S72.325R', 'S79.112D', 'S79.112G', 'S79.119D', 'S79.119G', 'S92.599D',
  ],
}
const warnings = new Map(Object.entries(discrepancy).flatMap(([subject, codes]) =>
  codes.map(code => [code, '中英文對' + subject + '的描述不一致'] as const)))

export function cautionReason(code: string): string {
  return warnings.get(code) ?? ''
}

export function caution(code: string): boolean {
  return warnings.has(code)
}

/** Null = not answered yet. Never substitute an adjacent site or an unspecified wound. */
export function quickMatches(site: string, kind: string, foreign: boolean | null, nail: boolean | null) {
  const available = lookup[site]?.[kind] ?? []
  const variants = available.map(group => {
    const en = rows[group[0]][1]
    return { group, foreign: en.includes('with foreign body'), nail: en.includes('with damage to nail') }
  })
  const askForeign = variants.some(v => v.foreign) && variants.some(v => !v.foreign)
  const askNail = variants.some(v => v.nail) && variants.some(v => !v.nail)
  const groups = variants
    .filter(v => (!askForeign || foreign === null || v.foreign === foreign)
      && (!askNail || nail === null || v.nail === nail))
    .map(v => v.group)
  return { askForeign, askNail, groups }
}
