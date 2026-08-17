const platformInfo = process.env.uniTestPlatformInfo.toLocaleLowerCase()
const isMP = platformInfo.startsWith('mp')
const isApp = platformInfo.startsWith('android') || platformInfo.startsWith('ios') || platformInfo.startsWith('harmony')
const isVapor = process.env.UNI_APP_X_DOM2 === 'true'

describe('component-native-scroll-view-props-direction-all', () => {
  if (!isApp || !isVapor || isMP) {
    it('only supports app vapor', () => {
      expect(1).toBe(1)
    })
    return
  }

  let page

  beforeAll(async () => {
    page = await program.reLaunch('/pages/component/scroll-view/scroll-view-props-direction-all')
    await page.waitFor(500)
  })

  async function setPageData(newData) {
    return await page.setData({ data: newData })
  }

  it('check_scroll_height_and_width', async () => {
    expect(await page.callMethod('checkScrollHeight')).toBe(true)
    expect(await page.callMethod('checkScrollWidth')).toBe(true)
  })

  it('check_scroll_with_animation_toggle', async () => {
    expect(await page.data('data.scrollWithAnimation')).toBe(true)
    await setPageData({ scrollWithAnimation: false })
    await page.waitFor(200)
    expect(await page.data('data.scrollWithAnimation')).toBe(false)
    await setPageData({ scrollWithAnimation: true })
    await page.waitFor(200)
    expect(await page.data('data.scrollWithAnimation')).toBe(true)
  })

  it('check_scroll_top', async () => {
    await setPageData({ scrollWithAnimation: true, scrollLeft: 0, scrollTop: 420, scrollIntoView: '' })
    await page.waitFor(700)
    const element = await page.$('#scrollViewAll')
    const scrollTop = await element.property('scrollTop')
    const scrollLeft = await element.property('scrollLeft')
    expect(scrollTop).toBeGreaterThan(400)
    expect(scrollLeft).toBeLessThan(1)
  })

  it('check_scroll_left', async () => {
    await page.callMethod('resetScrollPosition')
    await page.waitFor(300)
    await setPageData({ scrollWithAnimation: true, scrollTop: 0, scrollLeft: 520, scrollIntoView: '' })
    await page.waitFor(700)
    const element = await page.$('#scrollViewAll')
    const scrollTop = await element.property('scrollTop')
    const scrollLeft = await element.property('scrollLeft')
    expect(scrollLeft).toBeGreaterThan(500)
    expect(scrollTop).toBeLessThan(1)
  })

  it('check_scroll_into_view', async () => {
    await setPageData({ scrollWithAnimation: true })
    await page.callMethod('resetScrollPosition')
    await page.waitFor(300)
    await page.callMethod('scrollToTargetCell')
    await page.waitFor(700)
    const element = await page.$('#scrollViewAll')
    const scrollTop = await element.property('scrollTop')
    const scrollLeft = await element.property('scrollLeft')
    expect(scrollTop).toBeGreaterThan(0)
    expect(scrollLeft).toBeGreaterThan(0)
  })

  it('scroll-view-props-direction-all-screenshot', async () => {
    await setPageData({ showScrollbar: false, scrollWithAnimation: true, scrollTop: 0, scrollLeft: 0, scrollIntoView: '' })
    await page.waitFor(700)
    const image = await program.screenshot({ fullPage: true })
    expect(image).toSaveImageSnapshot()
  })
})
