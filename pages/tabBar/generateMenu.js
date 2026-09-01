import { pages, groups, subPackages } from '@/pages.json'





subPackages.forEach(subPackage => {
  subPackage.pages.forEach(page => {
    pages.push({
      path: `${subPackage.root}/${page.path}`,
      style: page.style,
      group: page.group
    })
  })
})

export function generateMenu(tabBarType) {
  let res = []
  const tabBarPages = JSON.parse(JSON.stringify(pages)).filter((page) => page.path.startsWith(tabBarType) && hasPageGroup(page.group))
  const groupTree = JSON.parse(JSON.stringify(groups))
  let currentMenu = null
  tabBarPages.forEach(page => {
    let menuItemArr = res
    const groupIndexList = page.group.split(',').map((index) => parseInt(index))
    let currentGroups = groupTree
    const pageGroups = []
    groupIndexList.forEach((groupIndex, index) => {
      // 跳过第一层 component API CSS
      if (index > 0) {
        pageGroups.push({ id: currentGroups[groupIndex].id, name: currentGroups[groupIndex].name, index: groupIndex })
      }
      currentGroups = currentGroups[groupIndex].children
    })
    const lastGroup = pageGroups[pageGroups.length - 1]
    let hasPageGroup = false
    if (
      (
        page.path.endsWith(camelToDash(lastGroup.name)) ||
        page.path.endsWith(camelToDash(lastGroup.name.replace('uni.', '')))
      ) &&
      pageGroups.length > 1
    ) {
      hasPageGroup = true
      pageGroups.pop()
    }
    const groupLength = pageGroups.length
    pageGroups.forEach((group, groupIndex) => {
      const { index, id, name } = group

      const validIndex = index
      fillMenuArrayWithEmptyMenuItem(menuItemArr, validIndex)

      if (menuItemArr[validIndex].name == 'empty') {
        menuItemArr[validIndex] = {
          id: id.split('.').slice(-1)[0],
          name,
          index: validIndex,
          path: '',
          style: {},
          group: '',
          items: [],
        }
      }


      currentMenu = menuItemArr[validIndex]
      if (groupIndex < groupLength - 1) {
        menuItemArr = menuItemArr[validIndex].items
      }
    })

    const pageMenuItem = {
      id: page.path,
      name: page.style["navigationBarTitleText"],
      index: lastGroup.index,
      path: page.path,
      style: page.style,
      group: page.group,
      items: [],
    }
    if (hasPageGroup && currentMenu != null) {
      const pageIndex = lastGroup.index
      fillMenuArrayWithEmptyMenuItem(currentMenu.items, pageIndex)
      if (currentMenu.items[pageIndex].name == 'empty') {
        currentMenu.items[pageIndex] = pageMenuItem
      } else {
        currentMenu.items.push(pageMenuItem)
      }
    } else {
      currentMenu.items.push(pageMenuItem)
    }
  })

  return removeEmptyItem(res)
}

function hasPageGroup(value ) {
  // #ifdef APP-ANDROID
  return value != null
  // #endif
  // #ifndef APP-ANDROID
  return !!value
  // #endif
}

function camelToDash(camelStr) {
  // 将首字母转换为小写, 兼容类似 Base64 场景
  camelStr = camelStr.charAt(0).toLowerCase() + camelStr.slice(1);
  return camelStr.replace(/([A-Z])/g, '-$1').toLowerCase()
}

function fillMenuArrayWithEmptyMenuItem(arr, index) {
  const len = arr.length
  for (let i = 0; i <= index - (len - 1); i++) {
    arr.push({
      id: '',
      name: 'empty',
      index: i,
      path: '',
      style: {},
      group: '',
      items: [],
    })
  }
}

function removeEmptyItem(arr) {
  const res = arr.filter((item) => item.name !== 'empty')
  res.forEach(menuItem => {
    addSetTabBarPage(menuItem)
    // #ifdef APP-ANDROID
    menuItem.items = removeEmptyItem(menuItem.items)
    // #endif
    // #ifndef APP-ANDROID
    menuItem.items = removeEmptyItem(menuItem.items)
    // #endif
  })
  return res
}

function addSetTabBarPage(menuItem) {
  const { id, name } = menuItem
  if (id == 'page' && name == '页面和路由') {
    menuItem.items.push({
      id: 'set-tab-bar',
      name: '设置 TabBar',
      index: 0,
      path: 'set-tab-bar',
      style: {
        navigationBarTitleText: '设置 TabBar'
      },
      group: null,
      items: []
    })
  }
}
