//! 글로벌 단축키 7종 — 사용자 재지정 가능 바인딩 (CONTRACT_V4 §2.1).
//!
//! 기본값은 포토샵·클립스튜디오의 Ctrl+Alt 조합과 겹치지 않는 `Ctrl+Shift+F9~F12 / S / R / Up`.
//! 각 액션은 개별로 파싱·중복 검사·OS 등록되며, 하나가 실패해도 나머지는 계속 등록된다.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::AppHandle;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GlobalShortcutAction {
    TogglePlay,
    PrevCard,
    NextCard,
    ToggleClickThrough,
    ToggleBookmark,
    RestartCard,
    ExtendTime,
}

impl GlobalShortcutAction {
    pub const ALL: [GlobalShortcutAction; 7] = [
        Self::TogglePlay,
        Self::PrevCard,
        Self::NextCard,
        Self::ToggleClickThrough,
        Self::ToggleBookmark,
        Self::RestartCard,
        Self::ExtendTime,
    ];
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct GlobalShortcutBindings {
    pub toggle_play: String,
    pub prev_card: String,
    pub next_card: String,
    pub toggle_click_through: String,
    pub toggle_bookmark: String,
    pub restart_card: String,
    pub extend_time: String,
}

impl GlobalShortcutBindings {
    /// 포토샵/클스 비충돌 기본값.
    pub fn defaults() -> Self {
        Self {
            toggle_play: "Ctrl+Shift+F9".into(),
            prev_card: "Ctrl+Shift+F10".into(),
            next_card: "Ctrl+Shift+F11".into(),
            toggle_click_through: "Ctrl+Shift+F12".into(),
            toggle_bookmark: "Ctrl+Shift+S".into(),
            restart_card: "Ctrl+Shift+R".into(),
            extend_time: "Ctrl+Shift+Up".into(),
        }
    }

    /// 타블렛 익스프레스키 매핑용 F13~F19 프리셋 — 프리셋 적용은 프론트(`EXPRESSKEY_GLOBAL_SHORTCUTS`)가
    /// 하고, 여기서는 그 값이 전부 파싱·등록 가능한지 검증하는 테스트 미러로만 쓴다.
    #[cfg(test)]
    pub fn expresskey() -> Self {
        Self {
            toggle_play: "F13".into(),
            prev_card: "F14".into(),
            next_card: "F15".into(),
            toggle_click_through: "F16".into(),
            toggle_bookmark: "F17".into(),
            restart_card: "F18".into(),
            extend_time: "F19".into(),
        }
    }

    pub fn get(&self, action: GlobalShortcutAction) -> &str {
        match action {
            GlobalShortcutAction::TogglePlay => &self.toggle_play,
            GlobalShortcutAction::PrevCard => &self.prev_card,
            GlobalShortcutAction::NextCard => &self.next_card,
            GlobalShortcutAction::ToggleClickThrough => &self.toggle_click_through,
            GlobalShortcutAction::ToggleBookmark => &self.toggle_bookmark,
            GlobalShortcutAction::RestartCard => &self.restart_card,
            GlobalShortcutAction::ExtendTime => &self.extend_time,
        }
    }
}

impl Default for GlobalShortcutBindings {
    /// 누락된 JSON 필드는 해당 액션의 기본값으로 채운다(부분 객체 하위 호환).
    fn default() -> Self {
        Self::defaults()
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobalShortcutFailure {
    pub action: GlobalShortcutAction,
    pub shortcut: String,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobalShortcutStatus {
    pub enabled: bool,
    pub registered: Vec<GlobalShortcutAction>,
    pub failed: Vec<GlobalShortcutFailure>,
    pub bindings: GlobalShortcutBindings,
}

impl GlobalShortcutStatus {
    fn disabled(bindings: GlobalShortcutBindings) -> Self {
        Self {
            enabled: false,
            registered: vec![],
            failed: vec![],
            bindings,
        }
    }
}

/// 현재 OS에 등록된 단축키 id → 액션. 핸들러와 클릭 투과 안전장치가 함께 참조한다.
#[derive(Default)]
pub struct ShortcutRegistry(Mutex<HashMap<u32, GlobalShortcutAction>>);

impl ShortcutRegistry {
    fn replace(&self, entries: HashMap<u32, GlobalShortcutAction>) {
        if let Ok(mut map) = self.0.lock() {
            *map = entries;
        }
    }

    fn action_for(&self, id: u32) -> Option<GlobalShortcutAction> {
        self.0.lock().ok().and_then(|map| map.get(&id).copied())
    }

    fn contains_action(&self, action: GlobalShortcutAction) -> bool {
        self.0
            .lock()
            .map(|map| map.values().any(|a| *a == action))
            .unwrap_or(false)
    }
}

#[cfg(desktop)]
mod desktop {
    use super::*;
    use tauri::{Emitter, Manager, Runtime};
    use tauri_plugin_global_shortcut::{
        Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
    };

    /// 수식키 없이 단독으로 써도 다른 앱의 타이핑을 빼앗지 않는 키.
    fn is_safe_standalone(code: Code) -> bool {
        use Code::*;
        matches!(
            code,
            F1 | F2
                | F3
                | F4
                | F5
                | F6
                | F7
                | F8
                | F9
                | F10
                | F11
                | F12
                | F13
                | F14
                | F15
                | F16
                | F17
                | F18
                | F19
                | F20
                | F21
                | F22
                | F23
                | F24
                | Pause
                | ScrollLock
                | MediaPlayPause
                | MediaPlay
                | MediaPause
                | MediaStop
                | MediaTrackNext
                | MediaTrackPrevious
        )
    }

    fn normalize_token(token: &str) -> &str {
        match token.to_ascii_uppercase().as_str() {
            "META" | "WIN" | "WINDOWS" | "OS" => "Super",
            "CONTROL" => "Ctrl",
            "PAGEBREAK" | "BREAK" => "Pause",
            "SCROLL" => "ScrollLock",
            _ => token,
        }
    }

    /// `"Ctrl+Shift+F9"`, `"F13"`, `"Alt+1"`, `"Pause"`, `"Ctrl+Alt+Right"` 등을 안전하게 파싱한다.
    /// 수식키만 있는 조합, 알 수 없는 키, 그리고 Ctrl/Alt/Win 없이 타이핑 키를 가로채는 조합은 거부한다.
    pub fn parse_shortcut_str(raw: &str) -> Result<Shortcut, String> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Err("empty shortcut".into());
        }
        let tokens: Vec<&str> = trimmed.split('+').map(str::trim).collect();
        if tokens.iter().any(|t| t.is_empty()) {
            return Err(format!("invalid shortcut format: {trimmed}"));
        }
        let normalized = tokens
            .iter()
            .map(|t| normalize_token(t))
            .collect::<Vec<_>>()
            .join("+");
        let shortcut: Shortcut = normalized
            .parse()
            .map_err(|e| format!("cannot parse \"{trimmed}\": {e}"))?;
        let strong = Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER;
        if !shortcut.mods.intersects(strong) && !is_safe_standalone(shortcut.key) {
            return Err(format!(
                "\"{trimmed}\" needs Ctrl, Alt or Win (it would block typing in other apps)"
            ));
        }
        Ok(shortcut)
    }

    pub(super) struct Planned {
        pub action: GlobalShortcutAction,
        pub label: String,
        pub shortcut: Shortcut,
    }

    /// 파싱·중복 검사. OS 등록 이전 단계라 순수 함수로 테스트한다.
    pub(super) fn plan_bindings(
        bindings: &GlobalShortcutBindings,
    ) -> (Vec<Planned>, Vec<GlobalShortcutFailure>) {
        let mut planned: Vec<Planned> = Vec::new();
        let mut failed = Vec::new();
        for action in GlobalShortcutAction::ALL {
            let label = bindings.get(action).trim().to_string();
            match parse_shortcut_str(&label) {
                Ok(shortcut) => {
                    if let Some(first) = planned.iter().find(|p| p.shortcut.id() == shortcut.id()) {
                        failed.push(GlobalShortcutFailure {
                            action,
                            shortcut: label,
                            reason: format!("duplicate of {:?}", first.action),
                        });
                    } else {
                        planned.push(Planned {
                            action,
                            label,
                            shortcut,
                        });
                    }
                }
                Err(reason) => failed.push(GlobalShortcutFailure {
                    action,
                    shortcut: label,
                    reason,
                }),
            }
        }
        (planned, failed)
    }

    /// 계획된 키를 하나씩 등록한다. 실패는 개별 기록하고 계속 진행한다.
    pub(super) fn register_planned(
        planned: Vec<Planned>,
        mut failed: Vec<GlobalShortcutFailure>,
        bindings: GlobalShortcutBindings,
        mut register: impl FnMut(&Shortcut) -> Result<(), String>,
    ) -> (GlobalShortcutStatus, HashMap<u32, GlobalShortcutAction>) {
        let mut registered = Vec::new();
        let mut map = HashMap::new();
        for p in planned {
            match register(&p.shortcut) {
                Ok(()) => {
                    registered.push(p.action);
                    map.insert(p.shortcut.id(), p.action);
                }
                Err(reason) => failed.push(GlobalShortcutFailure {
                    action: p.action,
                    shortcut: p.label,
                    reason,
                }),
            }
        }
        // 보고 순서를 액션 순서로 맞춘다(파싱 실패와 OS 실패가 섞여도 UI가 안정적).
        let order = |a: &GlobalShortcutAction| {
            GlobalShortcutAction::ALL
                .iter()
                .position(|x| x == a)
                .unwrap_or(usize::MAX)
        };
        failed.sort_by_key(|f| order(&f.action));
        (
            GlobalShortcutStatus {
                enabled: !registered.is_empty(),
                registered,
                failed,
                bindings,
            },
            map,
        )
    }

    pub fn plugin<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
        tauri_plugin_global_shortcut::Builder::new()
            .with_handler(|app, shortcut, event| {
                if event.state != ShortcutState::Pressed {
                    return;
                }
                let Some(registry) = app.try_state::<ShortcutRegistry>() else {
                    return;
                };
                if let Some(action) = registry.action_for(shortcut.id()) {
                    if let Err(error) = app.emit("croquis-global-shortcut", action) {
                        eprintln!("Could not deliver global shortcut: {error}");
                    }
                }
            })
            .build()
    }

    /// 클릭 투과를 풀 수 있는 글로벌 키(`toggleClickThrough`)가 실제로 OS에 등록돼 있는가.
    pub fn is_click_through_escape_registered(app: &AppHandle) -> bool {
        app.try_state::<ShortcutRegistry>()
            .is_some_and(|r| r.contains_action(GlobalShortcutAction::ToggleClickThrough))
    }

    pub fn sync(
        app: AppHandle,
        enabled: bool,
        bindings: GlobalShortcutBindings,
    ) -> Result<GlobalShortcutStatus, String> {
        let manager = app.global_shortcut();
        let registry = app.state::<ShortcutRegistry>();
        let release_lock = || {
            if let Some(window) = app.get_webview_window("main") {
                crate::window_ctrl::release_click_through(&window)?;
            }
            Ok::<(), String>(())
        };
        if !enabled {
            release_lock()?;
        }
        registry.replace(HashMap::new());
        if let Err(error) = manager.unregister_all() {
            release_lock()?;
            return Err(error.to_string());
        }
        if !enabled {
            return Ok(GlobalShortcutStatus::disabled(bindings));
        }
        let (planned, failed) = plan_bindings(&bindings);
        let (status, map) = register_planned(planned, failed, bindings, |shortcut| {
            manager.register(*shortcut).map_err(|e| e.to_string())
        });
        registry.replace(map);
        if !status
            .registered
            .contains(&GlobalShortcutAction::ToggleClickThrough)
        {
            release_lock()?;
        }
        Ok(status)
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        fn all(label: &str) -> GlobalShortcutBindings {
            GlobalShortcutBindings {
                toggle_play: label.into(),
                prev_card: label.into(),
                next_card: label.into(),
                toggle_click_through: label.into(),
                toggle_bookmark: label.into(),
                restart_card: label.into(),
                extend_time: label.into(),
            }
        }

        #[test]
        fn parses_defaults_presets_and_common_forms() {
            let f9 = parse_shortcut_str("Ctrl+Shift+F9").unwrap();
            assert!(f9.matches(Modifiers::CONTROL | Modifiers::SHIFT, Code::F9));
            for (label, code) in [
                ("F13", Code::F13),
                ("F14", Code::F14),
                ("F15", Code::F15),
                ("F16", Code::F16),
                ("F17", Code::F17),
                ("F18", Code::F18),
                ("F19", Code::F19),
                ("F24", Code::F24),
                ("Pause", Code::Pause),
                ("ScrollLock", Code::ScrollLock),
            ] {
                let s = parse_shortcut_str(label).unwrap();
                assert!(s.matches(Modifiers::empty(), code), "{label}");
            }
            assert!(parse_shortcut_str("Alt+1")
                .unwrap()
                .matches(Modifiers::ALT, Code::Digit1));
            assert!(parse_shortcut_str("Ctrl+Alt+Space")
                .unwrap()
                .matches(Modifiers::CONTROL | Modifiers::ALT, Code::Space));
            assert!(parse_shortcut_str(" ctrl + alt + right ")
                .unwrap()
                .matches(Modifiers::CONTROL | Modifiers::ALT, Code::ArrowRight));
            assert!(parse_shortcut_str("Ctrl+Shift+Up")
                .unwrap()
                .matches(Modifiers::CONTROL | Modifiers::SHIFT, Code::ArrowUp));
            assert!(parse_shortcut_str("Meta+Shift+Z")
                .unwrap()
                .matches(Modifiers::SUPER | Modifiers::SHIFT, Code::KeyZ));
            assert!(parse_shortcut_str("Control+KeyA")
                .unwrap()
                .matches(Modifiers::CONTROL, Code::KeyA));
        }

        #[test]
        fn rejects_invalid_and_typing_stealing_shortcuts() {
            for bad in [
                "",
                "   ",
                "Ctrl+",
                "+F9",
                "Ctrl+Shift",
                "Shift",
                "Ctrl+Nope",
                "Ctrl+A+B",
                "S",
                "Shift+S",
                "Space",
                "Left",
                "1",
            ] {
                assert!(parse_shortcut_str(bad).is_err(), "{bad:?} should fail");
            }
        }

        #[test]
        fn default_and_expresskey_presets_plan_without_failures() {
            for preset in [
                GlobalShortcutBindings::defaults(),
                GlobalShortcutBindings::expresskey(),
            ] {
                let (planned, failed) = plan_bindings(&preset);
                assert_eq!(planned.len(), 7);
                assert!(failed.is_empty(), "{failed:?}");
            }
        }

        #[test]
        fn duplicates_and_parse_errors_fail_individually() {
            let mut b = GlobalShortcutBindings::expresskey();
            b.next_card = "f13".into(); // same key as togglePlay
            b.extend_time = "Ctrl+Bogus".into();
            let (planned, failed) = plan_bindings(&b);
            assert_eq!(planned.len(), 5);
            assert_eq!(
                failed.iter().map(|f| f.action).collect::<Vec<_>>(),
                [
                    GlobalShortcutAction::NextCard,
                    GlobalShortcutAction::ExtendTime
                ]
            );
            assert!(failed[0].reason.contains("duplicate"));
            assert_eq!(failed[0].shortcut, "f13");

            let (planned, failed) = plan_bindings(&all("F13"));
            assert_eq!(planned.len(), 1);
            assert_eq!(failed.len(), 6);
        }

        #[test]
        fn os_conflicts_are_reported_and_others_still_register() {
            let bindings = GlobalShortcutBindings::defaults();
            let (planned, failed) = plan_bindings(&bindings);
            let taken = parse_shortcut_str("Ctrl+Shift+F12").unwrap().id();
            let (status, map) = register_planned(planned, failed, bindings, |s| {
                if s.id() == taken {
                    Err("HotKey already registered".into())
                } else {
                    Ok(())
                }
            });
            assert!(status.enabled);
            assert_eq!(status.registered.len(), 6);
            assert!(!status
                .registered
                .contains(&GlobalShortcutAction::ToggleClickThrough));
            assert_eq!(
                status.failed,
                [GlobalShortcutFailure {
                    action: GlobalShortcutAction::ToggleClickThrough,
                    shortcut: "Ctrl+Shift+F12".into(),
                    reason: "HotKey already registered".into(),
                }]
            );
            assert_eq!(map.len(), 6);
            let play = parse_shortcut_str("Ctrl+Shift+F9").unwrap().id();
            assert_eq!(map.get(&play), Some(&GlobalShortcutAction::TogglePlay));

            let bindings = GlobalShortcutBindings::defaults();
            let (planned, failed) = plan_bindings(&bindings);
            let (status, map) = register_planned(planned, failed, bindings, |_| Err("busy".into()));
            assert!(!status.enabled);
            assert_eq!(status.failed.len(), 7);
            assert!(map.is_empty());
        }

        #[test]
        fn registry_tracks_click_through_escape() {
            let registry = ShortcutRegistry::default();
            assert!(!registry.contains_action(GlobalShortcutAction::ToggleClickThrough));
            let id = parse_shortcut_str("F16").unwrap().id();
            registry.replace(HashMap::from([(
                id,
                GlobalShortcutAction::ToggleClickThrough,
            )]));
            assert!(registry.contains_action(GlobalShortcutAction::ToggleClickThrough));
            assert_eq!(
                registry.action_for(id),
                Some(GlobalShortcutAction::ToggleClickThrough)
            );
            registry.replace(HashMap::new());
            assert!(!registry.contains_action(GlobalShortcutAction::ToggleClickThrough));
        }
    }
}

#[cfg(desktop)]
pub use desktop::{is_click_through_escape_registered, plugin};

#[tauri::command]
pub fn sync_global_shortcuts(
    app: AppHandle,
    enabled: bool,
    bindings: Option<GlobalShortcutBindings>,
) -> Result<GlobalShortcutStatus, String> {
    let bindings = bindings.unwrap_or_default();
    #[cfg(desktop)]
    {
        desktop::sync(app, enabled, bindings)
    }
    #[cfg(not(desktop))]
    {
        let _ = app;
        if enabled {
            Err("Global shortcuts require a desktop window".into())
        } else {
            Ok(GlobalShortcutStatus::disabled(bindings))
        }
    }
}

#[cfg(test)]
mod dto_tests {
    use super::*;

    #[test]
    fn bindings_serialize_camel_case_and_fill_missing_fields() {
        let json = serde_json::to_value(GlobalShortcutBindings::defaults()).unwrap();
        assert_eq!(json["togglePlay"], "Ctrl+Shift+F9");
        assert_eq!(json["toggleClickThrough"], "Ctrl+Shift+F12");
        assert_eq!(json["extendTime"], "Ctrl+Shift+Up");

        let partial: GlobalShortcutBindings =
            serde_json::from_str(r#"{"togglePlay":"F13","nextCard":"F15"}"#).unwrap();
        assert_eq!(partial.toggle_play, "F13");
        assert_eq!(partial.next_card, "F15");
        assert_eq!(partial.restart_card, "Ctrl+Shift+R");

        assert_eq!(
            serde_json::to_value(GlobalShortcutAction::ToggleClickThrough).unwrap(),
            "toggleClickThrough"
        );
        let failure = GlobalShortcutFailure {
            action: GlobalShortcutAction::ExtendTime,
            shortcut: "X".into(),
            reason: "r".into(),
        };
        assert_eq!(
            serde_json::to_value(failure).unwrap(),
            serde_json::json!({"action":"extendTime","shortcut":"X","reason":"r"})
        );
    }
}
