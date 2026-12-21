const { withInfoPlist } = require('expo/config-plugins');

/**
 * Purpose strings for two permissions Darbha never asks for.
 *
 * expo-image-picker is in the binary for choosing cover and site photos, and its
 * native code references the camera APIs even though the app only ever opens the
 * photo library. Apple's upload check (ITMS-90683) rejects a build whose binary
 * references a permission-gated API without the matching purpose string, whether
 * or not the prompt can ever appear. The picker's own plugin is told `false` for
 * both (which keeps CAMERA and RECORD_AUDIO out of the Android manifest) and so
 * strips these keys on iOS; this plugin puts truthful notices back.
 *
 * Mods run in reverse order of registration, so list this plugin BEFORE
 * expo-image-picker in app.json for it to run after the picker's.
 */
const NOTICES = {
  NSCameraUsageDescription:
    'Darbha does not use the camera and never asks for it. This notice exists because the photo picker the app includes references camera APIs.',
  NSMicrophoneUsageDescription:
    'Darbha does not use the microphone and never asks for it. This notice exists because the photo picker the app includes references recording APIs.',
};

module.exports = function withUnusedPermissionNotices(config) {
  return withInfoPlist(config, (cfg) => {
    for (const [key, notice] of Object.entries(NOTICES)) {
      if (!cfg.modResults[key]) cfg.modResults[key] = notice;
    }
    return cfg;
  });
};
