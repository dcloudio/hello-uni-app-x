const {
  isUnsupported,
  pagePath,
  launchPage,
  setPageData,
  readData,
  callMethodAndWait,
  tapAndWait,
  unsupportedTest
} = require('./fsm-test-utils')

const PAGE_PATH = pagePath('write')

describe('FileSystemManager.write', () => {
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

  it('writes through a descriptor asynchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { writeData: '我是一只小小鸟', positionText: '0' })
    await callMethodAndWait(page, 'write')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'bytesWritten')).toEqual(21)
    expect(await readData(page, 'readRet')).toEqual('我是一只小小鸟')
  })

  it('writes through a descriptor synchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { writeData: '我是', positionText: '0' })
    await callMethodAndWait(page, 'writeSync')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'bytesWritten')).toEqual(6)
    // '我是' 占 6 字节，覆盖 '012345'，保留 '6789'
    expect(await readData(page, 'readRet')).toEqual('我是6789')
  })

  it('reports an invalid descriptor', async () => {
    await callMethodAndWait(page, 'demoFail')
    expect(await readData(page, 'lastResult')).toEqual('fail')
  })

  it('taps the async button and finishes', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { writeData: 'abc', positionText: '0' })
    await tapAndWait(page, '#btn-write')
    expect(await readData(page, 'lastResult')).toEqual('success')
  })
})
