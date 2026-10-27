const {
  isIOS,
  isUnsupported,
  pagePath,
  launchPage,
  readData,
  callMethodAndWait,
  tapAndWait,
  unsupportedTest
} = require('./fsm-test-utils')

const PAGE_PATH = pagePath('ftruncate')

describe('FileSystemManager.ftruncate', () => {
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

  it('ftruncates through the async API', async () => {
    await callMethodAndWait(page, 'ftruncate')
    expect(await readData(page, 'lastResult')).toEqual('success')
    if (!isIOS) expect(await readData(page, 'fstatSize')).toEqual(6)
  })

  it('ftruncates through the sync API', async () => {
    await callMethodAndWait(page, 'ftruncateSync')
    expect(await readData(page, 'lastResult')).toEqual('success')
    if (!isIOS) expect(await readData(page, 'fstatSize')).toEqual(4)
  })

  it('reports an invalid descriptor', async () => {
    await callMethodAndWait(page, 'demoFail')
    expect(await readData(page, 'lastResult')).toEqual('fail')
  })

  it('taps the async button and finishes', async () => {
    await tapAndWait(page, '#btn-ftruncate')
    expect(await readData(page, 'lastResult')).toEqual('success')
  })
})
