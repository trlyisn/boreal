require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'BorealWidgetBridge'
  s.version        = package['version']
  s.summary        = 'Dynamic App Group and WidgetKit bridge for Boreal'
  s.description    = 'Shares Boreal snapshots and drains pending widget logs across FlareStore PPQ bundle ID rewrites.'
  s.author         = 'Boreal'
  s.homepage       = 'https://github.com/boreal/boreal'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '18.0' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
