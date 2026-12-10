Pod::Spec.new do |s|
  s.name           = 'SekigaeLegacyStorage'
  s.version        = '1.0.0'
  s.summary        = 'Read-only access to the original Sekigae UserDefaults'
  s.description    = 'Imports saved settings from the original Swift application.'
  s.license        = { :type => 'Proprietary' }
  s.author         = 'Sekigae'
  s.homepage       = 'https://github.com/junt1458/Sekigae'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'https://github.com/junt1458/Sekigae.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.resource_bundles = {
    'SekigaeLegacyStorage_privacy' => ['PrivacyInfo.xcprivacy']
  }
end
