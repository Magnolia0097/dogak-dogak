#!/usr/bin/env node
/**
 * www/ 웹 번들을 CI에서 빌드하기 전에 검사합니다.
 * - index.html 안의 인라인 스크립트가 문법적으로 유효한지
 * - AdMob 연동 훅(플러그인 탐지, 광고 단위 ID)이 들어 있는지
 * - privacy.html 이 함께 배포되는지
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const indexPath = resolve(root, 'www/index.html');
const privacyPath = resolve(root, 'www/privacy.html');

const fail = (msg) => {
  console.error(`✖ ${msg}`);
  process.exitCode = 1;
};

if (!existsSync(indexPath)) {
  fail('www/index.html 이 없습니다.');
  process.exit(1);
}
if (!existsSync(privacyPath)) {
  fail('www/privacy.html 이 없습니다.');
}

const html = readFileSync(indexPath, 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

if (scripts.length === 0) {
  fail('index.html 에 인라인 <script> 가 없습니다.');
} else {
  scripts.forEach((code, i) => {
    try {
      // 실행하지 않고 파싱만 합니다.
      new Function(code);
    } catch (err) {
      fail(`index.html 인라인 스크립트 #${i + 1} 문법 오류: ${err.message}`);
    }
  });
  console.log(`✓ 인라인 스크립트 ${scripts.length}개 파싱 성공`);
}

const required = [
  ['Capacitor.isNativePlatform 감지', 'isNativePlatform'],
  ['AdMob 플러그인 탐지', 'Plugins.AdMob'],
  ['리워드 광고 준비', 'prepareRewardVideoAd'],
  ['리워드 광고 표시', 'showRewardVideoAd'],
  ['배너 광고', 'showBanner'],
  ['테스트 앱 ID', 'ca-app-pub-3940256099942544~3347511713'],
  ['테스트 리워드 ID', 'ca-app-pub-3940256099942544/5224354917'],
  ['테스트 배너 ID', 'ca-app-pub-3940256099942544/6300978111']
];

for (const [label, needle] of required) {
  if (!html.includes(needle)) fail(`index.html 에 ${label}(${needle}) 가 없습니다.`);
}
if (!process.exitCode) console.log('✓ AdMob 연동 훅 확인');

const cfg = JSON.parse(readFileSync(resolve(root, 'capacitor.config.json'), 'utf8'));
if (cfg.appId !== 'com.magnolia0097.dogakdogak') fail(`capacitor.config.json appId 불일치: ${cfg.appId}`);
if (cfg.appName !== 'DoGak DoGak') fail(`capacitor.config.json appName 불일치: ${cfg.appName}`);
if (cfg.webDir !== 'www') fail(`capacitor.config.json webDir 불일치: ${cfg.webDir}`);
if (!process.exitCode) console.log('✓ capacitor.config.json 확인');

if (process.exitCode) {
  console.error('웹 번들 검사를 통과하지 못했습니다.');
} else {
  console.log('✓ 웹 번들 검사 통과');
}
