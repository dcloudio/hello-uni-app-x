const platformInfo = process.env.uniTestPlatformInfo.toLocaleLowerCase()
const isIOS = platformInfo.startsWith('ios')
// 支付宝 Lyra 模拟器缺少 Worker 创建和消息发送接口。
const workerIt = platformInfo === 'mp-alipay' ? it.skip : it

describe('Api-uts-createWorker', () => {
  if (
    isIOS && (
      platformInfo.indexOf('14.5') != -1 ||
      platformInfo.indexOf('13.7') != -1 ||
      platformInfo.indexOf('12.4') != -1
    )
  ) {
    it('iOS 14.5 13.7 12.4 不支持依赖uts插件测试', () => {
      expect(1).toBe(1)
    })
    return
  }

  const PAGE_PATH = '/pages/API/create-worker/uts-create-worker'
  let page;
  beforeAll(async () => {
    page = await program.reLaunch(PAGE_PATH)
    await page.waitFor(500);
  });

  workerIt('workerTask ', async () => {
    await page.callMethod('test_resetInputValue');
    await page.waitFor(500);
    await page.callMethod('create');
    await page.waitFor(500);
    await page.callMethod('sendMessage');
    await page.waitFor(500);
    await page.waitFor(async () => {
      const taskResult = await page.callMethod('test_taskResult')
      return taskResult.length > 0
    });
    expect(await page.callMethod('test_taskResult')).toBe('2');
  });
});
