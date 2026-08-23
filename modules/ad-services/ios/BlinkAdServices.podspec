require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', '..', '..', 'package.json')))

# Named BlinkAdServices, not AdServices: a pod called AdServices collides with
# Apple's own AdServices framework and the Swift import in AdServicesModule
# resolves to the pod instead of the system framework.
Pod::Spec.new do |s|
  s.name           = 'BlinkAdServices'
  s.version        = package['version'] || '1.0.0'
  s.summary        = 'Apple Search Ads (AdServices) attribution token bridge'
  s.description    = 'Exposes AAAttribution.attributionToken() to JavaScript.'
  s.author         = 'BlinkMoney'
  s.homepage       = 'https://blinkmoney.in'
  s.license        = { type: 'Proprietary' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Weak-linked: AdServices is absent below iOS 14.3, and the module guards its
  # own availability at runtime.
  s.weak_frameworks = 'AdServices'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
