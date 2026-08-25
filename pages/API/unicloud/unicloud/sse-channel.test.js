const PAGE_PATH = '/pages/API/unicloud/unicloud/sse-channel'
const platformInfo = process.env.uniTestPlatformInfo.toLocaleLowerCase()
const isMP = platformInfo.startsWith('mp')
const isWeb = platformInfo.startsWith('web')
const isMpAlipay = platformInfo === 'mp-alipay'

describe('sse-channel', () => {
  if (isMpAlipay) {
    // 支付宝 Web 模拟器当前没有可用的 uniCloud 运行环境，配置完成后恢复 SSE 通道测试。
    it('支付宝 Web 模拟器暂不支持 uniCloud', () => {
      expect(1).toBe(1)
    })
    return
  }

  beforeAll(async () => {
    page = await program.reLaunch(PAGE_PATH)
  })
  if(!isMP && !isWeb) {
    // 需要自定义基座方可使用push
    it('skip test', () => {
      expect(1).toBe(1)
    })
    return
  }

  it('basic', async () => {
    await page.callMethod('receiveMessage')
    await page.waitFor(5000)
    const messages = await page.data('data.messages')
    expect(messages.length).toBe(2)
  })
});
