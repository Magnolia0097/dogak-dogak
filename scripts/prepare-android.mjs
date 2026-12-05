#!/usr/bin/env node
/**
 * `npx cap add android` / `npx cap sync android` 직후에 실행합니다.
 * 1) AndroidManifest.xml 에 AdMob APPLICATION_ID(meta-data)를 주입합니다.
 *    (값은 ADMOB_APP_ID 환경변수, 없으면 Google 공식 테스트 앱 ID)
 * 2) Android 키스토어 시크릿(ANDROID_KEYSTORE_BASE64 등)이 있으면
 *    릴리스 번들에 서명 설정을 추가합니다. 없으면 서명 없이 빌드합니다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const admobAppId = (process.env.ADMOB_APP_ID || TEST_APP_ID).trim();
const APP_ID_KEY = 'com.google.android.gms.ads.APPLICATION_ID';

const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
if (!existsSync(manifestPath)) {
  console.error(`✖ AndroidManifest.xml 을 찾을 수 없습니다: ${manifestPath}`);
  process.exit(1);
}

let manifest = readFileSync(manifestPath, 'utf8');

if (manifest.includes(APP_ID_KEY)) {
  manifest = manifest.replace(
    /(<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value=")[^"]*(")/,
    `$1${admobAppId}$2`
  );
  console.log(`✓ AdMob APPLICATION_ID 갱신: ${admobAppId}`);
} else {
  const applicationTag = manifest.match(/<application\b[^>]*>/);
  if (!applicationTag) {
    console.error('✖ AndroidManifest.xml 에 <application> 태그가 없습니다.');
    process.exit(1);
  }
  const meta = `\n        <meta-data android:name="${APP_ID_KEY}" android:value="${admobAppId}" />`;
  manifest = manifest.replace(applicationTag[0], `${applicationTag[0]}${meta}`);
  console.log(`✓ AdMob APPLICATION_ID 주입: ${admobAppId}`);
}

writeFileSync(manifestPath, manifest);

// ---- 선택: 릴리스 서명 설정 ----
const keystoreB64 = process.env.ANDROID_KEYSTORE_BASE64;
if (!keystoreB64) {
  console.log('· 서명 시크릿이 없어 릴리스 번들은 서명 없이(업로드 전 서명 필요) 빌드됩니다.');
  process.exit(0);
}

const gradlePath = resolve('android/app/build.gradle');
if (!existsSync(gradlePath)) {
  console.error(`✖ build.gradle 을 찾을 수 없습니다: ${gradlePath}`);
  process.exit(1);
}

const keystorePath = resolve('android/app/dogak-release.keystore');
writeFileSync(keystorePath, Buffer.from(keystoreB64, 'base64'));

let gradle = readFileSync(gradlePath, 'utf8');
const signingConfigs = `
    signingConfigs {
        release {
            storeFile file("dogak-release.keystore")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
`;

if (!gradle.includes('signingConfigs {')) {
  gradle = gradle.replace(/(\n\s*compileSdk[^\n]*\n)/, `$1${signingConfigs}`);
}

// buildTypes 안의 release 블록에만 서명 설정을 넣습니다.
if (!/signingConfig\s+signingConfigs\.release/.test(gradle)) {
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{\n)/,
    '$1            signingConfig signingConfigs.release\n'
  );
}

writeFileSync(gradlePath, gradle);
console.log('✓ 릴리스 서명 설정 추가 (android/app/dogak-release.keystore)');
