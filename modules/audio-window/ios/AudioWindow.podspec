Pod::Spec.new do |s|
  s.name           = 'AudioWindow'
  s.version        = '1.0.0'
  s.summary        = 'Decodes a time window of an audio file to 16 kHz mono WAV.'
  s.description    = 'Local Expo module of Booksbury used to feed whisper.rn.'
  s.license        = 'MIT'
  s.author         = 'Booksbury'
  s.homepage       = 'https://example.invalid/booksbury'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
