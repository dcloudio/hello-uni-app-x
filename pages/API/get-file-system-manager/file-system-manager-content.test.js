const {
  isApp,
  isUnsupported,
  createContext,
  setPageData,
  readData,
  callAndWaitFor,
  cleanupContext,
  unsupportedTest
} = require('./file-system-manager-test-utils')

const CHOOSE_IMAGE_CONTENT_CONTROLS = [
  ['#btn-read-file-content-base64', 'readFile(content://base64)'],
  ['#btn-read-file-content-utf8', 'readFile(content://utf-8)'],
  ['#btn-read-file-content-ascii', 'readFile(content://ascii)'],
  ['#btn-read-file-content-arraybuffer', 'readFile(content://arraybuffer)'],
  ['#btn-read-file-sync-content-base64', 'readFileSync(content://base64)'],
  ['#btn-read-file-sync-content-utf8', 'readFileSync(content://utf-8)'],
  ['#btn-read-file-sync-content-ascii', 'readFileSync(content://ascii)'],
  ['#btn-read-file-sync-content-arraybuffer', 'readFileSync(content://arraybuffer)'],
  ['#btn-copy-file-content', 'copyFile(content://)'],
  ['#btn-copy-file-sync-content', 'copyFileSync(content://)']
]

async function assertControls(page, controls) {
  for (const [selector, label] of controls) {
    const element = await page.$(selector)
    expect(element).not.toBeNull()
    expect(await element.text()).toBe(label)
  }
}

describe('FileSystemManager content actions', () => {
  if (isUnsupported) {
    unsupportedTest()
    return
  }

  let context
  beforeEach(async () => { context = await createContext() })
  afterEach(async () => { await cleanupContext(context) })

  it('writes with open flag a+', async () => {
    const { page } = context
    await setPageData(page, { testOpenFlataplusWrite: false })
    await callAndWaitFor(page, 'testOpenFlagWrite', 'testOpenFlataplusWrite', true)
    expect(await readData(page, 'testOpenFlataplusWrite')).toBe(true)
  })

  it('writes a long string at the open flag boundary', async () => {
    const { page } = context
    await setPageData(page, { testOpenFlataplusWrite: false })
    await callAndWaitFor(page, 'testWriteLongString', 'testOpenFlataplusWrite', true)
    expect(await readData(page, 'testOpenFlataplusWrite')).toBe(true)
  })

  if (isApp) {
    it('exposes chooseImage content controls without opening the picker', async () => {
      await assertControls(context.page, CHOOSE_IMAGE_CONTENT_CONTROLS)
    })

    it('exposes the chooseFile content control without opening the picker', async () => {
      await assertControls(context.page, [
        ['#btn-get-file-info-content', 'getFileInfo(content://)']
      ])
    })
  }
})
