mod explorer;
mod scanner;
mod shortcuts;
mod storage;
mod window_ctrl;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .manage(window_ctrl::MiniInput::default())
        .manage(shortcuts::ShortcutRegistry::default())
        .plugin(tauri_plugin_dialog::init());
    #[cfg(desktop)]
    let builder = builder.plugin(shortcuts::plugin());
    builder
        .invoke_handler(tauri::generate_handler![
            scanner::scan_folder,
            scanner::scan_paths,
            storage::load_settings,
            storage::save_settings,
            window_ctrl::set_window_opacity,
            window_ctrl::set_window_pinned,
            window_ctrl::enter_mini_mode,
            window_ctrl::exit_mini_mode,
            window_ctrl::set_window_click_through,
            shortcuts::sync_global_shortcuts,
            explorer::reveal_in_explorer,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Croquis Timer");
}
