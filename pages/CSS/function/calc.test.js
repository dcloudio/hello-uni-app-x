const platformInfo = process.env.uniTestPlatformInfo.toLocaleLowerCase()
const isApp = platformInfo.startsWith('android') || platformInfo.startsWith('ios') || platformInfo.startsWith('harmony')
const isVapor = process.env.UNI_APP_X_DOM2 === 'true'

const PAGE_PATH = '/pages/CSS/function/calc'

jest.setTimeout(30000)

function expectNear(actual, expected, delta = 1) {
  expect(Math.abs(Math.round(actual) - Math.round(expected))).toBeLessThanOrEqual(delta)
}

function expectStylePx(actual, expected) {
  expectNear(parseFloat(actual), expected)
}

describe('css-function-calc', () => {
  if (!isApp || !isVapor) {
    it('app vapor only', () => {
      expect(1).toBe(1)
    })
    return
  }

  let page

  beforeAll(async () => {
    page = await program.reLaunch(PAGE_PATH)
    await page.waitFor('view')
    await page.waitFor(500)
  })

  it('renders calc values on automation-only test element', async () => {
    await page.callMethod('jest_showCalcTestElements')
    await page.waitFor(500)

    const calcTarget = await page.$('.jest-calc-target')
    const size = await calcTarget.size()

    expectNear(size.width, 120)
    expectNear(size.height, 40)
    expectStylePx(await calcTarget.style('padding-top'), 10)
    expectStylePx(await calcTarget.style('padding-right'), 10)
    expectStylePx(await calcTarget.style('padding-bottom'), 10)
    expectStylePx(await calcTarget.style('padding-left'), 10)
    expectStylePx(await calcTarget.style('margin-top'), 12)
    expectStylePx(await calcTarget.style('margin-right'), 12)
    expectStylePx(await calcTarget.style('margin-bottom'), 12)
    expectStylePx(await calcTarget.style('margin-left'), 12)

    await page.callMethod('jest_setCalcTestWidth', 20)
    await page.waitFor(500)

    const updatedSize = await calcTarget.size()
    expectNear(updatedSize.width, 20)
  })
})
