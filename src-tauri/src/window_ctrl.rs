use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{LogicalPosition, LogicalSize, Manager, Position, Size, WebviewWindow};

#[derive(Default)]
pub struct MiniInput(Mutex<MiniInputState>);

#[derive(Default)]
struct MiniInputState {
    opacity: Option<f64>,
    click_through: bool,
}

fn check_click_through(mini: bool, escape_registered: bool) -> Result<(), String> {
    if !mini {
        return Err("Click-through requires mini mode".into());
    }
    if !escape_registered {
        return Err("The click-through global shortcut is not registered".into());
    }
    Ok(())
}

pub const MIN_OPACITY: f64 = 0.20;
pub const MAX_OPACITY: f64 = 1.0;

pub const MINI_MIN_W: f64 = 240.0;
pub const MINI_MIN_H: f64 = 300.0;
/// v4: the mini cap is no longer a fixed 560×720; it grows to 70% of the monitor work area.
pub const MINI_BASE_MAX_W: f64 = 560.0;
pub const MINI_BASE_MAX_H: f64 = 720.0;
pub const MINI_MAX_RATIO: f64 = 0.70;
/// Used when the OS cannot report a work area.
pub const FALLBACK_WORK_AREA: (f64, f64) = (1920.0, 1080.0);

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WindowBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub maximized: Option<bool>,
}

/// 투명도 값을 안전 범위(0.20~1.0)로 클램핑하고 Win32 알파(0..=255)로 변환한다.
/// NaN/Infinity 입력은 창이 보이지 않게 되는 사고를 막기 위해 1.0(불투명)으로 폴백한다.
pub fn normalize_opacity(opacity: f64) -> (f64, u8) {
    if !opacity.is_finite() {
        return (MAX_OPACITY, 255);
    }
    let clamped = opacity.clamp(MIN_OPACITY, MAX_OPACITY);
    let alpha = (clamped * 255.0).round() as u8;
    (clamped, alpha)
}

fn is_valid_coord_and_size(bounds: WindowBounds) -> bool {
    bounds.x.is_finite()
        && bounds.y.is_finite()
        && bounds.width.is_finite()
        && bounds.height.is_finite()
        && bounds.x > -10_000.0
        && bounds.y > -10_000.0
        && bounds.width > 0.0
        && bounds.height > 0.0
}

/// Mini window size cap for a logical work area: `max(560, w × 0.70)` × `max(720, h × 0.70)`.
/// Invalid sizes fall back to a 1920×1080 work area.
pub fn mini_max_size(work_w: f64, work_h: f64) -> (f64, f64) {
    let valid = |v: f64| v.is_finite() && v > 0.0;
    let (w, h) = if valid(work_w) && valid(work_h) {
        (work_w, work_h)
    } else {
        FALLBACK_WORK_AREA
    };
    (
        (w * MINI_MAX_RATIO).max(MINI_BASE_MAX_W).round(),
        (h * MINI_MAX_RATIO).max(MINI_BASE_MAX_H).round(),
    )
}

/// Clamp saved mini bounds to `MINI_MIN_* ..= cap`, where `cap` comes from [`mini_max_size`].
pub fn sanitize_mini_bounds(bounds: WindowBounds, cap: (f64, f64)) -> Option<WindowBounds> {
    if !is_valid_coord_and_size(bounds) {
        return None;
    }
    let max_w = if cap.0.is_finite() {
        cap.0.max(MINI_BASE_MAX_W)
    } else {
        MINI_BASE_MAX_W
    };
    let max_h = if cap.1.is_finite() {
        cap.1.max(MINI_BASE_MAX_H)
    } else {
        MINI_BASE_MAX_H
    };
    Some(WindowBounds {
        x: bounds.x.round(),
        y: bounds.y.round(),
        width: bounds.width.clamp(MINI_MIN_W, max_w).round(),
        height: bounds.height.clamp(MINI_MIN_H, max_h).round(),
        maximized: None,
    })
}

/// The work area whose rectangle contains the centre of `bounds`, else the one it overlaps most.
pub fn work_area_for(bounds: WindowBounds, areas: &[WindowBounds]) -> Option<WindowBounds> {
    let (cx, cy) = (
        bounds.x + bounds.width / 2.0,
        bounds.y + bounds.height / 2.0,
    );
    let contains =
        |a: &WindowBounds| cx >= a.x && cx < a.x + a.width && cy >= a.y && cy < a.y + a.height;
    let overlap = |a: &WindowBounds| {
        let w = (bounds.x + bounds.width).min(a.x + a.width) - bounds.x.max(a.x);
        let h = (bounds.y + bounds.height).min(a.y + a.height) - bounds.y.max(a.y);
        w.max(0.0) * h.max(0.0)
    };
    areas.iter().find(|a| contains(a)).copied().or_else(|| {
        areas
            .iter()
            .filter(|a| overlap(a) > 0.0)
            .max_by(|a, b| overlap(a).total_cmp(&overlap(b)))
            .copied()
    })
}

pub fn sanitize_normal_bounds(bounds: WindowBounds) -> Option<WindowBounds> {
    if !is_valid_coord_and_size(bounds) {
        return None;
    }
    Some(WindowBounds {
        x: bounds.x.round(),
        y: bounds.y.round(),
        width: bounds.width.clamp(720.0, 3840.0).round(),
        height: bounds.height.clamp(480.0, 2160.0).round(),
        maximized: bounds.maximized,
    })
}

/// 대상 창 영역이 사용 가능한 모니터 중 하나 이상과 최소 가시 영역(60×40px)만큼 겹치는지 검사한다.
pub fn bounds_visible_on_rects(bounds: WindowBounds, monitors: &[WindowBounds]) -> bool {
    if monitors.is_empty() {
        return true;
    }
    monitors.iter().any(|m| {
        let overlap_w = (bounds.x + bounds.width).min(m.x + m.width) - bounds.x.max(m.x);
        let overlap_h = (bounds.y + bounds.height).min(m.y + m.height) - bounds.y.max(m.y);
        overlap_w >= 60.0 && overlap_h >= 40.0
    })
}

fn monitor_logical_rects(window: &WebviewWindow) -> Result<Vec<WindowBounds>, String> {
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    Ok(monitors
        .into_iter()
        .map(|mon| {
            let sf = mon.scale_factor().max(0.5);
            let mp = mon.position();
            let ms = mon.size();
            WindowBounds {
                x: mp.x as f64 / sf,
                y: mp.y as f64 / sf,
                width: ms.width as f64 / sf,
                height: ms.height as f64 / sf,
                maximized: None,
            }
        })
        .collect())
}

fn monitor_logical_work_areas(window: &WebviewWindow) -> Result<Vec<WindowBounds>, String> {
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    Ok(monitors.iter().map(logical_work_area).collect())
}

fn logical_work_area(mon: &tauri::Monitor) -> WindowBounds {
    let sf = mon.scale_factor().max(0.5);
    let area = mon.work_area();
    WindowBounds {
        x: area.position.x as f64 / sf,
        y: area.position.y as f64 / sf,
        width: area.size.width as f64 / sf,
        height: area.size.height as f64 / sf,
        maximized: None,
    }
}

/// Logical work area of the monitor the window is on now (1920×1080 fallback).
fn current_work_area(window: &WebviewWindow) -> (f64, f64) {
    window
        .current_monitor()
        .ok()
        .flatten()
        .map(|mon| logical_work_area(&mon))
        .filter(|a| a.width > 0.0 && a.height > 0.0)
        .map(|a| (a.width, a.height))
        .unwrap_or(FALLBACK_WORK_AREA)
}

fn capture_logical_bounds(window: &WebviewWindow) -> Result<WindowBounds, String> {
    let sf = window.scale_factor().map_err(|e| e.to_string())?.max(0.5);
    let pos = window
        .outer_position()
        .map_err(|e| format!("창 위치 확인 실패: {e}"))?;
    let size = window
        .inner_size()
        .map_err(|e| format!("창 크기 확인 실패: {e}"))?;
    Ok(WindowBounds {
        x: (pos.x as f64 / sf).round(),
        y: (pos.y as f64 / sf).round(),
        width: (size.width as f64 / sf).round(),
        height: (size.height as f64 / sf).round(),
        maximized: None,
    })
}

fn default_mini_bounds(window: &WebviewWindow) -> Result<WindowBounds, String> {
    let w = 304.0;
    let h = 424.0;
    if let Some(mon) = window.current_monitor().map_err(|e| e.to_string())? {
        let sf = mon.scale_factor().max(0.5);
        let mp = mon.position();
        let ms = mon.size();
        let mx = mp.x as f64 / sf;
        let my = mp.y as f64 / sf;
        let mw = ms.width as f64 / sf;
        let x = (mx + mw - w - 28.0).max(mx + 12.0);
        let y = my + 64.0;
        return Ok(WindowBounds {
            x,
            y,
            width: w,
            height: h,
            maximized: None,
        });
    }
    Ok(WindowBounds {
        x: 940.0,
        y: 64.0,
        width: w,
        height: h,
        maximized: None,
    })
}

#[cfg(target_os = "windows")]
pub fn apply_native_opacity(window: &WebviewWindow, opacity: f64) -> Result<(), String> {
    use windows_sys::Win32::Foundation::{GetLastError, SetLastError, HWND};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetLayeredWindowAttributes, GetWindowLongW, SetLayeredWindowAttributes, SetWindowLongW,
        SetWindowPos, GWL_EXSTYLE, LWA_ALPHA, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE, SWP_NOZORDER, WS_EX_LAYERED, WS_EX_TRANSPARENT,
    };

    let (_clamped, alpha) = normalize_opacity(opacity);
    let hwnd = window
        .hwnd()
        .map_err(|e| format!("창 핸들 확인 실패: {e}"))?
        .0 as HWND;
    if hwnd.is_null() {
        return Err("유효하지 않은 창 핸들입니다.".to_string());
    }

    unsafe {
        SetLastError(0);
        let ex_style = GetWindowLongW(hwnd, GWL_EXSTYLE);
        if ex_style == 0 && GetLastError() != 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        let set_style = |style: u32| -> Result<(), String> {
            SetLastError(0);
            if SetWindowLongW(hwnd, GWL_EXSTYLE, style as i32) == 0 && GetLastError() != 0 {
                return Err(std::io::Error::last_os_error().to_string());
            }
            Ok(())
        };
        let is_layered = (ex_style as u32 & WS_EX_LAYERED) != 0;

        if !is_layered && alpha == 255 {
            return Ok(());
        }
        let os_error = || std::io::Error::last_os_error().to_string();
        // Tao needs the layered style for hit testing, including at full opacity.
        if alpha == 255 && ex_style as u32 & WS_EX_TRANSPARENT == 0 {
            let (mut key, mut prior_alpha, mut flags) = (0, 0, 0);
            if GetLayeredWindowAttributes(hwnd, &mut key, &mut prior_alpha, &mut flags) == 0 {
                return Err(os_error());
            }
            set_style(ex_style as u32 & !WS_EX_LAYERED)?;
            if SetWindowPos(
                hwnd,
                std::ptr::null_mut(),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
            ) == 0
            {
                let error = os_error();
                set_style(ex_style as u32).map_err(|e| format!("{error}; restore style: {e}"))?;
                if SetLayeredWindowAttributes(hwnd, key, prior_alpha, flags) == 0 {
                    return Err(format!("{error}; restore opacity: {}", os_error()));
                }
                return Err(error);
            }
        } else {
            if !is_layered {
                set_style(ex_style as u32 | WS_EX_LAYERED)?;
            }
            if SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) == 0 {
                let error = os_error();
                if !is_layered {
                    set_style(ex_style as u32)
                        .map_err(|e| format!("{error}; restore style: {e}"))?;
                }
                return Err(error);
            }
        }
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn apply_native_opacity(_window: &WebviewWindow, opacity: f64) -> Result<(), String> {
    if normalize_opacity(opacity).1 == 255 {
        Ok(())
    } else {
        Err("Native opacity is unavailable on this platform".into())
    }
}

#[tauri::command]
pub fn set_window_opacity(window: WebviewWindow, opacity: f64) -> Result<(), String> {
    let input = window.state::<MiniInput>();
    let mut state = input.0.lock().map_err(|e| e.to_string())?;
    apply_native_opacity(&window, opacity)?;
    if state.opacity.is_some() {
        state.opacity = Some(opacity);
    }
    Ok(())
}

#[cfg(desktop)]
pub(crate) fn release_click_through(window: &WebviewWindow) -> Result<(), String> {
    let input = window.state::<MiniInput>();
    let mut state = input.0.lock().map_err(|e| e.to_string())?;
    window
        .set_ignore_cursor_events(false)
        .map_err(|e| e.to_string())?;
    if std::mem::take(&mut state.click_through) {
        if let Some(opacity) = state.opacity {
            apply_native_opacity(window, opacity)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn set_window_click_through(window: WebviewWindow, enabled: bool) -> Result<(), String> {
    #[cfg(desktop)]
    {
        if !enabled {
            return release_click_through(&window);
        }
        let input = window.state::<MiniInput>();
        let mut state = input.0.lock().map_err(|e| e.to_string())?;
        check_click_through(
            state.opacity.is_some(),
            crate::shortcuts::is_click_through_escape_registered(window.app_handle()),
        )?;
        window
            .set_ignore_cursor_events(true)
            .map_err(|e| e.to_string())?;
        state.click_through = true;
        // Toggling hit testing also changes the OS layered style.
        if let Some(opacity) = state.opacity {
            if let Err(e) = apply_native_opacity(&window, opacity) {
                window
                    .set_ignore_cursor_events(false)
                    .map_err(|rollback| format!("{e}; unlock: {rollback}"))?;
                state.click_through = false;
                return Err(e);
            }
        }
        Ok(())
    }
    #[cfg(not(desktop))]
    {
        let _ = window;
        if enabled {
            Err("Click-through requires a desktop window".into())
        } else {
            Ok(())
        }
    }
}

#[tauri::command]
pub fn set_window_pinned(window: WebviewWindow, pinned: bool) -> Result<(), String> {
    window
        .set_always_on_top(pinned)
        .map_err(|e| format!("항상 위 설정 실패: {e}"))
}

fn set_bounds(window: &WebviewWindow, bounds: WindowBounds) -> Result<(), String> {
    window
        .set_position(Position::Logical(LogicalPosition::new(bounds.x, bounds.y)))
        .map_err(|e| e.to_string())?;
    window
        .set_size(Size::Logical(LogicalSize::new(bounds.width, bounds.height)))
        .map_err(|e| e.to_string())
}

/// `Some(cap)` = mini limits (240×300 … cap), `None` = normal window (720×480 … unbounded).
fn set_size_limits(window: &WebviewWindow, mini_cap: Option<(f64, f64)>) -> Result<(), String> {
    let (min, max) = match mini_cap {
        Some((w, h)) => ((MINI_MIN_W, MINI_MIN_H), Some(LogicalSize::new(w, h))),
        None => ((720.0, 480.0), None),
    };
    window
        .set_min_size(Some(LogicalSize::new(min.0, min.1)))
        .map_err(|e| e.to_string())?;
    window.set_max_size(max).map_err(|e| e.to_string())
}

fn capture_restored_bounds(window: &WebviewWindow) -> Result<WindowBounds, String> {
    if window.is_minimized().map_err(|e| e.to_string())? {
        window.unminimize().map_err(|e| e.to_string())?;
    }
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    if maximized {
        window.unmaximize().map_err(|e| e.to_string())?;
    }
    match capture_logical_bounds(window) {
        Ok(bounds) => Ok(WindowBounds {
            maximized: Some(maximized),
            ..bounds
        }),
        Err(e) if maximized => {
            window
                .maximize()
                .map_err(|rollback| format!("{e}; maximize: {rollback}"))?;
            Err(e)
        }
        Err(e) => Err(e),
    }
}

// Geometry and pin changes precede opacity, so most failures can be undone
// without modifying the previous alpha value.
fn restore_after_error(
    window: &WebviewWindow,
    bounds: WindowBounds,
    mini_cap: Option<(f64, f64)>,
    pinned: bool,
    error: String,
) -> String {
    let mut errors = vec![error];
    for result in [
        window.unmaximize().map_err(|e| e.to_string()),
        set_size_limits(window, mini_cap),
        set_bounds(window, bounds),
        window.set_always_on_top(pinned).map_err(|e| e.to_string()),
    ] {
        if let Err(e) = result {
            errors.push(e);
        }
    }
    if bounds.maximized == Some(true) {
        if let Err(e) = window.maximize() {
            errors.push(e.to_string());
        }
    }
    errors.join("; ")
}

#[tauri::command]
pub fn enter_mini_mode(
    window: WebviewWindow,
    mini_bounds: Option<WindowBounds>,
    pinned: bool,
    opacity: f64,
) -> Result<WindowBounds, String> {
    let monitors = monitor_logical_rects(&window)?;
    let work_areas = monitor_logical_work_areas(&window).unwrap_or_default();
    let here = current_work_area(&window);
    // Cap by the work area the saved mini window lands on; otherwise by the current monitor.
    let cap_for = |b: WindowBounds| {
        work_area_for(b, &work_areas)
            .map(|a| mini_max_size(a.width, a.height))
            .unwrap_or_else(|| mini_max_size(here.0, here.1))
    };
    let (target, cap) = match mini_bounds.and_then(|b| {
        let cap = cap_for(b);
        sanitize_mini_bounds(b, cap)
            .filter(|b| bounds_visible_on_rects(*b, &monitors))
            .map(|b| (b, cap))
    }) {
        Some(found) => found,
        None => (default_mini_bounds(&window)?, mini_max_size(here.0, here.1)),
    };
    let old_pin = window.is_always_on_top().map_err(|e| e.to_string())?;
    let normal = capture_restored_bounds(&window)?;
    let transition = || {
        set_size_limits(&window, Some(cap))?;
        set_bounds(&window, target)?;
        window
            .set_always_on_top(pinned)
            .map_err(|e| e.to_string())?;
        apply_native_opacity(&window, opacity)
    };
    transition().map_err(|e| restore_after_error(&window, normal, None, old_pin, e))?;
    window
        .state::<MiniInput>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .opacity = Some(opacity);
    Ok(normal)
}

#[tauri::command]
pub fn exit_mini_mode(
    window: WebviewWindow,
    normal_bounds: Option<WindowBounds>,
    pinned: bool,
) -> Result<WindowBounds, String> {
    #[cfg(desktop)]
    release_click_through(&window)?;
    let monitors = monitor_logical_rects(&window)?;
    let old_pin = window.is_always_on_top().map_err(|e| e.to_string())?;
    let mini_cap = {
        let (w, h) = current_work_area(&window);
        mini_max_size(w, h)
    };
    let mini = capture_restored_bounds(&window)?;
    let transition = || {
        set_size_limits(&window, None)?;
        if let Some(target) = normal_bounds
            .and_then(sanitize_normal_bounds)
            .filter(|b| bounds_visible_on_rects(*b, &monitors))
        {
            set_bounds(&window, target)?;
        } else {
            window
                .set_size(LogicalSize::new(1280.0, 800.0))
                .map_err(|e| e.to_string())?;
            window.center().map_err(|e| e.to_string())?;
        }
        if normal_bounds.is_some_and(|b| b.maximized == Some(true)) {
            window.maximize().map_err(|e| e.to_string())?;
        }
        window
            .set_always_on_top(pinned)
            .map_err(|e| e.to_string())?;
        apply_native_opacity(&window, 1.0)
    };
    transition().map_err(|e| restore_after_error(&window, mini, Some(mini_cap), old_pin, e))?;
    window
        .state::<MiniInput>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .opacity = None;
    Ok(mini)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn click_through_requires_mini_mode_and_an_escape_shortcut() {
        assert!(check_click_through(false, true).is_err());
        assert!(check_click_through(true, false).is_err());
        assert!(check_click_through(true, true).is_ok());
    }

    #[test]
    fn normalize_opacity_clamps_and_handles_non_finite() {
        assert_eq!(normalize_opacity(0.0), (0.20, 51));
        assert_eq!(normalize_opacity(-0.5), (0.20, 51));
        assert_eq!(normalize_opacity(0.20), (0.20, 51));
        assert_eq!(normalize_opacity(0.40), (0.40, 102));
        assert_eq!(normalize_opacity(0.85), (0.85, 217));
        assert_eq!(normalize_opacity(1.0), (1.0, 255));
        assert_eq!(normalize_opacity(1.8), (1.0, 255));
        assert_eq!(normalize_opacity(f64::NAN), (1.0, 255));
        assert_eq!(normalize_opacity(f64::INFINITY), (1.0, 255));
        assert_eq!(normalize_opacity(f64::NEG_INFINITY), (1.0, 255));
    }

    #[test]
    fn sanitize_bounds_clamps_and_rejects_invalid_or_minimized() {
        let mini_small = sanitize_mini_bounds(
            WindowBounds {
                x: 100.4,
                y: 50.6,
                width: 100.0,
                height: 100.0,
                maximized: None,
            },
            mini_max_size(1920.0, 1080.0),
        )
        .unwrap();
        assert_eq!(
            mini_small,
            WindowBounds {
                x: 100.0,
                y: 51.0,
                width: 240.0,
                height: 300.0,
                maximized: None,
            }
        );

        let normal_big = sanitize_normal_bounds(WindowBounds {
            x: 0.0,
            y: 0.0,
            width: 9000.0,
            height: 5000.0,
            maximized: Some(true),
        })
        .unwrap();
        let legacy: WindowBounds =
            serde_json::from_str(r#"{"x":10,"y":10,"width":300,"height":200}"#).unwrap();
        let restored = sanitize_normal_bounds(legacy).unwrap();
        assert_eq!(
            (restored.width, restored.height, restored.maximized),
            (720.0, 480.0, None)
        );
        assert_eq!(normal_big.maximized, Some(true));
        assert_eq!(normal_big.width, 3840.0);
        assert_eq!(normal_big.height, 2160.0);

        // Windows 최소화 좌표(-32000) 및 NaN 차단
        assert!(sanitize_mini_bounds(
            WindowBounds {
                x: -32000.0,
                y: -32000.0,
                width: 300.0,
                height: 400.0,
                maximized: None,
            },
            mini_max_size(1920.0, 1080.0),
        )
        .is_none());
        assert!(sanitize_normal_bounds(WindowBounds {
            x: f64::NAN,
            y: 10.0,
            width: 1280.0,
            height: 800.0,
            maximized: None,
        })
        .is_none());
    }

    #[test]
    fn mini_cap_is_seventy_percent_of_work_area_with_legacy_floor() {
        // 2560×1440 QHD: 70% = 1792×1008.
        assert_eq!(mini_max_size(2560.0, 1440.0), (1792.0, 1008.0));
        // 4K at 150% scaling = 2560×1440 logical too; 4K at 100% = 2688×1512.
        assert_eq!(mini_max_size(3840.0, 2160.0), (2688.0, 1512.0));
        // 1920×1040 (taskbar) — width 1344, height 728.
        assert_eq!(mini_max_size(1920.0, 1040.0), (1344.0, 728.0));
        // Small screens never go below the old 560×720 cap.
        assert_eq!(mini_max_size(1280.0, 720.0), (896.0, 720.0));
        assert_eq!(mini_max_size(640.0, 480.0), (560.0, 720.0));
        // Unknown work area → 1920×1080 fallback.
        assert_eq!(mini_max_size(f64::NAN, 1080.0), (1344.0, 756.0));
        assert_eq!(mini_max_size(0.0, 0.0), (1344.0, 756.0));

        let big = WindowBounds {
            x: 100.0,
            y: 100.0,
            width: 1700.0,
            height: 1200.0,
            maximized: None,
        };
        let qhd = sanitize_mini_bounds(big, mini_max_size(2560.0, 1440.0)).unwrap();
        assert_eq!((qhd.width, qhd.height), (1700.0, 1008.0));
        let allowed = WindowBounds {
            width: 1792.0,
            height: 1008.0,
            ..big
        };
        let kept = sanitize_mini_bounds(allowed, mini_max_size(2560.0, 1440.0)).unwrap();
        assert_eq!((kept.width, kept.height), (1792.0, 1008.0));
        let fhd = sanitize_mini_bounds(big, mini_max_size(1920.0, 1080.0)).unwrap();
        assert_eq!((fhd.width, fhd.height), (1344.0, 756.0));
        // A non-finite cap falls back to the legacy floor instead of panicking.
        let odd = sanitize_mini_bounds(big, (f64::NAN, f64::INFINITY)).unwrap();
        assert_eq!((odd.width, odd.height), (560.0, 720.0));
    }

    #[test]
    fn work_area_lookup_prefers_the_monitor_under_the_window_centre() {
        let left = WindowBounds {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
            maximized: None,
        };
        let right = WindowBounds {
            x: 1920.0,
            y: 0.0,
            width: 2560.0,
            height: 1400.0,
            maximized: None,
        };
        let areas = [left, right];
        let on_right = WindowBounds {
            x: 2000.0,
            y: 100.0,
            width: 400.0,
            height: 500.0,
            maximized: None,
        };
        assert_eq!(work_area_for(on_right, &areas), Some(right));
        // Centre just off-screen below: falls back to the largest overlap.
        let straddling = WindowBounds {
            x: 1700.0,
            y: 900.0,
            width: 400.0,
            height: 600.0,
            maximized: None,
        };
        assert_eq!(work_area_for(straddling, &areas), Some(right));
        let gone = WindowBounds {
            x: 9000.0,
            ..on_right
        };
        assert_eq!(work_area_for(gone, &areas), None);
    }

    #[test]
    fn bounds_visibility_detects_offscreen_monitors() {
        let monitors = vec![WindowBounds {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1080.0,
            maximized: None,
        }];

        let inside = WindowBounds {
            x: 1500.0,
            y: 80.0,
            width: 304.0,
            height: 424.0,
            maximized: None,
        };
        assert!(bounds_visible_on_rects(inside, &monitors));

        // 분리된 보조 모니터 좌표
        let disconnected = WindowBounds {
            x: 2400.0,
            y: 100.0,
            width: 304.0,
            height: 424.0,
            maximized: None,
        };
        assert!(!bounds_visible_on_rects(disconnected, &monitors));

        // 모니터 목록이 비어 있으면 보수적으로 허용
        assert!(bounds_visible_on_rects(disconnected, &[]));
    }
}
