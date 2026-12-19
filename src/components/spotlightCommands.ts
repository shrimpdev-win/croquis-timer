import { useT, LANG_OPTIONS, type MessageKey } from '../i18n';
import { searchCommands, type Searchable } from '../lib/spotlight';
import type { SoundMode } from '../types/croquis';
import type { IconId } from './Icons';
import { MOD_KEY, PRESET_SECONDS, gridKey, routineCardCount, routineName, routineTotalSec, type CroquisApp } from './shared';

export type SpotGroup = 'library' | 'timer' | 'view' | 'app';

export const SPOT_GROUP_LABEL: Record<SpotGroup, MessageKey> = {
  library: 'spotlight.group.library',
  timer: 'spotlight.group.timer',
  view: 'spotlight.group.view',
  app: 'spotlight.group.app',
};

export interface SpotCommand extends Searchable {
  id: string;
  group: SpotGroup;
  icon: IconId;
  shortcut?: string;
  /** Live state pill: on/off toggles, the active preset, the grid in use. */
  state?: { on: boolean; label: string };
  disabled?: boolean;
  run: () => void;
}

type T = ReturnType<typeof useT>;
const SOUND_ORDER: ReadonlyArray<SoundMode> = ['off', 'transition', 'full'];

/**
 * Every core action as one flat, searchable list. Titles come from i18n; `keywords` are hidden
 * bilingual search aliases (ko + en) so `gray` works in Korean and `흑백` works in English.
 */
export function buildSpotlightCommands(app: CroquisApp, { t, fmtDur, fmtNum, fmtTotal, lang }: T): SpotCommand[] {
  const onOff = (on: boolean) => ({ on, label: on ? t('spotlight.on') : t('spotlight.off') });
  const activePill = (on: boolean) => (on ? { on: true, label: t('spotlight.active') } : undefined);
  const noItems = !app.hasItems;
  const item = app.currentItem;
  const cmds: SpotCommand[] = [];

  // ---- Library ----
  cmds.push(
    { id: 'pick-folder', group: 'library', icon: 'i-folder', title: t('library.pickFolder'), shortcut: `${MOD_KEY}+O`,
      keywords: 'open folder 폴더 열기 선택 library 라이브러리', run: () => void app.pickFolder() },
    { id: 'pick-files', group: 'library', icon: 'i-image', title: t('library.pickFiles'),
      keywords: 'open images files photos 이미지 사진 파일 선택', run: () => void app.pickFiles() },
  );
  app.recentFolders.slice(0, 5).forEach((rf, i) => {
    cmds.push({ id: `recent-${i}`, group: 'library', icon: rf.kind === 'files' ? 'i-image' : 'i-folder',
      title: t('spotlight.cmd.openRecent', { name: rf.name }), subtitle: t('library.count', { n: fmtNum(rf.count) }),
      keywords: `recent 최근 폴더 ${rf.name}`, run: () => void app.openRecent(rf) });
  });
  cmds.push(
    { id: 'library', group: 'library', icon: 'i-folder', title: t('spotlight.cmd.library'),
      keywords: 'library recent order subfolders 라이브러리 최근 순서 하위 폴더', run: () => app.setLibraryPopoverOpen(true) },
    { id: 'shuffle', group: 'library', icon: 'i-swap', title: t('library.shuffle'), state: onOff(app.shuffle),
      keywords: 'shuffle random order 셔플 무작위 섞기 순서', run: () => app.setShuffle(!app.shuffle) },
    { id: 'recap', group: 'library', icon: 'i-recap', title: t('spotlight.cmd.recap'), disabled: app.sessionDrawnCount === 0,
      subtitle: t('spotlight.cmd.recapSub', { n: fmtNum(app.sessionDrawnCount) }),
      keywords: 'recap summary session result stats 리캡 요약 완주 결과 통계 세션', run: app.showRecap },
  );

  // ---- Timer & session ----
  for (const s of PRESET_SECONDS) {
    const m = s / 60;
    cmds.push({ id: `preset-${s}`, group: 'timer', icon: 'i-timer', title: t('spotlight.cmd.preset', { dur: fmtDur(s) }),
      state: activePill(app.timerMode === 'single' && app.duration === s),
      keywords: `${s}s ${s}초 ${m >= 1 ? `${m}m ${m}분 ${m}min` : ''} preset single timer 프리셋 단일 타이머 크로키 gesture`,
      run: () => app.setDuration(s) });
  }
  cmds.push(
    { id: 'mode-single', group: 'timer', icon: 'i-timer', title: t('spotlight.cmd.single'), state: activePill(app.timerMode === 'single'),
      keywords: 'single timer mode 단일 타이머 모드 전환', run: () => app.setTimerMode('single') },
    { id: 'mode-class', group: 'timer', icon: 'i-class', title: t('spotlight.cmd.class'), state: activePill(app.timerMode === 'class'),
      keywords: 'class routine curriculum mode 클래스 루틴 커리큘럼 모드 전환', run: () => app.setTimerMode('class') },
  );
  app.routines.forEach((r, i) => {
    cmds.push({ id: `routine-${i}`, group: 'timer', icon: 'i-class', title: routineName(r, t, fmtTotal),
      subtitle: t('timer.total', { count: fmtNum(routineCardCount(r)), time: fmtTotal(routineTotalSec(r)) }),
      state: activePill(app.timerMode === 'class' && app.routineIndex === i),
      keywords: 'class routine 클래스 루틴 커리큘럼', run: () => { app.selectRoutine(i); app.setTimerMode('class'); } });
  });
  cmds.push(
    { id: 'edit-stages', group: 'timer', icon: 'i-edit', title: t('spotlight.cmd.editStages'), shortcut: 'B',
      keywords: 'edit stages class editor 단계 편집 클래스 커리큘럼 수정', run: app.openSidebarToClassEditor },
    { id: 'start-class', group: 'timer', icon: 'i-play', title: app.isClassActive ? t('timer.restartRoutine') : t('timer.startRoutine'),
      disabled: noItems, keywords: 'start class routine begin restart 클래스 시작 처음부터 다시', run: app.startClass },
    { id: 'play', group: 'timer', icon: app.running ? 'i-pause' : 'i-play', title: app.running ? t('control.pause') : t('control.play'),
      shortcut: 'Space', disabled: noItems, state: app.running ? { on: true, label: t('timer.running') } : undefined,
      keywords: 'play pause start stop resume 재생 일시정지 정지 시작 멈춤', run: app.togglePlay },
    { id: 'next', group: 'timer', icon: 'i-next', title: t('control.next'), shortcut: '→', disabled: noItems,
      keywords: 'next skip forward 다음 넘기기 건너뛰기', run: () => app.stepCard(1) },
    { id: 'prev', group: 'timer', icon: 'i-prev', title: t('control.prev'), shortcut: '←', disabled: noItems,
      keywords: 'previous back 이전 뒤로', run: () => app.stepCard(-1) },
    { id: 'restart-card', group: 'timer', icon: 'i-reset', title: t('control.reset'), shortcut: 'R', disabled: noItems,
      keywords: 'reset restart card 리셋 초기화 다시 처음', run: app.restartCard },
    { id: 'extend', group: 'timer', icon: 'i-plus', title: t('ribbon.extend15'), shortcut: '↑', disabled: noItems,
      keywords: 'extend more time add 15 연장 추가 시간 더', run: () => app.extendTimer(15) },
    { id: 'countdown', group: 'timer', icon: 'i-timer', title: t('timer.startCountdown'), state: onOff(app.startCountdownEnabled),
      keywords: '321 countdown ready prep 카운트다운 준비 3초', run: () => app.setStartCountdownEnabled(!app.startCountdownEnabled) },
    { id: 'auto-advance', group: 'timer', icon: 'i-next', title: t('timer.autoAdvance'), state: onOff(app.autoAdvance),
      keywords: 'auto advance next automatic 자동 넘김 다음', run: () => app.setAutoAdvance(!app.autoAdvance) },
  );

  // ---- View ----
  cmds.push(
    { id: 'gray', group: 'view', icon: 'i-gray', title: t('control.gray'), shortcut: 'G', state: onOff(app.gray),
      keywords: 'gray grey grayscale mono monochrome black white 흑백 회색 모노', run: app.toggleGray },
    { id: 'compare', group: 'view', icon: 'i-value', title: t('shortcuts.compare'), shortcut: 'V', state: onOff(app.compare),
      keywords: 'value compare notan tone split 명도 비교 노탄 분할 밸류', run: app.toggleCompare },
    { id: 'flip', group: 'view', icon: 'i-flip', title: t('ribbon.flipH'), shortcut: 'F', state: onOff(app.flip),
      keywords: 'flip horizontal mirror 좌우 반전 미러 뒤집기 h', run: app.toggleFlip },
    { id: 'flip-v', group: 'view', icon: 'i-flip-v', title: t('control.flipV'), shortcut: '⇧F', state: onOff(app.flipV),
      keywords: 'flip vertical upside down 상하 반전 수직 뒤집기', run: app.toggleFlipV },
    { id: 'rotate', group: 'view', icon: 'i-rotate', title: t('control.rotate'), shortcut: 'E',
      state: app.rotation ? { on: true, label: `${app.rotation}°` } : undefined,
      keywords: 'rotate turn 90 회전 돌리기', run: () => app.rotateBy(90) },
    { id: 'grid', group: 'view', icon: 'i-grid', title: t('spotlight.cmd.grid'), shortcut: 'O',
      state: { on: app.grid !== 'off', label: t(gridKey(app.grid)) },
      keywords: 'grid overlay thirds cross golden heads guide 그리드 격자 삼분할 십자 황금비 8등신 가이드', run: app.cycleGrid },
    { id: 'zoom-reset', group: 'view', icon: 'i-reset', title: t('control.panReset'), shortcut: '0', disabled: noItems,
      keywords: 'zoom reset pan fit 확대 축소 초기화 맞춤', run: app.resetView },
    { id: 'zoom-100', group: 'view', icon: 'i-search', title: t('shortcuts.zoom100'), shortcut: '1', disabled: noItems,
      keywords: 'zoom 100 actual size 실제 크기 확대', run: app.setZoom100 },
    { id: 'zen', group: 'view', icon: 'i-zen', title: t('shortcuts.zen'), shortcut: 'Z', state: onOff(app.zen),
      keywords: 'zen focus immersive fullscreen 집중 몰입 젠 전체', run: app.toggleZen },
    { id: 'mini', group: 'view', icon: 'i-mini', title: t('titlebar.mini'), shortcut: 'M',
      keywords: 'mini pip picture window small 미니 창 작은 pip', run: () => void app.toggleMini() },
    { id: 'pin', group: 'view', icon: 'i-pin', title: t('mini.pin'), state: onOff(app.pinned),
      keywords: 'pin always on top 항상 위 고정 핀', run: app.togglePinned },
    { id: 'view-tools', group: 'view', icon: 'i-sliders', title: t('ribbon.viewTools'),
      keywords: 'view tools opacity zoom grid color 보기 도구 투명도 확대 그리드 색', run: () => app.setViewPopoverOpen(true) },
    { id: 'bookmark', group: 'view', icon: 'i-star', title: app.currentBookmarked ? t('control.bookmarkRemove') : t('control.bookmarkAdd'),
      shortcut: 'S', disabled: !item, state: app.currentBookmarked ? { on: true, label: t('spotlight.on') } : undefined,
      keywords: 'bookmark star favorite 북마크 즐겨찾기 별', run: app.toggleCurrentBookmark },
    { id: 'exclude', group: 'view', icon: 'i-eye-off', title: t('control.exclude'), shortcut: 'X', disabled: !item,
      keywords: 'hide exclude remove photo 숨기기 숨김 제외 사진', run: app.excludeCurrentItem },
  );
  if (app.isNative && item?.path) {
    cmds.push({ id: 'reveal', group: 'view', icon: 'i-reveal', title: t('control.revealFile'),
      keywords: 'reveal explorer show file folder 탐색기 파일 위치 열기', run: () => void app.revealCurrentInExplorer() });
  }

  // ---- App ----
  const nextSound = SOUND_ORDER[(SOUND_ORDER.indexOf(app.soundMode) + 1) % SOUND_ORDER.length];
  const soundLabel = (m: SoundMode) => t(m === 'off' ? 'sound.off' : m === 'transition' ? 'sound.transition' : 'sound.full');
  cmds.push(
    { id: 'theme', group: 'app', icon: app.theme === 'dark' ? 'i-sun' : 'i-moon',
      title: app.theme === 'dark' ? t('titlebar.themeToLight') : t('titlebar.themeToDark'),
      keywords: 'theme dark light mode appearance 테마 다크 라이트 모드 밝게 어둡게', run: app.toggleTheme },
    { id: 'sound', group: 'app', icon: 'i-volume', title: t('sound.mode'), subtitle: `→ ${soundLabel(nextSound)}`,
      state: { on: app.soundMode !== 'off', label: soundLabel(app.soundMode) },
      keywords: 'sound alert beep mute volume 소리 알림 음소거 비프', run: () => app.setSoundMode(nextSound) },
    { id: 'settings', group: 'app', icon: 'i-gear', title: t('settings.open'),
      keywords: 'settings preferences options language 설정 환경 옵션 언어', run: () => app.setLangMenuOpen(true) },
    { id: 'shortcuts', group: 'app', icon: 'i-keyboard', title: t('shortcuts.openSheet'), shortcut: '?',
      keywords: 'shortcuts keyboard keys help 단축키 키보드 도움말', run: () => app.setShortcutsModalOpen(true) },
    { id: 'global-shortcuts', group: 'app', icon: 'i-keyboard', title: t('shortcuts.globalToggle'), state: onOff(app.globalShortcuts),
      keywords: 'global shortcuts hotkeys 글로벌 단축키 전역', run: () => void app.setGlobalShortcuts(!app.globalShortcuts) },
  );
  for (const o of LANG_OPTIONS) {
    if (o.code === lang) continue;
    cmds.push({ id: `lang-${o.code}`, group: 'app', icon: 'i-arrow-right', title: `${t('titlebar.language')} · ${o.nativeName}`,
      keywords: `language 언어 ${o.code} ${o.shortCode} ${o.nativeName}`, run: () => app.setLang(o.code) });
  }
  return cmds;
}

/** Filters out unavailable actions and ranks by the Hangul-aware fuzzy scorer. */
export function filterSpotlight(cmds: ReadonlyArray<SpotCommand>, query: string): SpotCommand[] {
  return searchCommands(cmds.filter((c) => !c.disabled), query);
}
