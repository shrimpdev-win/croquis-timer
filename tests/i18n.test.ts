import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectSystemLang, LANG_OPTIONS, translate } from '../src/i18n';
import { ko } from '../src/i18n/locales/ko';
import { en } from '../src/i18n/locales/en';
import { ja } from '../src/i18n/locales/ja';
import { zh } from '../src/i18n/locales/zh';
import { fmtClock, fmtDuration, fmtTotal } from '../src/i18n/format';

const locales = { ko, en, ja, zh };
// Frozen keys also catch a key removed from all four dictionaries at once.
const required = {
  app: 'name tagline',
  titlebar: 'toggleSidebar language themeToDark themeToLight mini pinOn pinOff folderCount stageProgress classStepper closeSidebar',
  window: 'minimize maximize restore close',
  empty: 'title body pickFolder pickFiles formats dropActive restoring scanning noImages.title noImages.body restoreFailed.title restoreFailed.body restoreFailed.remove recent',
  library: 'section current none noneHint pickFolder pickFiles pickFolderShort pickFilesShort recent count subfolders subfoldersHint order shuffle sequential filesLabel bookmarks bookmarksOnly bookmarksCount',
  timer: 'section single class custom minutes seconds apply autoAdvance routine addStep resetRoutine total startRoutine stepName stepTime stepCount removeStep defaultStepName paused running perCard colStage colTime colCount stageCount editInSidebar repeatHint customMinUnit customSecUnit',
  view: 'section grid valueMode valueGray value3tone zoom zoomReset',
  sound: 'section alert mute',
  shortcuts: 'section play prevNext reset gray compare flip grid mini zen zoom sidebar open esc globalToggle globalHint bookmark resetView',
  control: 'play pause prev next reset duration classProgress gray compare flip grid zen more zoomReset bookmarkAdd bookmarkRemove revealFile panReset',
  grid: 'off thirds cross eight golden',
  routine: 'standard warmup step.warmup step.gesture step.quick step.form step.detail',
  stage: 'original value imageAlt valueAlt broken.title broken.body broken.choose toggleValueMode',
  mini: 'opacity frameless pin restore close clickThrough clickThroughBanner quickTime',
  notice: 'skipped unsupported corrupt unreadableDirs remaining remainingZero rescan reselect continue',
  toast: 'restored folderLoaded classDone pinOn pinOff compareGray compareOn compareOff gridChanged zenOn zenOff miniOn miniOff error.window error.scan error.settingsRead error.settingsSave error.settingsConflict allBroken bookmarkAdded bookmarkRemoved clickThroughOn clickThroughOff globalShortcutsOn globalShortcutsOff globalShortcutsPartial error.reveal error.clickThrough',
  a11y: 'progress sidebar canvas titlebar controls',
  footer: 'privacy version',
};
// CONTRACT_V4 §5 — every v4 key, frozen alongside the v3 set above.
const requiredV4 = {
  view: 'value2tone value5tone toneThreshold gridColor gridColorWhite gridColorDark gridColorAccent gridColorAuto flipV rotateLeft rotateRight zenTimer zenTimerNone zenTimerBar zenTimerBarClock',
  library: 'prioritizeUnseen seenProgress resetSeen excludedCount restoreExcluded streakSummary',
  timer: 'prepTime prepOff startCountdown autoCollapse restartRoutine nextStageBanner prepNextLabel skipPrep readyHint confirmSwitchTitle confirmSwitchBody confirmSwitchOk confirmSwitchCancel',
  sound: 'mode off transition full volume preview',
  shortcuts: 'openSheet sheetTitle appSection globalSection pressKey presetDefault presetExpress action.togglePlay action.prevCard action.nextCard action.toggleClickThrough action.toggleBookmark action.restartCard action.extendTime exclude extend flipV rotate zoomKeys zoom100 panSpace doubleClickPlay',
  recap: 'title subtitle bookmarksTitle runAgain drawBookmarks saveCard close cardSaved',
  toast: 'excluded extended seenReset shortcutSaved shortcutConflict',
  mini: 'moreMenu',
  control: 'exclude extendPlus flipV rotate',
};
const requiredV5 = {
  library: 'gallery galleryEmpty galleryPreview galleryOpenOnStage galleryBroken galleryPrev galleryNext galleryClosePreview',
  ribbon: 'timerSettings viewTools presets reset flipH miniOpacity extend15 autoClosePanels',
  spotlight: 'title chip placeholder empty',
};
const requiredKeys = [required, requiredV4, requiredV5].flatMap(groups => Object.entries(groups)
  .flatMap(([group, names]) => names.split(' ').map(name => group + '.' + name)));
const v4Slots = {
  'library.seenProgress': ['{seen}', '{total}'],
  'library.excludedCount': ['{n}'],
  'library.streakSummary': ['{days}', '{total}', '{week}'],
  'timer.nextStageBanner': ['{count}', '{dur}', '{label}'],
  'timer.confirmSwitchBody': ['{dur}'],
  'recap.subtitle': ['{count}', '{time}'],
  'toast.extended': ['{sec}'],
  'toast.shortcutConflict': ['{shortcut}'],
} as const;
// Wording the contract fixes in all four languages (terminology must not drift per locale).
const v4Exact: Record<string, [string, string, string, string]> = {
  'view.value2tone': ['2단 노탄', '2-Tone Notan', '2階調ノータン', '两阶明暗'],
  'view.value5tone': ['5단 명도', '5-Tone', '5階調', '五阶明暗'],
  'view.toneThreshold': ['명도 경계', 'Tone threshold', '明暗しきい値', '明暗阈值'],
  'view.gridColor': ['그리드 색', 'Grid color', 'グリッド色', '网格颜色'],
  'view.flipV': ['상하 반전', 'Flip vertical', '上下反転', '上下翻转'],
  'view.zenTimer': ['집중 모드 타이머', 'Zen timer', '集中モード表示', '专注模式计时'],
  'library.prioritizeUnseen': ['안 본 사진 우선', 'Unseen first', '未表示を優先', '优先未看过'],
  'library.seenProgress': ['본 사진 {seen} / {total}', 'Seen {seen} / {total}', '表示済み {seen} / {total}', '已看 {seen} / {total}'],
  'library.resetSeen': ['기록 초기화', 'Reset history', '履歴をリセット', '重置记录'],
  'library.excludedCount': ['숨긴 사진 {n}장', '{n} hidden', '非表示 {n}枚', '已隐藏 {n}张'],
  'library.restoreExcluded': ['모두 복원', 'Restore all', 'すべて復元', '全部恢复'],
  'timer.prepTime': ['장 사이 준비', 'Prep break', 'インターバル', '切换间隔'],
  'timer.prepOff': ['없음', 'Off', 'なし', '无'],
  'timer.startCountdown': ['시작 전 3초 카운트', '3s start countdown', '開始前3秒カウント', '开始前3秒倒计时'],
  'timer.autoCollapse': ['재생 시 사이드바 접기', 'Auto-hide sidebar on play', '再生時にサイドバーを閉じる', '播放时自动收起侧边栏'],
  'timer.restartRoutine': ['처음부터 다시 시작', 'Restart from beginning', '最初からやり直す', '从头重新开始'],
  'timer.prepNextLabel': ['다음 사진 준비', 'Next photo in', '次の写真まで', '下一张准备'],
  'timer.skipPrep': ['바로 시작', 'Skip', 'スキップ', '立即开始'],
  'timer.readyHint': ['준비되면 Space로 시작', 'Press Space to start', 'Spaceで開始', '按 Space 开始'],
  'shortcuts.openSheet': ['단축키 보기', 'Shortcuts', 'ショートカット一覧', '快捷键一览'],
};
// Korean wording the contract fixes (ko is the product's primary locale).
const v4Korean: Record<string, string> = {
  'control.gray': '흑백 보기', 'view.valueGray': '회색조', 'view.value3tone': '3단 명도',
  'library.streakSummary': '연속 {days}일 · 이번 주 {week}장 · 누적 {total}장',
  'timer.nextStageBanner': '다음 단계: {label} · {dur} × {count}',
  'timer.confirmSwitchTitle': '진행 중인 클래스를 종료할까요?',
  'timer.confirmSwitchBody': '현재 클래스 진행을 끝내고 {dur} 단일 타이머로 전환합니다.',
  'timer.confirmSwitchOk': '전환하기', 'timer.confirmSwitchCancel': '계속 그리기',
  'sound.mode': '알림 소리', 'sound.off': '끔', 'sound.transition': '넘김만', 'sound.full': '카운트 포함',
  'sound.volume': '음량', 'sound.preview': '미리듣기',
  'shortcuts.sheetTitle': '키보드 · 글로벌 단축키', 'shortcuts.appSection': '앱 내 단축키',
  'shortcuts.globalSection': '글로벌 단축키 (다른 앱 작업 중)', 'shortcuts.pressKey': '새 키 입력… (Esc 취소)',
  'shortcuts.presetDefault': '기본값', 'shortcuts.presetExpress': '타블렛 F13–F19',
  'shortcuts.exclude': '이 폴더에서 숨김', 'shortcuts.extend': '시간 ±15초', 'shortcuts.flipV': '상하 반전',
  'shortcuts.rotate': '90° 회전', 'shortcuts.zoomKeys': '확대·축소', 'shortcuts.zoom100': '실제 크기 100%',
  'shortcuts.panSpace': 'Space + 드래그 이동', 'shortcuts.doubleClickPlay': '캔버스 더블클릭 재생',
  'recap.title': '세션 완주!', 'recap.subtitle': '{time} · {count}장 크로키 완료',
  'recap.bookmarksTitle': '이번 세션 즐겨찾기', 'recap.runAgain': '같은 루틴 한 번 더',
  'recap.drawBookmarks': '즐겨찾기만 다시 그리기', 'recap.saveCard': '리캡 이미지 저장', 'recap.close': '닫기',
  'recap.cardSaved': '리캡 이미지를 저장했습니다',
  'toast.excluded': '사진을 숨겼습니다 (사이드바에서 복원 가능)', 'toast.seenReset': '본 사진 기록을 초기화했습니다',
  'toast.shortcutSaved': '글로벌 단축키를 저장했습니다', 'toast.shortcutConflict': '단축키 등록 실패: {shortcut}',
  'mini.moreMenu': '미니 창 옵션', 'control.exclude': '사진 숨김', 'control.extendPlus': '+15초',
  'control.flipV': '상하 반전', 'control.rotate': '90° 회전',
};
const LANG_ORDER = ['ko', 'en', 'ja', 'zh'] as const;
const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
const v3Slots = {
  'timer.stageCount': ['{n}'],
  'timer.repeatHint': ['{folder}', '{routine}'],
  'titlebar.classStepper': ['{count}', '{done}', '{dur}', '{label}', '{stage}'],
  'library.bookmarksCount': ['{n}'],
  'toast.globalShortcutsPartial': ['{keys}'],
} as const;

describe('D07 localization contract', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('ships every frozen key, with identical interpolation slots', () => {
    expect(LANG_OPTIONS.map(l => l.code).sort()).toEqual(Object.keys(locales).sort());
    const baseline = Object.keys(ko).sort() as Array<keyof typeof ko>;
    expect(baseline).toEqual(expect.arrayContaining(requiredKeys));
    for (const [lang, dictionary] of Object.entries(locales)) {
      expect(Object.keys(dictionary).sort(), lang).toEqual(baseline);
      for (const [key, slots] of Object.entries({ ...v3Slots, ...v4Slots })) {
        expect(placeholders(dictionary[key as keyof typeof ko]), lang + '/' + key).toEqual(slots);
      }
      for (const key of baseline) {
        expect(dictionary[key].trim(), lang + '/' + key).not.toBe('');
        expect(placeholders(dictionary[key]), lang + '/' + key).toEqual(placeholders(ko[key]));
      }
    }
    for (const lang of LANG_OPTIONS.map(l => l.code)) {
      expect(translate(lang, 'toast.folderLoaded', { name: 'Ref', n: 3 })).toContain('Ref');
      expect(translate(lang, 'titlebar.folderCount', { cur: 2, total: 8 })).toMatch(/2\s*\/\s*8/);
    }
  });

  it('freezes v4 terminology across all four languages', () => {
    const dict = (lang: string) => locales[lang as keyof typeof locales] as Record<string, string>;
    for (const [key, values] of Object.entries(v4Exact)) {
      LANG_ORDER.forEach((lang, i) => expect(dict(lang)[key], lang + '/' + key).toBe(values[i]));
    }
    for (const [key, value] of Object.entries(v4Korean)) expect(dict('ko')[key], 'ko/' + key).toBe(value);
    expect(dict('en')['control.gray']).toBe('Grayscale');
    expect(dict('en')['view.valueGray']).toBe('Grayscale');
    expect(dict('en')['view.value3tone']).toBe('3-Tone');
    for (const lang of LANG_ORDER) {
      expect(dict(lang)['empty.formats'], lang + '/empty.formats').toMatch(/\bAVIF\b/);
      // Each global-shortcut action label is distinct so the remap sheet never shows two identical rows.
      const actions = Object.keys(dict(lang)).filter(k => k.startsWith('shortcuts.action.')).map(k => dict(lang)[k]);
      expect(actions, lang).toHaveLength(7);
      expect(new Set(actions).size, lang).toBe(7);
      // Value-mode labels must be mutually distinguishable in the badge cycle.
      const modes = ['view.valueGray', 'view.value2tone', 'view.value3tone', 'view.value5tone'].map(k => dict(lang)[k]);
      expect(new Set(modes).size, lang).toBe(4);
    }
  });

  it('interpolates v4 recap, streak and stage-banner messages in every language', () => {
    for (const lang of LANG_ORDER) {
      const streak = translate(lang, 'library.streakSummary', { days: 4, week: 37, total: 912 });
      expect(streak, lang).toMatch(/4[\s\S]*37[\s\S]*912|4[\s\S]*912[\s\S]*37/);
      expect(streak, lang).not.toMatch(/\{\w+\}/);
      const recap = translate(lang, 'recap.subtitle', { time: '27:00', count: 18 });
      expect(recap, lang).toContain('27:00');
      expect(recap, lang).toContain('18');
      const banner = translate(lang, 'timer.nextStageBanner', { label: 'Gesture', dur: '1m', count: 6 });
      expect(banner, lang).toContain('Gesture');
      expect(banner, lang).not.toMatch(/\{\w+\}/);
      expect(translate(lang, 'toast.shortcutConflict', { shortcut: 'Ctrl+Shift+F9' }), lang).toContain('Ctrl+Shift+F9');
    }
  });

  it.each([['ko-KR','ko'], ['en-US','en'], ['ja-JP','ja'], ['zh-CN','zh'],
    ['zh-TW','zh'], ['zh-HK','zh'], ['fr-CA','en']])('detects %s as %s', (language, expected) => {
    vi.stubGlobal('navigator', { language });
    expect(detectSystemLang()).toBe(expected);
  });

  it.each([
    ['ko', '30초', '1분', '1분 30초', '27분'], ['en', '30s', '1m', '1m 30s', '27m'],
    ['ja', '30秒', '1分', '1分30秒', '27分'], ['zh', '30秒', '1分钟', '1分30秒', '27分钟'],
  ] as const)('formats durations in %s', (lang, short, minute, mixed, total) => {
    expect([30, 60, 90].map(sec => fmtDuration(sec, lang))).toEqual([short, minute, mixed]);
    expect(fmtTotal(1620, lang)).toBe(total);
    expect(fmtClock(4.1)).toBe('00:05');
  });
});
