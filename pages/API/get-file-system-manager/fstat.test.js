const {
  isUnsupported,
  pagePath,
  launchPage,
  readData,
  callMethodAndWait,
  tapAndWait,
  unsupportedTest
} = require('./fsm-test-utils')

const PAGE_PATH = pagePath('fstat')

// '我爱北京天安门，天安门前太阳升' 15 个汉字 × 3 字节 = 45 字节
const BASE_SIZE = 45

describe('FileSystemManager.fstat', () => {
  if (isUnsupported) {
    unsupportedTest()
    return
  }

  let page

  beforeAll(async () => {
    page = await launchPage(PAGE_PATH)
    await callMethodAndWait(page, 'prepare')
  })

  afterAll(async () => {
    await page.callMethod('cleanup')
  })

  it('reads stats through a descriptor asynchronously', async () => {
    await callMethodAndWait(page, 'fstat')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'fstatSize')).toEqual(BASE_SIZE)
  })

  it('reads stats through a descriptor synchronously', async () => {
    await callMethodAndWait(page, 'fstatSync')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'fstatSize')).toEqual(BASE_SIZE)
  })

  it('reports an invalid descriptor', async () => {
    await callMethodAndWait(page, 'demoFail')
    expect(await readData(page, 'lastResult')).toEqual('fail')
  })

  it('taps the async button and finishes', async () => {
    await tapAndWait(page, '#btn-fstat')
    expect(await readData(page, 'lastResult')).toEqual('success')
  })
})
