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

const PAGE_PATH = pagePath('append-file')

const DEMO_ROOT = 'fsm-append-file-demo'
const BASE_CONTENT = '我爱北京天安门，天安门前太阳升'

describe('FileSystemManager.appendFile', () => {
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

  it('appends asynchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { filePath: `${DEMO_ROOT}/1.txt`, content: '再说一遍' })
    await callMethodAndWait(page, 'appendFile')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'readRet')).toEqual(`${BASE_CONTENT}再说一遍`)
  })

  it('appends synchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { filePath: `${DEMO_ROOT}/1.txt`, content: '再说一遍' })
    await callMethodAndWait(page, 'appendFileSync')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'readRet')).toEqual(`${BASE_CONTENT}再说一遍`)
  })

  it('appends an ArrayBuffer asynchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { filePath: `${DEMO_ROOT}/1.txt` })
    await callMethodAndWait(page, 'appendFileBuffer')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'bufferValue')).toEqual(21)
  })

  it('appends an ArrayBuffer synchronously', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { filePath: `${DEMO_ROOT}/1.txt` })
    await callMethodAndWait(page, 'appendFileBufferSync')
    expect(await readData(page, 'lastResult')).toEqual('success')
    expect(await readData(page, 'bufferValue')).toEqual(20)
  })

  it('taps the async button and finishes', async () => {
    await callMethodAndWait(page, 'prepare')
    await setPageData(page, { filePath: `${DEMO_ROOT}/1.txt`, content: '再说一遍' })
    await tapAndWait(page, '#btn-append-file')
    expect(await readData(page, 'lastResult')).toEqual('success')
  })
})
