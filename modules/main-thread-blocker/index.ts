import {requireNativeModule} from 'expo-modules-core'

const MainThreadBlocker = requireNativeModule<{
  blockMainThread(ms: number): void
}>('MainThreadBlocker')

/**
 * Queues a block on the main thread that sleeps for `ms` milliseconds, to
 * stand in for real main-thread work (layout, image decoding, a rotation).
 * Returns immediately.
 */
export function blockMainThread(ms: number) {
  MainThreadBlocker.blockMainThread(ms)
}
