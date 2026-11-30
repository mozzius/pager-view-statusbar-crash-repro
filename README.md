# pager-view status bar crash repro

Minimal repro for an iOS crash in `react-native-pager-view` 10.0.3:

```
*** Terminating app due to uncaught exception 'NSGenericException',
reason: '*** Collection <__NSArrayM: 0x...> was mutated while being enumerated.'
  __NSFastEnumerationMutationHandler
  -[UIViewController _recursiveUpdateContentOverlayInsetsFromParentIfNecessary]
  -[UIViewController _sceneSettingsSafeAreaInsetsDidChangeForWindow:]
  -[UIWindow _sceneSettingsSafeAreaInsetsDidChange]
  -[UIStatusBarManager _updateStatusBarAppearanceWithClientSettings:...]
  ...
  +[RCTStatusBarAppearance setHidden:withAnimation:]
```

Expo SDK 58, React Native 0.88.1 (New Architecture), react-native-screens 4.30.1,
@react-navigation/native-stack 7, react-native-pager-view 10.0.3.

## Run

```sh
npm install
npx expo run:ios --device "iPad (A16)"   # any iPad or iPhone SE simulator
```

Press **Crash** in the overlay at the bottom (or **Auto**). It crashes within
a few presses.

It has to be an iPad or a Touch ID iPhone (iPhone SE): only there does
hiding or showing the status bar change the top safe area inset. On Face ID
iPhones the inset stays the same, so nothing happens.

## What happens

1. `StatusBar.setHidden` changes the top safe area, so UIKit walks the view
   controller tree to update insets
   (`_recursiveUpdateContentOverlayInsetsFromParentIfNecessary`), enumerating
   each controller's `children`.
2. In that walk, the native-stack screen's `safeAreaInsetsDidChange` makes
   react-native-screens' `SafeAreaView` (native-stack renders one on iOS 26+)
   dispatch an `unstable_Immediate` state update. That commits the shadow tree
   and mounts the latest React revision synchronously, inside the walk.
3. That revision contains a newly mounted `PagerView`. Its
   `PagerViewProvider.didMoveToWindow()` → `setupView()` calls
   `addChild(hostingController)` on the root view controller, whose
   `children` UIKit is enumerating, and UIKit throws.

The overlay is outside the navigator, like an app-level image lightbox, so the
pager's hosting controller is a child of the root view controller.

To make the timing deterministic, each press first queues a 100ms sleep on the
main thread (`modules/main-thread-blocker`, a tiny local Expo module). The
status bar update then waits in the main queue behind it while React commits
the new pager, so it runs after that commit but before its mount. In a real
app, ordinary main thread work (in ours, a rotation) opens the same window, so
it crashes there without any helper.

The full lldb backtrace from the original crash (in the Bluesky app) shows the
whole chain, from `RCTStatusBarAppearance` through the UIKit walk,
`RNSScreenView safeAreaInsetsDidChange`, `RNSSafeAreaViewComponentView
updateState`, `ShadowTree::commit(mountSynchronously=true)`, and
`RCTMountingManager`, to `PagerViewProvider.setupView()` →
`addChildViewController:`.

## Regression checks for the fix

The Home screen also has a small pager, and a **Nested pagers** button that
pushes a screen with pagers inside a pager's pages. **Add page** / **Remove
page** change the outer page count. That rebuilds the outer pager and moves the
inner pagers into new page view controllers, the case from
[#1098](https://github.com/callstack/react-native-pager-view/issues/1098).
Neither is part of the crash repro; they check that the fix doesn't break
nested pagers or appearance callbacks.

## Fix

`fix/PagerViewProvider.swift` holds the patched file: the hosting controller
is attached to its first parent, and detached, on the next main queue turn
instead of inside the view callbacks. Moving it between parents stays
synchronous ([#1098](https://github.com/callstack/react-native-pager-view/issues/1098)). To try it:

```sh
cp fix/PagerViewProvider.swift node_modules/react-native-pager-view/ios/PagerViewProvider.swift
npx expo run:ios --device "iPad (A16)"
```
