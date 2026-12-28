import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TraumaMap from '../../src/components/trauma/TraumaMap.vue'
import { sites } from '../../src/data/catalog'

function setup(site = '') {
  const wrapper = mount(TraumaMap, { props: { site, kind: 'contusion' } })
  const get = (id: string) => wrapper.get(`[data-testid="trauma-${id}"]`)
  const click = (id: string) => get(id).trigger('click')
  const assertAccessible = (count: number) => {
    const hits = new Set(wrapper.findAll('[data-part]').map(hit => hit.attributes('data-part')))
    const buttons = wrapper.findAll('button[data-site]')
    expect(buttons).toHaveLength(count)
    expect(new Set(buttons.map(b => b.attributes('data-site')))).toEqual(hits)
    for (const button of buttons) expect(button.attributes('aria-label')).toBeTruthy()
  }
  return { wrapper, get, click, assertAccessible }
}

describe('外傷快查人體圖', () => {
  it('反轉視角時保留病人左右側，圖形和按鈕使用同一組部位識別', async () => {
    const { wrapper, click, get, assertAccessible } = setup('right_wrist')
    assertAccessible(28)
    expect(get('part-right_wrist').attributes('style')).toContain('left:')
    expect(get('part-right_wrist').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('.orientation span').text()).toContain('病人右側')
    await click('back')
    assertAccessible(28)
    expect(get('part-right_wrist').attributes('style')).toContain('right:')
    expect(wrapper.get('.orientation span').text()).toContain('病人左側')
    expect(wrapper.get('[data-part="right_wrist"]').classes()).toContain('selected')
    expect(wrapper.emitted('select')).toBeUndefined()
    await wrapper.get('[data-part="left_elbow"]').trigger('click')
    await click('part-right_wrist')
    expect(wrapper.emitted('select')).toEqual([['left_elbow'], ['right_wrist']])
    wrapper.unmount()
  })

  it.each([
    ['hand', 'index_finger', 7],
    ['foot', 'great_toe', 4],
  ] as const)('放大 %s 和切換側別先清空原部位，回全身仍標示選中的區域', async (region, site, count) => {
    const { wrapper, click, get, assertAccessible } = setup('right_wrist')
    await click('part-@right_' + region)
    assertAccessible(count)
    await click('part-right_' + site)
    await click('swap')
    assertAccessible(count)
    await click('part-left_' + site)
    expect(wrapper.emitted('select')).toEqual([[''], ['right_' + site], [''], ['left_' + site]])
    await wrapper.setProps({ site: 'left_' + site })
    await click('overview')
    expect(get('part-@left_' + region).attributes('aria-pressed')).toBe('true')
    wrapper.unmount()
  })

  it('完整清單中每個部位只出現一次，可用部位名稱尋找並轉到放大圖', async () => {
    const { wrapper, click, get } = setup()
    await click('parts')
    const options = wrapper.findAll('.choices button').map(b => b.attributes('data-testid'))
    expect(options.sort()).toEqual(Object.keys(sites).map(s => 'trauma-site-' + s).sort())
    await wrapper.get('input').setValue('左食指')
    expect(wrapper.findAll('.choices button')).toHaveLength(1)
    await click('site-left_index_finger')
    expect(wrapper.emitted('select')).toEqual([['left_index_finger']])
    expect(get('part-left_index_finger').text()).toBe('食指')
    wrapper.unmount()
  })

  it('正背面切換清除只屬於另一面的胸腹部位', async () => {
    const { wrapper, click, get } = setup('right_back_torso')
    expect(get('back').attributes('aria-pressed')).toBe('true')
    await click('front')
    expect(wrapper.emitted('select')).toEqual([['']])
    wrapper.unmount()
  })

  it('頭臉、胸腹和會陰只開啟清單，未對應部位不代選近似位置', async () => {
    const { wrapper, click, get } = setup()
    for (const [section, site] of [['head', 'nose'], ['pelvis', 'anus'], ['torso', 'right_upper_abdomen']]) {
      await click('part-@' + section)
      expect(wrapper.get('dialog').attributes('open')).toBeDefined()
      if (section === 'torso') expect(get('site-' + site).text()).toContain('無快查碼')
      await click('site-' + site)
    }
    expect(wrapper.emitted('select')).toEqual([['nose'], ['anus'], ['right_upper_abdomen']])
    wrapper.unmount()
  })
})
