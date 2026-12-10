use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadSettingsResult {
    pub status: String,
    pub data: Option<String>,
    pub revision: Option<u64>,
    pub error_code: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSettingsResult {
    pub revision: u64,
    pub conflict: bool,
}

impl LoadSettingsResult {
    fn empty(status: &str, error_code: Option<&str>) -> Self {
        Self {
            status: status.to_owned(),
            data: None,
            revision: None,
            error_code: error_code.map(str::to_owned),
        }
    }
}

fn settings_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("settings.json"))
        .map_err(|e| e.to_string())
}

// Lock a stable sibling: replacing settings.json must not replace the lock.
fn settings_lock(path: &Path) -> io::Result<File> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let lock = File::options()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path.with_extension("json.lock"))?;
    for attempt in 0..=10 {
        match lock.try_lock() {
            Ok(()) => return Ok(lock),
            Err(std::fs::TryLockError::WouldBlock) if attempt < 10 => {
                thread::sleep(Duration::from_millis(10))
            }
            Err(e) => return Err(e.into()),
        }
    }
    unreachable!()
}

fn read_current(path: &Path) -> io::Result<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

// A content revision fits in a JavaScript safe integer and survives process restarts.
fn revision(bytes: &[u8]) -> u64 {
    let hash = Sha256::digest(bytes);
    (u64::from_be_bytes(hash[..8].try_into().unwrap()) >> 12) + 1
}

// Only explicit source fields may authorize a later restore. A file grant
// cannot become a directory grant if the filesystem entry changes type.
#[derive(Default)]
struct SavedSources {
    folders: HashSet<PathBuf>,
    files: HashSet<PathBuf>,
}

impl SavedSources {
    fn from_json(bytes: &[u8]) -> Self {
        let mut result = Self::default();
        let Ok(doc) = serde_json::from_slice::<serde_json::Value>(bytes) else {
            return result;
        };
        // A legacy path may be the parent of a single selected image.
        if doc["version"].as_u64() != Some(2) {
            return result;
        }
        let recent = doc["recentFolders"].as_array().into_iter().flatten();
        for source in std::iter::once(&doc["lastSource"]).chain(recent) {
            let Some(paths) = source["paths"].as_array() else {
                continue;
            };
            let target = match source["kind"].as_str() {
                Some("folder") if paths.len() == 1 => &mut result.folders,
                Some("files") => &mut result.files,
                _ => continue,
            };
            target.extend(paths.iter().filter_map(|p| p.as_str()).map(PathBuf::from));
        }
        result
    }

    fn contains(&self, path: &Path, folder: bool) -> bool {
        if folder {
            self.folders.contains(path)
        } else {
            self.files.contains(path)
        }
    }
}

pub(crate) fn check_scan_selection(app: &AppHandle, paths: &[PathBuf]) -> Result<(), String> {
    let scope = app.asset_protocol_scope();
    let mut saved = None;
    for path in paths {
        if !path.is_absolute() {
            return Err("Expected an absolute selection path".into());
        }
        if scope.is_allowed(path) {
            continue;
        }
        if saved.is_none() {
            let bytes = read_current(&settings_file_path(app)?)
                .map_err(|e| e.to_string())?
                .unwrap_or_default();
            saved = Some(SavedSources::from_json(&bytes));
        }
        if !saved
            .as_ref()
            .is_some_and(|sources| sources.contains(path, path.is_dir()))
        {
            return Err("Path is outside the selected sources".into());
        }
    }
    Ok(())
}

fn check_new_sources(
    current: Option<&[u8]>,
    data: &[u8],
    scope: &tauri::fs::Scope,
) -> Result<(), String> {
    let previous = SavedSources::from_json(current.unwrap_or_default());
    let next = SavedSources::from_json(data);
    for (paths, folder) in [(&next.folders, true), (&next.files, false)] {
        for path in paths {
            if previous.contains(path, folder) {
                continue;
            }
            if !path.is_absolute() || path.is_dir() != folder || !scope.is_allowed(path) {
                return Err("Cannot persist an unselected source".into());
            }
        }
    }
    Ok(())
}

fn is_valid_json_object(bytes: &[u8]) -> bool {
    serde_json::from_slice::<serde_json::Value>(bytes).is_ok_and(|v| v.is_object())
}

fn backup_corrupt_file(path: &Path) -> io::Result<()> {
    let mut backup = path.with_extension("json.corrupt");
    let mut suffix = 0;
    while backup.try_exists()? {
        suffix += 1;
        backup = path.with_extension(format!("json.{suffix}.corrupt"));
    }
    fs::rename(path, backup)
}

fn load_settings_from_path(path: &Path) -> LoadSettingsResult {
    let Ok(_lock) = settings_lock(path) else {
        return LoadSettingsResult::empty("error", Some("settingsLock"));
    };
    match read_current(path) {
        Err(_) => LoadSettingsResult::empty("error", Some("settingsRead")),
        Ok(None) => LoadSettingsResult::empty("missing", None),
        Ok(Some(bytes)) => {
            let rev = revision(&bytes);
            if let Ok(raw) = String::from_utf8(bytes) {
                if is_valid_json_object(raw.as_bytes()) {
                    return LoadSettingsResult {
                        status: "ok".into(),
                        revision: Some(rev),
                        data: Some(raw),
                        error_code: None,
                    };
                }
            }
            match backup_corrupt_file(path) {
                Ok(()) => LoadSettingsResult::empty("corrupt", Some("settingsCorrupt")),
                Err(_) => LoadSettingsResult::empty("error", Some("settingsBackup")),
            }
        }
    }
}

fn save_settings_to_path(
    path: &Path,
    data: &str,
    expected_revision: Option<u64>,
    scope: &tauri::fs::Scope,
) -> Result<SaveSettingsResult, String> {
    if !is_valid_json_object(data.as_bytes()) {
        return Err("Invalid settings JSON".into());
    }
    let _lock = settings_lock(path).map_err(|e| format!("Settings lock: {e}"))?;
    let current = read_current(path).map_err(|e| format!("Settings read: {e}"))?;
    let current_revision = current.as_deref().map(revision);
    if current_revision != expected_revision.filter(|r| *r != 0) {
        return Ok(SaveSettingsResult {
            revision: current_revision.unwrap_or(0),
            conflict: true,
        });
    }

    check_new_sources(current.as_deref(), data.as_bytes(), scope)?;
    let mut tmp =
        tempfile::NamedTempFile::new_in(path.parent().ok_or("Missing settings directory")?)
            .map_err(|e| e.to_string())?;
    tmp.write_all(data.as_bytes())
        .and_then(|_| tmp.as_file().sync_all())
        .map_err(|e| e.to_string())?;
    for attempt in 0..=2 {
        match tmp.persist(path) {
            Ok(_) => {
                return Ok(SaveSettingsResult {
                    revision: revision(data.as_bytes()),
                    conflict: false,
                })
            }
            Err(e) if attempt < 2 => {
                tmp = e.file;
                thread::sleep(Duration::from_millis(15));
            }
            Err(e) => return Err(format!("Settings replace: {}", e.error)),
        }
    }
    unreachable!()
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> LoadSettingsResult {
    match settings_file_path(&app) {
        Ok(path) => load_settings_from_path(&path),
        Err(_) => LoadSettingsResult::empty("error", Some("settingsDirectory")),
    }
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    data: String,
    expected_revision: Option<u64>,
) -> Result<SaveSettingsResult, String> {
    save_settings_to_path(
        &settings_file_path(&app)?,
        &data,
        expected_revision,
        &app.asset_protocol_scope(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn save_test_settings(
        path: &Path,
        data: &str,
        expected_revision: Option<u64>,
    ) -> Result<SaveSettingsResult, String> {
        let app = tauri::test::mock_app();
        save_settings_to_path(path, data, expected_revision, &app.asset_protocol_scope())
    }

    #[test]
    fn load_save_conflict_and_invalid_write_preserve_data() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        assert_eq!(load_settings_from_path(&path).status, "missing");
        let first = save_test_settings(&path, "{}", None).unwrap();
        let loaded = load_settings_from_path(&path);
        assert_eq!(loaded.status, "ok");
        assert_eq!(loaded.revision, Some(first.revision));
        assert_eq!(loaded.data.as_deref(), Some("{}"));
        let data = r#"{"version":1,"theme":"dark"}"#;
        let next = save_test_settings(&path, data, loaded.revision).unwrap();
        assert!(!next.conflict);
        for stale in [None, loaded.revision] {
            let rejected = save_test_settings(&path, "{}", stale).unwrap();
            assert!(rejected.conflict);
            assert_eq!(rejected.revision, next.revision);
        }
        assert!(save_test_settings(&path, "[", Some(next.revision)).is_err());
        assert_eq!(fs::read_to_string(path).unwrap(), data);
    }

    #[test]
    fn legacy_paths_cannot_authorize_folder_restore_or_migration() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path();
        let explicit = serde_json::json!({"kind": "folder", "paths": [folder]});
        let v2 = serde_json::to_vec(&serde_json::json!({
            "version": 2, "recentFolders": [explicit]
        }))
        .unwrap();
        let app = tauri::test::mock_app();
        let scope = app.asset_protocol_scope();
        let mut legacy = serde_json::json!({
            "lastFolderPath": folder,
            "recentFolders": [{"name": "pose.jpg", "path": folder}],
            "lastSource": explicit
        });
        for version in [None, Some(1)] {
            if let Some(version) = version {
                legacy["version"] = version.into();
            }
            let bytes = serde_json::to_vec(&legacy).unwrap();
            let saved = SavedSources::from_json(&bytes);
            assert!(!saved.contains(folder, true));
            assert!(!saved.contains(folder, false));
            assert!(check_new_sources(Some(&bytes), &v2, &scope).is_err());
        }
        assert!(SavedSources::from_json(&v2).contains(folder, true));
        scope.allow_directory(folder, true).unwrap();
        assert!(check_new_sources(None, &v2, &scope).is_ok());
    }

    #[test]
    fn save_can_remember_only_native_or_previously_selected_sources() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("pose.jpg");
        fs::write(&file, b"pose").unwrap();
        let app = tauri::test::mock_app();
        let scope = app.asset_protocol_scope();
        let settings = |kind: &str, path: &Path| {
            serde_json::to_vec(&serde_json::json!({
                "version": 2, "lastSource": { "kind": kind, "paths": [path] }
            }))
            .unwrap()
        };
        let files = settings("files", &file);
        assert!(check_new_sources(None, &files, &scope).is_err());
        scope.allow_file(&file).unwrap();
        assert!(check_new_sources(None, &files, &scope).is_ok());
        assert!(check_new_sources(None, &settings("folder", dir.path()), &scope).is_err());
        assert!(check_new_sources(Some(&files), &settings("folder", &file), &scope).is_err());
        let clean_app = tauri::test::mock_app();
        assert!(check_new_sources(Some(&files), &files, &clean_app.asset_protocol_scope()).is_ok());
    }

    #[test]
    fn concurrent_creates_have_one_winner() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        let gate = std::sync::Barrier::new(2);
        thread::scope(|scope| {
            let save = || {
                gate.wait();
                save_test_settings(&path, "{}", None).unwrap().conflict
            };
            let other = scope.spawn(save);
            assert_ne!(save(), other.join().unwrap());
        });
    }

    #[test]
    fn corrupt_input_is_quarantined_without_overwriting_previous_backups() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        for bytes in [b"{".as_slice(), b"[]", &[255, 254]] {
            fs::write(&path, bytes).unwrap();
            assert_eq!(load_settings_from_path(&path).status, "corrupt");
            assert!(!path.exists());
        }
        assert_eq!(fs::read(path.with_extension("json.corrupt")).unwrap(), b"{");
    }

    #[cfg(windows)]
    #[test]
    fn sharing_violation_is_a_read_error_and_preserves_original() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        fs::write(&path, b"{}").unwrap();
        let busy = File::options()
            .read(true)
            .share_mode(0)
            .open(&path)
            .unwrap();
        assert_eq!(load_settings_from_path(&path).status, "error");
        assert!(save_test_settings(&path, "{}", None).is_err());
        drop(busy);
        assert_eq!(fs::read(&path).unwrap(), b"{}");
        assert!(!path.with_extension("json.corrupt").exists());
    }

    #[test]
    fn invalid_config_directory_propagates_io_failure() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("file");
        fs::write(&file, b"untouched").unwrap();
        let path = file.join("settings.json");
        assert_eq!(load_settings_from_path(&path).status, "error");
        assert!(save_test_settings(&path, "{}", None).is_err());
        assert_eq!(fs::read(file).unwrap(), b"untouched");
    }
}
