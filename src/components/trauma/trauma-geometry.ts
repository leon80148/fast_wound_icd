// Coordinates refer to the 400 × 600 viewBox of TraumaFigure.
// A leading @ marks an area for drill-down rather than a terminal site.
type Anchor = [key: string, label: string, x: number, y: number]

const limbs: Anchor[] = [
  ['shoulder', '肩部', 137, 120],
  ['upper_arm', '上臂', 118, 166],
  ['elbow', '手肘', 101, 204],
  ['forearm', '前臂', 78, 246],
  ['wrist', '手腕', 60, 288],
  ['@hand', '手部', 45, 322],
  ['hip', '髖部', 155, 272],
  ['thigh', '大腿', 160, 349],
  ['knee', '膝部', 149, 431],
  ['lower_leg', '小腿', 140, 493],
  ['ankle', '腳踝', 134, 552],
  ['@foot', '足部', 123, 579],
]

const hand: Anchor[] = [
  ['middle_finger', '中指', 178, 110],
  ['index_finger', '食指', 240, 144],
  ['ring_finger', '無名指', 113, 151],
  ['little_finger', '小指', 54, 206],
  ['thumb', '拇指', 329, 290],
  ['hand', '手部', 161, 355],
  ['wrist', '手腕', 162, 510],
]

const foot: Anchor[] = [
  ['ankle', '腳踝', 205, 115],
  ['foot', '足部', 194, 306],
  ['lesser_toe', '其餘足趾', 151, 479],
  ['great_toe', '大拇趾', 303, 501],
]

interface Pin {
  id: string
  label: string
  x: number
  y: number
  anchor: 'left' | 'right' | 'center'
  top: number
  path?: string
}

export function mapGeometry(width: number, height: number, back: boolean, detail: string) {
  const compact = width < 440
  const scale = Math.max(0, Math.min((height - 20) / 600, (width - (compact ? 120 : 158)) / 376))
  const top = (height - 600 * scale) / 2
  const inset = Math.max(compact ? 6 : 16, (width - 550) / 5)
  const pins: Pin[] = []

  function place(id: string, label: string, x0: number, y0: number, left: boolean, ratio: number) {
    const x = width / 2 + (x0 - 200) * scale
    const y = top + y0 * scale
    const buttonY = height * ratio
    const margin = inset + (compact ? 12 : 20) + label.length * (compact ? 13 : 15) +
      (id.startsWith('@') ? 16 : 0)
    const startX = left ? margin : width - margin
    const direction = left ? 1 : -1
    // Route the hip line underneath the palm to avoid crossing clickable fingers.
    const elbow = /_(hip|thigh)$/.test(id)
      ? width / 2 - direction * 111 * scale
      : startX + direction * Math.min(22, Math.max(0, Math.abs(x - startX) - 8))
    pins.push({
      id, label, x, y, anchor: left ? 'left' : 'right', top: buttonY,
      path: `M${startX} ${buttonY} H${elbow} L${x} ${y}`,
    })
  }

  if (detail) {
    const [side, region] = detail.split('_')
    const zoom = region === 'hand' ? hand : foot
    // Offset adjacent finger labels even on a narrow pane.
    const positions: Record<string, number> = {
      middle_finger: 0.14, index_finger: 0.19, ring_finger: 0.245, little_finger: 0.35,
    }
    for (const [key, label, x0, y] of zoom) {
      const x = side === 'left' ? 400 - x0 : x0
      place(side + '_' + key, label, x, y, x < 200, positions[key] ?? (top + y * scale) / height)
    }
  } else {
    place('@head', '頭臉', 200, 43, true, 0.117)
    place('neck', '頸部', 200, 92, false, 0.117)
    for (const left of [true, false]) {
      const side = left !== back ? 'right_' : 'left_'
      limbs.forEach(([key, label, x0, y], index) => {
        const id = key.startsWith('@') ? '@' + side + key.slice(1) : side + key
        place(id, label, left ? x0 : 400 - x0, y, left, 0.187 + index * 0.07)
      })
    }
    for (const [id, label, y] of [
      ['@torso', back ? '背部' : '胸腹', 176],
      ['@pelvis', '會陰', 272],
    ] as const) {
      pins.push({ id, label, x: width / 2, y, anchor: 'center', top: top + y * scale })
    }
  }

  return { pins, top, inset, height: scale * 600 }
}
