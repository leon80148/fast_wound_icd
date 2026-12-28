import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { categories, caution, cautionReason, lookup, nodes, quickMatches, rows, sites, zones } from '../../src/data/catalog'
import { facetsOf, inZone, searchTrauma, zoneForSite, type TraumaFilters } from '../../src/data/search'

function codes(filters: TraumaFilters) {
  return searchTrauma(filters).map(i => rows[i][0])
}

function quickCodes(site: string, kind: string, foreign: boolean | null = null, nail: boolean | null = null) {
  return quickMatches(site, kind, foreign, nail).groups.flat().map(i => rows[i][0])
}

describe('NHI 2023 injury catalog (2026-08-27)', () => {
  it('preserves the exact bilingual USE=1 rows independently extracted from the official CSV', () => {
    const canonical = JSON.stringify(rows.map(row => row.slice(0, 3)))
    expect(createHash('sha256').update(canonical).digest('hex'))
      .toBe('bd2a7b3be7f81e4b60f93ae4bb0b35c9aeeb5a98b68635e15749a04d5a95ab73')
    expect(rows).toHaveLength(33513)
    expect(rows.filter(([code]) => code.startsWith('S'))).toHaveLength(30917)
    expect(new Set(rows.map(([code]) => code)).size).toBe(rows.length)
    expect(Object.keys(nodes)).toHaveLength(9750)
    expect(Object.keys(categories)).toHaveLength(26)
    expect(Object.keys(zones)).toHaveLength(17)
    expect(rows.every(([code, , , kind, zone]) => !nodes[code] && categories[kind] && zones[zone])).toBe(true)
    expect(new Set(rows.map(row => row[3]))).toEqual(new Set(Object.keys(categories)))
  })

  it('keeps all 757 approved groups distinct and resolvable without guessing a suffix or location', () => {
    const seen = new Set<number>()
    const broken: string[] = []
    expect(Object.keys(sites)).toHaveLength(70)
    expect(Object.keys(lookup)).toEqual(Object.keys(sites))
    for (const [site, types] of Object.entries(lookup)) {
      const region = zoneForSite(site, '')
      expect(Object.keys(types)).toHaveLength(8)
      for (const [kind, groups] of Object.entries(types)) {
        for (const triple of groups) {
          const [code, name] = rows[triple[0]]
          const fb = name.includes('with foreign body')
          const nail = name.includes('with damage to nail')
          const result = quickMatches(site, kind, fb, nail)
          if (result.groups.length !== 1 || result.groups[0] !== triple || triple.length !== 3) broken.push(code)
          triple.forEach((index, i) => {
            const [id, en, , category, zone] = rows[index]
            const stage = ['initial encounter', 'subsequent encounter', 'sequela'][i]
            const side = site.match(/^(right|left)_/)?.[1]
            if (seen.has(index) || category !== kind || zone !== region || (side && !en.includes(side))
                || id !== code.slice(0, -1) + 'ADS'[i] || en !== name.replace(/initial encounter$/, stage)) {
              broken.push(id)
            }
            seen.add(index)
          })
        }
      }
    }
    expect(broken).toEqual([])
    expect(seen.size).toBe(757 * 3)
  })

  it('surfaces reviewed translation discrepancies while keeping both official descriptions', () => {
    expect(rows.filter(([code]) => caution(code))).toHaveLength(14)
    expect(cautionReason('S31.33XS')).toContain('異物')
    expect(cautionReason('S30.851S')).toContain('異物')
    expect(cautionReason('S72.122S')).toContain('移位')
    expect(cautionReason('S79.112D')).toContain('癒合')
    expect(cautionReason('S61.210A')).toBe('')
    const [i] = searchTrauma({ query: 'S72.122S' })
    expect(rows[i][1]).toMatch(/^Displaced /)
    expect(rows[i][2]).toContain('非移位性')
  })
})

describe('quick injury lookup', () => {
  it('distinguishes patient side, handles X placeholders and does not substitute an unavailable site', () => {
    expect(quickCodes('right_wrist', 'contusion')).toEqual(['S60.211A', 'S60.211D', 'S60.211S'])
    expect(quickCodes('left_wrist', 'contusion')).toEqual(['S60.212A', 'S60.212D', 'S60.212S'])
    expect(quickCodes('scalp', 'contusion')).toEqual(['S00.03XA', 'S00.03XD', 'S00.03XS'])
    expect(quickCodes('right_upper_abdomen', 'contusion')).toEqual([])
    expect(quickCodes('wrong_site', 'abrasion')).toEqual([])
    expect(quickCodes('right_wrist', 'fracture')).toEqual([])
  })

  it('keeps unanswered finger questions open and resolves all four variants explicitly', () => {
    const site = 'right_index_finger'
    const kind = 'laceration'
    expect(quickMatches(site, kind, null, null)).toMatchObject({ askForeign: true, askNail: true })
    expect(quickCodes(site, kind)).toHaveLength(12)
    expect(quickCodes(site, kind, false)).toHaveLength(6)
    expect(quickCodes(site, kind, false, false)).toEqual(['S61.210A', 'S61.210D', 'S61.210S'])
    expect(quickCodes(site, kind, true, false)[0]).toBe('S61.220A')
    expect(quickCodes(site, kind, false, true)[0]).toBe('S61.310A')
    expect(quickCodes(site, kind, true, true)[0]).toBe('S61.320A')
    expect(quickMatches('left_great_toe', 'contusion', null, null)).toMatchObject({ askForeign: false, askNail: true })
  })

  it('limits torso quick wounds to nonpenetrating records and does not include deep organ injuries', () => {
    const matches = quickMatches('right_front_torso', 'laceration', null, null)
    expect(matches.groups).toHaveLength(2)
    expect(matches.groups.flat().every(i => rows[i][1].includes('without penetration into thoracic cavity'))).toBe(true)
    expect(quickCodes('neck', 'laceration').every(code => code.startsWith('S11.8'))).toBe(true)
  })
})

describe('detailed trauma filters', () => {
  it('matches bilingual terms, short site labels, case-insensitive codes, and complete names only', () => {
    expect(codes({ query: '  s61210a ' })).toEqual(['S61.210A'])
    expect(codes({ query: 'S52.501 右側 RadiUS' })).toHaveLength(16)
    expect(codes({ query: '右手腕 挫傷' })).toEqual(['S60.211A', 'S60.211D', 'S60.211S'])
    expect(codes({ query: '左手腕 挫傷', side: 'right' })).toEqual([])
    expect(codes({ query: 'S52.501' })).not.toContain('S52.501')
    expect(nodes['S52.501']).toContain('右側')
    expect(searchTrauma({ query: '  ' })).toHaveLength(rows.length)
  })

  it('filters fracture phases and healing status by the official description', () => {
    const f = { kind: 'fracture', zone: 'hand', prefix: 'S52.501', side: 'right' }
    expect(codes({ ...f, phase: 'initial' })).toEqual(['S52.501A', 'S52.501B', 'S52.501C'])
    expect(codes({ ...f, phase: 'initial', fractureStatus: 'open' })).toEqual(['S52.501B', 'S52.501C'])
    expect(codes({ ...f, phase: 'subsequent', fractureStatus: 'closed', healing: 'delayed' })).toEqual(['S52.501G'])
    expect(codes({ ...f, fractureStatus: 'open', healing: 'nonunion' })).toEqual(['S52.501M', 'S52.501N'])
    expect(codes({ ...f, healing: 'malunion' })).toEqual(['S52.501P', 'S52.501Q', 'S52.501R'])
    expect(codes({ ...f, phase: 'sequela', fractureStatus: 'closed' })).toEqual([])
    expect(codes({ ...f, phase: 'sequela', fractureStatus: 'unmarked' })).toEqual(['S52.501S'])
  })

  it('supports auxiliary fracture regions and excludes unrelated prefixes', () => {
    expect(codes({ zone: 'pelvis_fracture', prefix: 'S32.4' })).toContain('S32.401A')
    expect(codes({ zone: 'pelvis_fracture', prefix: 'S32.0' })).toEqual([])
    expect(codes({ zone: 'foot', prefix: 'S82.84', displacement: 'displaced' })).toContain('S82.841A')
    expect(codes({ zone: 'foot', prefix: 'S82.84', displacement: 'nondisplaced' })).not.toContain('S82.841A')
    const [i] = searchTrauma({ query: 'S59.201A', kind: 'fracture' })
    expect(inZone(rows[i], 'forearm')).toBe(true)
    expect(inZone(rows[i], 'hand')).toBe(true)
    expect(codes({ kind: 'crush', query: 'S28.0XXA' })).toEqual(['S28.0XXA'])
    expect(codes({ kind: 'vascular', query: 'S09.0XXA' })).toEqual(['S09.0XXA'])
  })

  it('keeps unspecified side, unmarked, bilateral, degrees and no-stage codes distinct', () => {
    const facets = (code: string) => facetsOf(rows[searchTrauma({ query: code })[0]][1])
    expect(facets('S52.501A').side).toBe('right')
    expect(facets('S52.509A').side).toBe('unspecified')
    expect(facets('S00.03XA').side).toBe('unmarked')
    expect(facets('S03.03XA').side).toBe('bilateral')
    expect(facets('T31.0')).toMatchObject({ degree: 'other', phase: 'none' })
    expect(codes({ kind: 'burn', degree: '2', phase: 'initial', query: 'T23.201' })).toEqual(['T23.201A'])
    expect(codes({ kind: 'corrosion', degree: '2', prefix: 'T22.6' })).toContain('T22.60XA')
  })

  it('keeps every T31/T32 area range separate from site-specific third-degree injuries', () => {
    const area = rows.filter(([code]) => /^T3[12]\./.test(code))
    expect(area).toHaveLength(110)
    expect(area.every(([, en]) => facetsOf(en).degree === 'other')).toBe(true)
    expect(codes({ kind: 'burn', degree: 'other' })).toContain('T31.10')
    expect(codes({ kind: 'corrosion', degree: 'other' })).toContain('T32.10')
    expect(codes({ kind: 'burn', degree: '3', prefix: 'T23' })).toContain('T23.301A')
  })

  it('maps the selected location to a compatible starting region only', () => {
    expect(zoneForSite('right_wrist', 'fracture')).toBe('hand')
    expect(zoneForSite('right_ankle', 'fracture')).toBe('foot')
    expect(zoneForSite('right_knee', 'brain')).toBe('')
    expect(zoneForSite('', 'fracture')).toBe('')
    expect(zoneForSite('left_cheek', 'burn')).toBe('headneck')
    expect(zoneForSite('neck', 'burn')).toBe('headneck')
    expect(zoneForSite('right_eyelid', 'burn')).toBe('head')
    expect(zoneForSite('oral_cavity', 'burn')).toBe('internal_burn')
    expect(zoneForSite('right_forearm', 'burn')).toBe('upperlimb')
    expect(zoneForSite('left_upper_abdomen', 'corrosion')).toBe('torso_burn')
    expect(zoneForSite('left_thigh', 'burn')).toBe('lowerlimb')
    expect(zoneForSite('right_great_toe', 'burn')).toBe('foot')
  })
})
