const {
  isHarmony,
  isUnsupported,
  pagePath,
  launchPage,
  setPageData,
  readData,
  callMethodAndWait,
  tapAndWait,
  unsupportedTest
} = require('./fsm-test-utils')

const PAGE_PATH = pagePath('read')

describe('FileSystemManager.read', () => {
  if (isUnsupported) {
    unsupportedTest()
    return
  }

  let page

  async function expectRead(value, bytesWritten = 0) {
    const result = await page.data('data')
    if (result.lastResult !== 'success' || result.bytesRead !== 8 ||
        result.bytesWritten !== bytesWritten || result.bufferValue !== value) {
      throw new Error(`Expected ${bytesWritten} bytes written, 8 bytes read and Float64 ${value}. Received ${JSON.stringify(result)}`)
    }
  }

  beforeAll(async () => {
    page = await launchPage(PAGE_PATH)
  })

  afterAll(async () => {
    await page.callMethod('cleanup')
  })

  it('reads through a descriptor asynchronously', async () => {
    await setPageData(page, { positionText: '10', lengthText: '8' })
    await callMethodAndWait(page, 'read')
    await expectRead(1.24)
  })

  it('reads the second Float64 at position 18', async () => {
    await setPageData(page, { positionText: '18', lengthText: '8' })
    await callMethodAndWait(page, 'read')
    await expectRead(1.33)
  })

  it('reads through a descriptor synchronously', async () => {
    await setPageData(page, { positionText: '10', lengthText: '8' })
    await callMethodAndWait(page, 'readSync')
    await expectRead(1.24)
  })

  it('round-trips an ArrayBuffer through a descriptor asynchronously', async () => {
    await callMethodAndWait(page, 'writeReadBuffer')
    await expectRead(1.24, 16)
  })

  it('round-trips an ArrayBuffer through a descriptor synchronously', async () => {
    await callMethodAndWait(page, 'writeReadBufferSync')
    await expectRead(1.11, 16)
  })

  // Harmony 的无效 fd 响应会导致自动化通道异常。
  const invalidDescriptorTest = isHarmony ? it.skip : it
  invalidDescriptorTest('reports an invalid descriptor', async () => {
    await callMethodAndWait(page, 'demoFail')
    expect(await readData(page, 'lastResult')).toEqual('fail')
    expect(await readData(page, 'failStage')).toEqual('read')
  })

  it('taps the async button and finishes', async () => {
    await setPageData(page, { positionText: '10', lengthText: '8' })
    await tapAndWait(page, '#btn-read')
    await expectRead(1.24)
  })
})
