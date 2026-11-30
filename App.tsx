import {useEffect, useRef, useState} from 'react'
import {Pressable, StatusBar, StyleSheet, Text, View} from 'react-native'
import PagerView from 'react-native-pager-view'
import {NavigationContainer} from '@react-navigation/native'
import {createNativeStackNavigator} from '@react-navigation/native-stack'
import {SafeAreaProvider} from 'react-native-safe-area-context'

/*
 * Repro: "Collection <__NSArrayM> was mutated while being enumerated" in
 * -[UIViewController _recursiveUpdateContentOverlayInsetsFromParentIfNecessary]
 *
 * Run on an iPad or a Touch ID iPhone (e.g. iPhone SE) simulator. On those,
 * hiding/showing the status bar changes the top safe area inset. (On Face ID
 * iPhones it doesn't, so nothing happens there.)
 *
 * 1. Showing/hiding the status bar makes UIKit walk the view controller tree
 *    to update safe area insets, enumerating each controller's `children`.
 * 2. In that walk, the native-stack screen's `safeAreaInsetsDidChange` makes
 *    react-native-screens' SafeAreaView (rendered by native-stack on iOS 26+)
 *    send an `unstable_Immediate` state update, which commits and mounts the
 *    latest React tree synchronously, right there.
 * 3. If that tree has a newly mounted PagerView, `PagerViewProvider` calls
 *    `addChild` on the root view controller - the one whose `children` UIKit
 *    is enumerating - and UIKit throws.
 *
 * The overlay below sits outside the navigator, like an app-level image
 * lightbox, so its PagerView's hosting controller is a child of the root view
 * controller.
 */

const Stack = createNativeStackNavigator()

/**
 * Number of views mounted to keep the main thread busy, so the status bar
 * update reaches the main thread after React has committed the new PagerView
 * but before that commit has been mounted.
 */
const BUSY_VIEW_COUNT = 3000

function HomeScreen() {
  return (
    <View style={styles.home}>
      <Text style={styles.title}>Native stack screen</Text>
      <Text style={styles.body}>
        Run on an iPad or iPhone SE simulator, then press “Crash” in the overlay
        below. Each press hides or shows the status bar and remounts the
        PagerView at the same time.
      </Text>
    </View>
  )
}

function Overlay() {
  const [pagerKey, setPagerKey] = useState(0)
  const [busyKey, setBusyKey] = useState(0)
  const [presses, setPresses] = useState(0)
  const [stress, setStress] = useState(false)
  const hidden = useRef(false)

  const trigger = () => {
    setPresses(n => n + 1)
    // Mount a lot of views so the main thread is busy for a while.
    setBusyKey(k => k + 1)
    setTimeout(() => {
      // Queued on the main thread behind the busy mount...
      hidden.current = !hidden.current
      StatusBar.setHidden(hidden.current, 'fade')
      // ...while React commits a brand-new PagerView, whose mount is queued
      // behind the status bar update.
      setPagerKey(k => k + 1)
    }, 0)
  }

  useEffect(() => {
    if (!stress) return
    const id = setInterval(trigger, 400)
    return () => clearInterval(id)
  }, [stress])

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.busy} pointerEvents="none">
        {Array.from({length: BUSY_VIEW_COUNT}, (_, i) => (
          <View key={`${busyKey}-${i}`} style={styles.busyView} />
        ))}
      </View>
      <PagerView key={pagerKey} style={styles.pager} initialPage={0}>
        {['#f87171', '#60a5fa', '#34d399'].map((color, i) => (
          <View key={color} style={[styles.page, {backgroundColor: color}]}>
            <Text style={styles.pageText}>
              Page {i + 1} (pager #{pagerKey})
            </Text>
          </View>
        ))}
      </PagerView>
      <View style={styles.controls}>
        <Pressable style={styles.button} onPress={trigger}>
          <Text style={styles.buttonText}>Crash ({presses})</Text>
        </Pressable>
        <Pressable
          style={styles.button}
          onPress={() => setStress(s => !s)}>
          <Text style={styles.buttonText}>
            {stress ? 'Stop auto' : 'Auto (every 400ms)'}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <NavigationContainer>
          <Stack.Navigator>
            <Stack.Screen name="Home" component={HomeScreen} />
          </Stack.Navigator>
        </NavigationContainer>
        <Overlay />
      </View>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  root: {flex: 1},
  home: {flex: 1, padding: 24, gap: 12},
  title: {fontSize: 22, fontWeight: '700'},
  body: {fontSize: 16, lineHeight: 22},
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 320,
  },
  busy: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    opacity: 0,
  },
  busyView: {width: 1, height: 1},
  pager: {flex: 1},
  page: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  pageText: {fontSize: 20, fontWeight: '600', color: 'white'},
  controls: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    paddingBottom: 40,
    backgroundColor: 'white',
  },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#111827',
  },
  buttonText: {color: 'white', fontSize: 16, fontWeight: '600'},
})
