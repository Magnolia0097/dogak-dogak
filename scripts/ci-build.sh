#!/usr/bin/env bash
# Android APK / AAB 빌드 스크립트.
# .github/workflows/android-build.yml 이 이 파일을 호출합니다.
# 워크플로 파일에 'workflows' 권한이 없어도 수정할 수 있도록 빌드 로직을 여기에 둡니다.
set -euo pipefail

echo "================ npm install ================"
npm install --no-audit --no-fund

echo "================ 웹 번들 검사 ================"
node scripts/check-web.mjs

echo "================ Android 플랫폼 준비 ================"
if [ -d android ]; then
  echo "android/ 존재 → npx cap sync android"
  npx cap sync android
else
  echo "android/ 없음 → npx cap add android"
  npx cap add android
fi

echo "================ Android SDK 패키지 ================"
COMPILE_SDK=$(sed -n 's/.*compileSdkVersion *= *\([0-9][0-9]*\).*/\1/p' android/variables.gradle | head -n1)
if [ -z "${COMPILE_SDK}" ]; then
  echo "variables.gradle 에서 compileSdkVersion 을 읽지 못했습니다." >&2
  exit 1
fi
echo "compileSdkVersion = ${COMPILE_SDK}"

# 러너 이미지에 설치된 cmdline-tools 를 직접 찾아 씁니다.
# (android-actions/setup-android 는 최신 cmdline-tools 에서 'tools' 패키지를 찾다 실패합니다)
SDKMANAGER=""
if command -v sdkmanager >/dev/null 2>&1; then
  SDKMANAGER=$(command -v sdkmanager)
else
  for base in "${ANDROID_HOME:-/usr/local/lib/android/sdk}" "${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}"; do
    for candidate in "$base"/cmdline-tools/*/bin/sdkmanager "$base"/cmdline-tools/bin/sdkmanager; do
      if [ -x "$candidate" ]; then SDKMANAGER="$candidate"; break 2; fi
    done
  done
fi

echo "ANDROID_HOME=${ANDROID_HOME:-<unset>}"
echo "sdkmanager=${SDKMANAGER:-<not found>}"
if [ -n "$SDKMANAGER" ]; then
  yes | "$SDKMANAGER" --licenses >/dev/null 2>&1 || true
  "$SDKMANAGER" "platform-tools" || true
  "$SDKMANAGER" "platforms;android-${COMPILE_SDK}" || true
  "$SDKMANAGER" "build-tools;${COMPILE_SDK}.0.0" || true
else
  echo "sdkmanager 를 찾지 못했습니다. Gradle 이 필요한 SDK 를 자동으로 받도록 둡니다."
fi

echo "================ AdMob 앱 ID 주입 / 서명 설정 ================"
node scripts/prepare-android.mjs

echo "================ assembleDebug (APK) ================"
(cd android && ./gradlew assembleDebug --no-daemon --stacktrace)

echo "================ bundleRelease (AAB) ================"
(cd android && ./gradlew bundleRelease --no-daemon --stacktrace)

echo "================ 산출물 ================"
find android/app/build/outputs -type f \( -name '*.apk' -o -name '*.aab' \) | sort
