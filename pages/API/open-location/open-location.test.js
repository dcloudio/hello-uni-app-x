jest.setTimeout(30000)

const platformInfo = process.env.uniTestPlatformInfo.toLocaleLowerCase()
const isMP = platformInfo.startsWith('mp')
const isIos = platformInfo.startsWith('ios')
const isHarmony = platformInfo.startsWith('harmony');
const isWebVdom = platformInfo.startsWith('web') && process.env.UNI_APP_X_DOM2 !== 'true'

describe('dialog page', () => {
  if (process.env.UNI_AUTOMATOR_APP_WEBVIEW == 'true' || isMP) {
  	it('skip', () => {
  		expect(1).toBe(1)
  	})
  	return
	}
	
	if (
		isIos &&
		(
			platformInfo.indexOf('14.5') != -1 ||
			platformInfo.indexOf('13.7') != -1 ||
			platformInfo.indexOf('12.4') != -1
		)
	) {
		it('ios 14.5 及以下, xcode 版本太低, uts plugin compile fail', () => {
  		expect(1).toBe(1)
		})
		return
	}

	let page;
	let originLifeCycleNum;
	const webMapSelector = '#u-a-o .uni-system-open-location .map'
  beforeAll(async () => {
    page = await program.reLaunch('/pages/API/open-location/open-location')
		await page.waitFor('view');

		originLifeCycleNum = await page.callMethod('getLifeCycleNum')
		await page.callMethod('openLocation')
		await page.waitFor(2000)
		if (isHarmony) {
			console.log('before harmony tap')
			await program.tap({ x: 100, y: 545 })
			await page.waitFor(1000)
		}
  });

	it('openLocation should show the map', async () => {
		const dialogPagesNum = await page.data('data.dialogPagesNum')
		const hasWebMapOverlay = isWebVdom && (await page.$$(webMapSelector)).length > 0
		expect(dialogPagesNum).toBe(hasWebMapOverlay ? 0 : 1)
	})

	afterAll(async () => {
		if (originLifeCycleNum === undefined) return

		try {
			if (isWebVdom && (await page.$$(webMapSelector)).length > 0) {
				// Web VDOM 地图挂在页面栈之外，需要点地图自身的返回按钮。
				await program.tap({ x: 22, y: 22 })
				await page.waitFor(async () => (await page.$$(webMapSelector)).length === 0, 5000)
			}
		} finally {
			await page.callMethod('pageSetLifeCycleNum', originLifeCycleNum)
		}
  });
})
