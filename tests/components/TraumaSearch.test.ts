import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TraumaSearch from '../../src/components/trauma/TraumaSearch.vue'

function render(initialKind = '', initialZone = '', initialQuery = '') {
  const view = mount(TraumaSearch, { props: { initialKind, initialZone, initialQuery } })
  const filter = (field: string) => view.get<HTMLSelectElement>(`[data-testid="trauma-filter-${field}"]`)
  const codes = () => view.findAll('article code').map(code => code.text())
  const input = view.get<HTMLInputElement>('[data-testid="trauma-search-query"]')
  return { view, filter, codes, input }
}

describe('TraumaSearch', () => {
  it('refines a wrist fracture prefix and only emits complete bilingual rows for copy', async () => {
    const { view, filter, codes, input } = render('fracture', 'hand')
    await input.setValue('S52501')
    expect(codes()).toHaveLength(16)
    await filter('phase').setValue('initial')
    expect(codes()).toEqual(['S52.501A', 'S52.501B', 'S52.501C'])
    await filter('fractureStatus').setValue('closed')
    expect(codes()).toEqual(['S52.501A'])
    expect(view.get('article').text()).toContain('右側橈骨下端閉鎖性骨折')
    expect(view.get('article [lang="en"]').text()).toContain('initial encounter for closed fracture')
    await view.get('[data-testid="trauma-copy-S52.501A"]').trigger('click')
    expect(view.emitted('copy')).toEqual([['S52.501A']])
    await filter('phase').setValue('subsequent')
    await filter('healing').setValue('delayed')
    expect(codes()).toEqual(['S52.501G'])
    await filter('side').setValue('left')
    expect(codes()).toEqual([])
    expect(view.text()).toContain('沒有符合條件')
  })

  it('searches exact undotted codes across category, hierarchy and side constraints', async () => {
    const { view, filter, codes, input } = render('fracture', 'forearm')
    await filter('prefix-0').setValue('S52')
    await filter('side').setValue('left')
    await input.setValue('s61210a')
    expect(codes()).toEqual(['S61.210A'])
    expect(view.get('[role="status"]').text()).toContain('清除其他篩選')
    expect(filter('kind').element.value).toBe('')
    expect(filter('zone').element.value).toBe('')
    expect(view.find('[data-testid="trauma-filter-prefix-1"]').exists()).toBe(false)
    await view.setProps({ initialKind: 'burn', initialQuery: 'S61.210A' })
    expect(codes()).toEqual(['S61.210A'])
  })

  it('drills into classification headings without treating them as copyable codes', async () => {
    const { view, filter, codes } = render('fracture', 'hand')
    for (const [index, value] of ['S52', 'S52.5', 'S52.50', 'S52.501'].entries()) {
      await filter(`prefix-${index}`).setValue(value)
      expect(codes().every(code => code.startsWith(value) && code !== value)).toBe(true)
    }
    expect(codes()).toHaveLength(16)
    expect(view.find('[data-testid="trauma-copy-S52.501"]').exists()).toBe(false)
    await filter('prefix-1').setValue('')
    expect(view.find('[data-testid="trauma-filter-prefix-2"]').exists()).toBe(false)
    expect(codes()).toHaveLength(30)
    await filter('zone').setValue('pelvis_fracture')
    expect(filter('prefix-0').element.value).toBe('')
    await filter('prefix-0').setValue('S32')
    await filter('prefix-1').setValue('S32.4')
    expect(codes()[0]).toMatch(/^S32\.4/)
  })

  it('resets incompatible facet choices when switching from fracture to burn and corrosion', async () => {
    const { view, filter, codes, input } = render('fracture', 'forearm')
    await filter('displacement').setValue('nondisplaced')
    await filter('kind').setValue('burn')
    expect(view.find('[data-testid="trauma-filter-displacement"]').exists()).toBe(false)
    await filter('degree').setValue('2')
    await input.setValue('T20.2')
    expect(codes()).toContain('T20.20XA')
    await filter('kind').setValue('corrosion')
    await input.setValue('T20.6')
    await filter('degree').setValue('2')
    expect(codes()).toContain('T20.60XA')
    await filter('degree').setValue('1')
    expect(codes()).toEqual([])
  })

  it('paginates, resets when the query changes and clears all constraints', async () => {
    const { view, codes, input, filter } = render()
    const first = codes()
    expect(first).toHaveLength(30)
    await view.get('[data-testid="trauma-search-more"]').trigger('click')
    expect(codes()).toHaveLength(60)
    await input.setValue('右側 radius')
    expect(codes()).toHaveLength(30)
    expect(view.get('article').text()).toContain('右側')
    await filter('kind').setValue('fracture')
    await view.get('[data-testid="trauma-search-clear"]').trigger('click')
    expect(input.element.value).toBe('')
    expect(filter('kind').element.value).toBe('')
    expect(codes()).toEqual(first)
  })

  it.each([
    ['S30.851S', '異物'], ['S31.33XS', '異物'],
    ['S72.122S', '骨折移位'], ['S79.112D', '骨折癒合']
  ])('withholds copy for disputed official names on %s', (code, subject) => {
    const { view, codes } = render('', '', code)
    expect(codes()).toEqual([code])
    expect(view.get('article').text()).toContain(`中英文對${subject}的描述不一致`)
    expect(view.find('article button').exists()).toBe(false)
  })
})
