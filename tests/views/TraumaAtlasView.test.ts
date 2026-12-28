import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElMessage } from 'element-plus'
import TraumaAtlasView from '../../src/views/TraumaAtlasView.vue'
import { TRAUMA_SEARCH_SHORTCUT } from '../../src/data/shortcuts'

function render() {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
  const execCommand = vi.fn().mockReturnValue(false)
  Object.defineProperty(document, 'execCommand', {
    value: execCommand,
    configurable: true,
  })
  const success = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
  const error = vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))
  const wrapper = mount(TraumaAtlasView, { attachTo: document.body })
  const click = (name: string) => wrapper.get(`[data-testid="trauma-${name}"]`).trigger('click')
  const codes = () => wrapper.findAll('[data-testid="trauma-result"] code').map(c => c.text())
  return { wrapper, writeText, execCommand, success, error, click, codes }
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.className = ''
  document.documentElement.classList.remove('dark')
})

describe('外傷快查整合', () => {
  it('starts empty, copies only the chosen complete code to clipboard, and reports failures', async () => {
    const { wrapper, writeText, success, error, click, codes } = render()
    expect(codes()).toEqual([])
    await click('part-right_wrist')
    expect(codes()).toEqual([])
    await click('kind-contusion')
    expect(codes()).toEqual(['S60.211A', 'S60.211D', 'S60.211S'])
    await click('quick-copy-S60.211D')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('S60.211D')
    expect(success).toHaveBeenCalledWith('已複製 S60.211D')
    writeText.mockRejectedValueOnce(new Error('denied'))
    await click('quick-copy-S60.211S')
    await flushPromises()
    expect(error).toHaveBeenCalledWith(expect.stringContaining('手動複製'))
    await click('reset')
    expect(codes()).toEqual([])
    wrapper.unmount()
  })

  it('never guesses foreign body, nail or side, and discards old details after a change', async () => {
    const { wrapper, click, codes } = render()
    await click('kind-laceration')
    await click('part-@right_hand')
    await click('part-right_index_finger')
    expect(codes()).toEqual([])
    await click('foreign-false')
    expect(codes()).toEqual([])
    await click('nail-false')
    expect(codes()).toEqual(['S61.210A', 'S61.210D', 'S61.210S'])
    await click('nail-true')
    expect(codes()[0]).toBe('S61.310A')
    await click('part-right_middle_finger')
    expect(codes()).toEqual([])
    await click('nail-true')
    expect(codes()).toEqual([])
    await click('foreign-true')
    expect(codes()).toHaveLength(3)
    await click('kind-puncture')
    expect(codes()).toEqual([])
    wrapper.unmount()
  })

  it('carries the region to fracture search but preserves the quick selection when returning', async () => {
    const { wrapper, click, codes } = render()
    await click('kind-contusion')
    await click('part-right_wrist')
    await click('more-fracture')
    const filter = (name: string) => wrapper.get<HTMLSelectElement>(`[data-testid="trauma-filter-${name}"]`).element.value
    expect(filter('zone')).toBe('hand')
    expect(filter('kind')).toBe('fracture')
    expect(filter('side')).toBe('')
    await click('quick')
    expect(codes()[0]).toEqual('S60.211A')
    await click('open-search')
    expect(filter('zone')).toBe('')
    expect(filter('kind')).toBe('')
    wrapper.unmount()
  })

  it('respects IME, form focus and dialogs and removes its search shortcut on unmount', async () => {
    const { wrapper } = render()
    const press = (init: KeyboardEventInit = {}, target: EventTarget = window) =>
      target.dispatchEvent(new KeyboardEvent('keydown', {
        key: TRAUMA_SEARCH_SHORTCUT.key, bubbles: true, cancelable: true, ...init
      }))
    expect(press({ isComposing: true })).toBe(true)
    expect(press({ ctrlKey: true })).toBe(true)
    expect(press({}, wrapper.get('dialog input').element)).toBe(true)
    document.body.classList.add('el-popup-parent--hidden')
    expect(press()).toBe(true)
    document.body.className = ''
    expect(press()).toBe(false)
    await flushPromises()
    expect(wrapper.get('[data-testid="trauma-search-query"]').element).toBe(document.activeElement)
    wrapper.unmount()
    expect(press()).toBe(true)
  })

  it('toggles dark theme class on document root', async () => {
    const { wrapper, click } = render()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    await click('theme-toggle')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    await click('theme-toggle')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    wrapper.unmount()
  })
})
