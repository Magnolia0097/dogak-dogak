# DoGak DoGak (도각도각)

8×8 블록 퍼즐 게임을 **Capacitor Android 앱**으로 감싸고, **GitHub Actions**에서 APK(디버그)와
AAB(릴리스)를 자동으로 빌드하는 저장소입니다. 게임 본체는 `www/index.html` 한 파일이며,
원본 미니앱 파일(`block-puzzle/index.html`)은 별도로 유지됩니다.

| 항목 | 값 |
| --- | --- |
| 앱 이름 | DoGak DoGak |
| 패키지(appId) | `com.magnolia0097.dogakdogak` |
| 웹 번들 | `www/` (`index.html`, `privacy.html`) |
| Capacitor | 9.1.0 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) |
| AdMob 플러그인 | `@capacitor-community/admob` 9.0.0 |
| Android 빌드 | Node.js 24+, JDK 21, compileSdk/targetSdk 37, minSdk 26 |
| CI | `.github/workflows/android-build.yml` → `scripts/ci-build.sh` |

> Capacitor 9는 **Node.js 24 이상**이 필요합니다. 워크플로가 Node 22로 도는 경우에도
> `scripts/ci-build.sh`가 Node 24를 자동으로 내려받아 사용합니다.

## 구조

```
.
├─ www/
│  ├─ index.html        # 게임 (block-puzzle/index.html 기반 + AdMob 연동)
│  └─ privacy.html      # 앱 내 개인정보처리방침
├─ scripts/
│  ├─ ci-build.sh       # CI 빌드 전체 흐름 (npm install → cap → gradle)
│  ├─ check-web.mjs     # 웹 번들 사전 검사 (인라인 스크립트 파싱, AdMob 훅 확인)
│  └─ prepare-android.mjs # AndroidManifest에 AdMob 앱 ID 주입 (+선택: 릴리스 서명)
├─ capacitor.config.json
├─ package.json
├─ PRIVACY_POLICY.md
└─ .github/workflows/android-build.yml
```

`android/` 폴더는 저장소에 커밋하지 않습니다. CI가 매 빌드마다 `npx cap add android`(있으면
`npx cap sync android`)로 생성하므로, 네이티브 설정 변경은 `capacitor.config.json`이나
`scripts/prepare-android.mjs`에서 합니다.

## 광고 연동 방식

`www/index.html`은 두 가지 모드로 동작합니다.

1. **네이티브 앱(Android)**: `window.Capacitor.isNativePlatform()`이 `true`이고
   `Capacitor.Plugins.AdMob`이 있으면
   - 앱 시작 시 동의(UMP) → `AdMob.initialize()` → 하단 **배너 광고**(`BOTTOM_CENTER`, `ADAPTIVE_BANNER`)
   - **보상형 광고** 3곳: 블록 교체 소진 시, 블록 회전 소진 시(회전 +1), 게임오버 시 중앙 3×3 비우기 이어하기
   - 광고를 끝까지 보지 않고 닫으면 보상을 지급하지 않고 안내 문구만 표시
2. **웹 / 미니앱(브라우저)**: AdMob 플러그인이 없으므로 기존 **체험 모드** 그대로
   (광고 없이 즉시 보상, 블록 교체는 원래처럼 횟수가 0이면 비활성화)

광고 단위 ID는 `www/index.html`의 `AD_UNITS`에 모여 있습니다. 현재는 Google 공식 테스트 ID입니다.

```
appId     ca-app-pub-3940256099942544~3347511713
rewarded  ca-app-pub-3940256099942544/5224354917
banner    ca-app-pub-3940256099942544/6300978111
```

## 출시 전에 바꿔야 할 것

1. **AdMob 실제 ID**: AdMob 콘솔에서 앱 등록 후 발급되는 앱 ID/광고 단위 ID로 `AD_UNITS`를 교체합니다.
   앱 ID는 저장소 Settings → Secrets and variables → Actions → **Variables**에 `ADMOB_APP_ID`로 넣어도
   CI가 AndroidManifest에 자동 주입합니다(`ca-app-pub-xxxxxxxx~yyyyyyyy` 형식).
2. **업로드 키(서명)**: Play 콘솔 업로드용 AAB는 서명이 필요합니다. 아래 시크릿을 등록하면 CI가
   `android/app/build.gradle`에 서명 설정을 넣고 서명된 AAB를 만듭니다.
   - `ANDROID_KEYSTORE_BASE64` : `base64 -w0 upload-keystore.jks`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`

   시크릿이 없으면 `bundleRelease`는 **서명되지 않은** AAB를 만듭니다(빌드 자체는 성공).
3. **개인정보처리방침 URL**: Play 콘솔 등록 시 공개 URL이 필요합니다. 이 저장소는 비공개이므로
   GitHub Pages로 바로 공개할 수 없습니다. `PRIVACY_POLICY.md` 내용을 공개 위치(예: 공개 Gist,
   Notion 공개 페이지, 개인 블로그)에 올리고 그 URL을 등록하거나, 이 저장소를 공개로 전환해
   Pages를 켜는 방법이 있습니다.
4. **Data safety 작성**: Play 콘솔의 데이터 보안 섹션에서 "광고 ID" 수집·이용, "기기 또는 기타 ID"를
   신고해야 합니다(AdMob 사용 시 필수).
5. **앱 아이콘/스플래시**: 현재 Capacitor 기본 아이콘입니다. `@capacitor/assets`로 교체할 수 있습니다.

## 로컬 빌드

```bash
npm install
npx cap add android
node scripts/prepare-android.mjs
cd android && ./gradlew assembleDebug      # 디버그 APK
cd android && ./gradlew bundleRelease      # 릴리스 AAB
```

필요 환경: Node.js 20+, JDK 21, Android SDK (compileSdk 37).

## CI 사용법

- `main` 브랜치에 push하거나 Actions 탭에서 **Android Build → Run workflow**로 수동 실행합니다.
- 워크플로는 얇게 유지하고(체크아웃·Node/JDK 설정·아티팩트 업로드) 실제 빌드는 `scripts/ci-build.sh`가 합니다:
  1. Node 24 확인(없으면 내려받기) → `npm install`
  2. `node scripts/check-web.mjs` 웹 번들 검사
  3. `npx cap add android` (있으면 `cap sync`)
  4. 러너의 `sdkmanager`로 platform-tools / platforms;android-37 설치 (라이선스 동의)
  5. `node scripts/prepare-android.mjs` — AdMob 앱 ID 주입, (시크릿 있으면) 서명 설정
  6. `./gradlew assembleDebug` → `app-debug.apk`
  7. `./gradlew bundleRelease` → `app-release.aab`
- 성공하면 실행 페이지 하단 Artifacts에서 `dogak-dogak-android-<run_number>`를 내려받습니다.
  - `apk/debug/app-debug.apk` — 기기에 바로 설치해 테스트(디버그 키로 서명됨)
  - `bundle/release/app-release.aab` — Play 콘솔 업로드용(서명 시크릿 설정 시 서명됨, 없으면 unsigned)
- CLI로 받기:

```bash
gh run list -R Magnolia0097/dogak-dogak
gh run watch -R Magnolia0097/dogak-dogak
gh run download -R Magnolia0097/dogak-dogak -n dogak-dogak-android-<run_number>
```
