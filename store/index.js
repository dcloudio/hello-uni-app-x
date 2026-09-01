
export const AGREE_PRIVACY = 'UNI-PRIVACY-AGREE'




const getAgreePrivacy = () => {
  const data = uni.getStorageSync(AGREE_PRIVACY)
  if (typeof data === 'boolean') {
    return data
  }
  if (data == null) {
    return null
  }
    return null
}

export const state = reactive({
  globalData: {
    str: 'default globalData str',
    num: 0,
    bool: false,
    obj: {
      str: 'default globalData obj str',
      num: 0,
      bool: false,
    },
    null: null,
    arr: [],
    set: new Set(),
    map: new Map(),
    fun: () => {
      return 'globalData fun'
    },
    launchOptions: {
      path: '',
    },
    showOptions: {
      path: ''
    }
  },
  lifeCycleNum: 0,
  statusBarHeight: 0,
  devicePixelRatio: 1,
  eventCallbackNum: 0,
  noMatchLeftWindow: true,
  active: 'componentPage',
  leftWinActive: '/pages/component/view/view',
  safeArea: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 0,
    height: 0,
  },
  agreeToPrivacy: getAgreePrivacy(),
  allowCapture: true,
  netless: false,
  userInfo: null
})

export const setUserInfo = (userInfo) => {
  state.userInfo = userInfo
}

export const setLifeCycleNum = (num) => {
  state.lifeCycleNum = num
}

export const setEventCallbackNum = (num) => {
  state.eventCallbackNum = num
}

export const setStatusBarHeight = (height) => {
  state.statusBarHeight = height
}

export const setSafeArea = (value) => {
  state.safeArea = value
}

export const setDevicePixelRatio = (devicePixelRatio) => {
  state.devicePixelRatio = devicePixelRatio
}

export const setMatchLeftWindow = (matchLeftWindow) => {
  state.noMatchLeftWindow = !matchLeftWindow
}

export const setActive = (tabPage) => {
  state.active = tabPage
}

export const setLeftWinActive = (leftWinActive) => {
  state.leftWinActive = leftWinActive
}

export const setAgreeToPrivacy = (agree) => {
  state.agreeToPrivacy = agree
  uni.setStorageSync(AGREE_PRIVACY, agree);
}

export const setAllowCapture = (allow) => {
  state.allowCapture = allow
}

export const setNetless = (netless) => {
  state.netless = netless
}

export const updateGlobalData = (key, value) => {
  switch (key) {
    case 'str':
      state.globalData.str = value
      break
    case 'num':
      state.globalData.num = value
      break
    case 'bool':
      state.globalData.bool = value
      break
    case 'obj':
      state.globalData.obj = value
      break
    case 'null':
      state.globalData.null = value
      break
    case 'arr':
      state.globalData.arr = value
      break
    case 'set':
      state.globalData.set = value
      break
    case 'map':
      state.globalData.map = value
      break
    case 'fun':
      state.globalData.fun = value
      break
    case 'launchOptions':
      state.globalData.launchOptions = value
      break
    case 'showOptions':
      state.globalData.showOptions = value
      break
  }
}
