Pod::Spec.new do |s|
  s.name           = 'MainThreadBlocker'
  s.version        = '1.0.0'
  s.summary        = 'Blocks the main thread for a while, for the repro'
  s.description    = 'Blocks the main thread for a while, for the repro'
  s.author         = ''
  s.homepage       = 'https://github.com/mozzius/pager-view-statusbar-crash-repro'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = "**/*.{h,m,swift}"
end
