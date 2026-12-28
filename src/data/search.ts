import { lookup, rows, sites, type TraumaRow } from './catalog'

export type Facet = 'side' | 'phase' | 'degree' | 'fractureStatus' | 'displacement' | 'healing'
export type TraumaFilters = Partial<Record<Facet | 'query' | 'kind' | 'zone' | 'prefix', string>>

export const facetLabels: Record<Facet, Record<string, string>> = {
  side: { right: '右側', left: '左側', bilateral: '雙側', unspecified: '明示側別不詳', unmarked: '未標側別' },
  phase: { initial: '初期照護', subsequent: '後續照護', sequela: '後遺症', none: '未分階段' },
  degree: { '1': '一度', '2': '二度', '3': '三度', unspecified: '程度未明示', other: '其他或面積分類' },
  fractureStatus: { closed: '閉鎖性', open: '開放性', unmarked: '未標開放或閉鎖' },
  displacement: { displaced: '移位性', nondisplaced: '非移位性', unmarked: '未標移位情況' },
  healing: { routine: '正常癒合', delayed: '延遲癒合', nonunion: '未癒合', malunion: '癒合不良', unmarked: '未標癒合情況' },
}

export function inZone([code, , , kind, region]: TraumaRow, zone: string): boolean {
  if (!zone || zone === region) return true
  if (kind !== 'fracture') return false
  // Auxiliary entry points overlap the official code regions. Retain the
  // original forearm / lower leg / abdomen routes as well.
  if (zone === 'pelvis_fracture') return /^S32\.[1-68]/.test(code)
  if (zone === 'hand') return /^S(52\.[56]|59\.[02])/.test(code)
  if (zone === 'foot') return /^S82\.(5|6|84|85)/.test(code)
  return false
}

const burnRegions: Record<string, string> = {
  head: 'headneck', neck: 'headneck', chest: 'torso_burn', abdopelvis: 'torso_burn',
  shoulder: 'upperlimb', forearm: 'upperlimb', thigh: 'lowerlimb', lowerleg: 'lowerlimb',
}

/** The map specifies a starting region, not a definitive anatomical diagnosis. */
export function zoneForSite(site: string, kind: string): string {
  const matches = Object.values(lookup[site] ?? {}).find(groups => groups.length)
  if (!matches) return ''
  const region = rows[matches[0][0]][4]
  let zone = region
  if (kind === 'burn' || kind === 'corrosion') {
    // T26 covers the eyelid, T28.0/T28.5 cover the mouth. T20 excludes both.
    if (site.endsWith('_eyelid')) zone = 'head'
    else if (site === 'oral_cavity') zone = 'internal_burn'
    else zone = burnRegions[region] ?? region
  }
  return !kind || rows.some(row => row[3] === kind && inZone(row, zone)) ? zone : ''
}

type Facets = Readonly<Record<Facet, string>>
const cache = new Map<string, Facets>()
const facetKeys = Object.keys(facetLabels) as Facet[]

// Some bilingual names spell out "未明示側性" while English only names an
// unspecified bone or joint. "Unspecified fracture" alone says nothing about side.
const unspecifiedSide = new Set(rows.filter(([, , zh]) => /未明示側|未指定側|側性未/.test(zh)).map(([, en]) => en))
function sideOf(en: string): string {
  const explicit = en.match(/\b(bilateral|left|right)\b/i)
  if (explicit) return explicit[1].toLowerCase()
  if (unspecifiedSide.has(en) || /unspecified (?:side|laterality|arm|leg|hand|foot|ear|eye|wrist|elbow|knee|ankle|shoulder|hip|finger|toe)\b/i.test(en)) {
    return 'unspecified'
  }
  return 'unmarked'
}

// Derive stages from the official name. Fracture suffixes vary by type and
// healing and cannot be treated as a universal A / D / S switch.
export function facetsOf(en: string): Facets {
  const known = cache.get(en)
  if (known) return known
  const facets = {
    side: sideOf(en),
    phase: en.includes('initial encounter') ? 'initial'
      : en.includes('subsequent encounter') ? 'subsequent' : en.includes('sequela') ? 'sequela' : 'none',
    // T31/T32 describe affected surface area, even when a range mentions third-degree burns.
    degree: en.includes('body surface') ? 'other'
      : en.includes('first degree') ? '1' : en.includes('second degree') ? '2'
      : en.includes('third degree') ? '3' : en.includes('unspecified degree') ? 'unspecified' : 'other',
    fractureStatus: en.includes('closed fracture') ? 'closed' : en.includes('open fracture') ? 'open' : 'unmarked',
    displacement: en.match(/\b(nondisplaced|displaced)\b/i)?.[1].toLowerCase() ?? 'unmarked',
    healing: en.includes('routine healing') ? 'routine' : en.includes('delayed healing') ? 'delayed'
      : en.includes('nonunion') ? 'nonunion' : en.includes('malunion') ? 'malunion' : 'unmarked',
  }
  cache.set(en, facets)
  return facets
}

function buildIndex() {
  // Also accept the short labels from the body map, e.g. 右手腕 for 右側腕部.
  const aliases = new Map<number, string>()
  for (const [site, kinds] of Object.entries(lookup)) {
    for (const groups of Object.values(kinds)) {
      for (const group of groups) for (const index of group) aliases.set(index, sites[site])
    }
  }
  return rows.map(([, en, zh], i) => `${en} ${zh} ${aliases.get(i) ?? ''}`.toLowerCase())
}

let index: string[] | undefined

/** Return indices in stable official order. Empty strings mean no restriction. */
export function searchTrauma(filters: TraumaFilters): number[] {
  const words = filters.query?.toLowerCase().trim().split(/\s+/).filter(Boolean) ?? []
  const codeTerms: string[] = []
  const nameTerms: string[] = []
  for (const word of words) {
    if (/^[st]\d[\da-z.]*$/.test(word)) codeTerms.push(word.replace(/\./g, '').toUpperCase())
    else nameTerms.push(word)
  }
  if (nameTerms.length) index ??= buildIndex()
  const active = facetKeys.filter(key => filters[key])
  const results: number[] = []
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (filters.kind && filters.kind !== row[3]) continue
    if (filters.zone && !inZone(row, filters.zone)) continue
    if (filters.prefix && !row[0].startsWith(filters.prefix)) continue
    if (codeTerms.length && !codeTerms.every(term => row[0].replace('.', '').startsWith(term))) continue
    if (nameTerms.length && !nameTerms.every(term => index![i].includes(term))) continue
    if (active.length) {
      const facets = facetsOf(row[1])
      if (!active.every(key => facets[key] === filters[key])) continue
    }
    results.push(i)
  }
  return results
}
