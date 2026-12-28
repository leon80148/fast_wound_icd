// Derive the offline catalog solely from the NHI ICD-10-CM official file.
// Update procedure and evidence for scope, groupings and exceptions: docs/TRAUMA_CATALOG.md.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { check: { type: 'boolean' } } })
assert.equal(positionals.length, 1, 'Usage: node scripts/generate-trauma-catalog.mjs [--check] <official.csv>')
const source = readFileSync(positionals[0])
const sha = createHash('sha256').update(source).digest('hex')
assert.equal(sha, 'acd950e2ae193ac7c1438165584d48cfa239a9ac6ae9819444cae4d679e123dc',
  'Not the verified NHI 2023 CM (2026-08-27) file. See docs/TRAUMA_CATALOG.md.')

// The published file has one record per line. Reject malformed fields, embedded
// newlines and unexpected columns rather than trying to recover a partial dataset.
function parseLine(line) {
  const fields = []
  const csv = /(?:"((?:[^"]|"")*)"|([^",]*)),/y
  const text = line + ','
  while (csv.lastIndex < text.length) {
    const match = csv.exec(text)
    assert.ok(match, 'Malformed CSV field')
    fields.push(match[1]?.replaceAll('""', '"') ?? match[2])
  }
  assert.equal(fields.length, 6, 'Unexpected CSV columns')
  return fields
}

// Classification is for routing only. Preserve the complete bilingual names,
// including unspecified laterality, care stages and complex fracture details.
const quickPrefixes = {
  contusion: 'Contusion', abrasion: 'Abrasion', laceration: 'Laceration',
  open: 'Unspecified open wound', puncture: 'Puncture wound', bite: 'Open bite',
  foreign: 'Superficial foreign body', insect: 'Insect bite (nonvenomous)',
}
const sZones = ['head', 'neck', 'chest', 'abdopelvis', 'shoulder', 'forearm', 'hand', 'thigh', 'lowerleg', 'foot']
const tZones = {
  T07: 'general', T14: 'general', T20: 'headneck', T21: 'torso_burn', T22: 'upperlimb',
  T23: 'hand', T24: 'lowerlimb', T25: 'foot', T26: 'head', T27: 'internal_burn',
  T28: 'internal_burn', T30: 'general', T31: 'general', T32: 'general',
}

function category(code, en) {
  if (code[0] === 'T') {
    if (en.startsWith('Burn')) return 'burn'
    if (en.startsWith('Corrosion')) return 'corrosion'
    return 'other'
  }
  if (/^S(11\.[012]|2[67]|3[67])/.test(code)) return 'internal'
  if (/^S(09\.1|[23]9\.0|16|[4-9]6)/.test(code)) return en.startsWith('Strain ') ? 'strain' : 'muscle'
  if (/^S[123]4\.[01]/.test(code)) return 'spinal'
  if (code.startsWith('S05')) return 'eye'
  if (code.startsWith('S06')) return 'brain'
  if (en.startsWith('Crush')) return 'crush'
  if (code.startsWith('S09.0')) return 'vascular'
  if (/physeal fracture/i.test(en)) return 'fracture'
  switch (code[2]) {
    case '0':
    case '1':
      for (const [kind, prefix] of Object.entries(quickPrefixes)) {
        if (en.startsWith(prefix)) return kind
      }
      return code[2] === '0' ? 'superficial_other' : 'other'
    case '2': return 'fracture'
    case '3':
      if (/\bsprain\b/i.test(en)) return 'sprain'
      if (/\b(dislocation|subluxation)\b/i.test(en)) return 'dislocation'
      return 'joint_other'
    case '4': return 'nerve'
    case '5': return 'vascular'
    case '8': return 'amputation'
    default: return 'other'
  }
}

// Map only whole location phrases. E.g. "hand" must not match fingers, and
// "abdominal wall" must not match a specific quadrant or a penetrating wound.
const sites = {}
const locations = new Map()
function addSite(key, label, location = key.replaceAll('_', ' ')) {
  sites[key] = label
  assert(!locations.has(location))
  locations.set(location, key)
}
addSite('scalp', '頭皮')
addSite('nose', '鼻部')
addSite('lip', '嘴唇')
addSite('oral_cavity', '口腔')
addSite('other_part_of_head', '頭部其他部位')
addSite('neck', '頸部其他明示部位', 'other specified part of neck')
addSite('lower_back', '下背部及骨盆', 'lower back and pelvis')
addSite('abdomen', '腹壁（未細分象限）', 'abdominal wall')
addSite('epigastric_region', '上腹部', 'abdominal wall, epigastric region')
addSite('periumbilic_region', '臍周', 'abdominal wall, periumbilic region')
for (const [side, zh] of [['right', '右'], ['left', '左']]) {
  const paired = {
    eyelid: ['眼瞼及眼周', 'eyelid and periocular area'], ear: ['耳部'],
    cheek: ['臉頰及顳顎區', 'cheek and temporomandibular area'],
    shoulder: ['肩部'], upper_arm: ['上臂'], elbow: ['肘部'], forearm: ['前臂'],
    wrist: ['手腕'], hand: ['手部'], thumb: ['拇指'], index_finger: ['食指'],
    middle_finger: ['中指'], ring_finger: ['無名指'], little_finger: ['小指'],
    hip: ['髖部'], thigh: ['大腿'], knee: ['膝部'], lower_leg: ['小腿'],
    ankle: ['腳踝'], foot: ['足部'], great_toe: ['大拇趾'], lesser_toe: ['第二至第五趾', 'lesser toe(s)'],
    front_torso: ['前胸壁', 'front wall of thorax'], back_torso: ['後胸壁', 'back wall of thorax'],
    breast_torso: ['乳房', 'breast'], buttock_torso: ['臀部', 'buttock'],
  }
  for (const [key, [label, name = key.replaceAll('_', ' ')]] of Object.entries(paired)) {
    addSite(side + '_' + key, zh + label, side + ' ' + name)
  }
  addSite(side + '_upper_abdomen', zh + '上腹壁', 'abdominal wall, ' + side + ' upper quadrant')
  addSite(side + '_lower_abdomen', zh + '下腹壁', 'abdominal wall, ' + side + ' lower quadrant')
}
addSite('penis', '陰莖')
addSite('scrotum', '陰囊及睪丸', 'scrotum and testes')
addSite('vagina', '陰道及外陰', 'vagina and vulva')
addSite('anus', '肛門')

function siteOf(en, kind) {
  const location = en.slice(quickPrefixes[kind].length)
    .replace(/, initial encounter$/, '')
    .replace(/ with(?:out)? (foreign body|damage to nail)/g, '')
    .replace(/^( of |, )/, '')
    .replace(/ without penetration into (thoracic cavity|peritoneal cavity|retroperitoneum)$/, '')
    .replace(/, unspecified quadrant$/, '')
    .replace(/^breast, /, '')
  return locations.get(location)
}

const lines = source.toString('utf8').trimEnd().replace(/^\uFEFF/, '').split(/\r?\n/)
const header = parseLine(lines.shift())
assert.deepEqual(header.slice(0, 4), ['2023年版ICD-10-CM/PCS', 'USE', 'ICD-10-CM/PCS英文名稱', 'ICD-10-CM/PCS中文名稱'])
const nodes = {}
const rows = []
const index = new Map()
for (const line of lines) {
  if (!/^(S\d\d|T(?:07|14|2\d|3[012]))[.,]/.test(line)) continue
  const [code, use, en, zh] = parseLine(line)
  assert.ok(en && zh && !index.has(code) && !nodes[code], 'Empty name or repeated code ' + code)
  if (use === '0') {
    nodes[code] = zh
    continue
  }
  assert.equal(use, '1')
  const zone = code[0] === 'S' ? sZones[Number(code[1])] : tZones[code.slice(0, 3)]
  assert.ok(zone, 'Unclassified zone ' + code)
  index.set(code, rows.length)
  rows.push([code, en, zh, category(code, en), zone])
}

const lookup = {}
for (const site of Object.keys(sites)) {
  lookup[site] = Object.fromEntries(Object.keys(quickPrefixes).map(kind => [kind, []]))
}
let groups = 0
for (const [code, en, , kind] of rows) {
  if (!(kind in quickPrefixes) || !en.endsWith(', initial encounter')) continue
  const site = siteOf(en, kind)
  if (!site) continue
  assert.ok(code.endsWith('A'))
  // Never concatenate suffixes in the app. All three indices must resolve to
  // complete official records with identical site and diagnostic details.
  const triple = ['initial encounter', 'subsequent encounter', 'sequela'].map((stage, i) => {
    const id = index.get(code.slice(0, -1) + 'ADS'[i])
    assert.ok(id !== undefined, 'Incomplete group ' + code)
    assert.equal(rows[id][1], en.replace(/initial encounter$/, stage))
    assert.equal(rows[id][3], kind)
    return id
  })
  lookup[site][kind].push(triple)
  groups++
}
const counts = { codes: rows.length, nodes: Object.keys(nodes).length, groups }
console.log(counts)
assert.deepEqual(counts, { codes: 33513, nodes: 9750, groups: 757 })

// One entry per line keeps release diffs reviewable. Preserve the on-disk LF
// convention in --check even on Windows checkouts using core.autocrlf.
const entries = obj => Object.entries(obj).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n')
const output = [
  '{"rows":[', rows.map(row => JSON.stringify(row)).join(',\n'),
  '],"nodes":{', entries(nodes), '},"sites":{', entries(sites), '},"lookup":{', entries(lookup), '}}', '',
].join('\n')
const dir = new URL('../shared-data/trauma/', import.meta.url)
const out = new URL('catalog.json', dir)
if (values.check) {
  assert.ok(readFileSync(out, 'utf8').replaceAll('\r\n', '\n') === output, 'Trauma catalog differs from source')
} else {
  mkdirSync(dir, { recursive: true })
  writeFileSync(out, output)
}
