{
  "targets": [
    {
      "target_name": "iracing_native",
      "sources": [
        "addon.cc"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include.replace(/\\\\/g, '/')\")",
        ".."
      ],
      "libraries": [
        "Winmm.lib",
        "User32.lib"
      ],
      "msvs_settings": {
        "VCCLCompilerTool": {
          "AdditionalOptions": ["/std:c++17"]
        }
      },
      "defines": [
        "NAPI_DISABLE_CPP_EXCEPTIONS",
        "UNICODE",
        "_UNICODE"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")"
      ]
    }
  ]
}
