use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

fn authorized_file(scope: &tauri::fs::Scope, path: &Path) -> Result<PathBuf, String> {
    if !path.is_absolute() {
        return Err("Select a file with an absolute path".into());
    }
    let canonical = path.canonicalize().map_err(|e| e.to_string())?;
    if !scope.is_allowed(&canonical) {
        return Err("File is outside the approved sources".into());
    }
    if !canonical.is_file() {
        return Err("Select an existing file".into());
    }
    Ok(canonical)
}

#[cfg(windows)]
fn strip_win_verbatim_prefix(path: &Path) -> Result<PathBuf, String> {
    use std::path::{Component, Prefix};
    let Some(Component::Prefix(prefix)) = path.components().next() else {
        return Err("Expected a drive or UNC path".into());
    };
    let mut clean = match prefix.kind() {
        Prefix::VerbatimDisk(drive) | Prefix::Disk(drive) => {
            PathBuf::from(format!("{}:\\", char::from(drive)))
        }
        Prefix::VerbatimUNC(server, share) | Prefix::UNC(server, share) => {
            let mut root = std::ffi::OsString::from(r"\\");
            root.push(server);
            root.push(r"\");
            root.push(share);
            PathBuf::from(root)
        }
        _ => return Err("Explorer requires a drive or UNC path".into()),
    };
    if !path.is_absolute() {
        return Err("Expected an absolute path".into());
    }
    for part in path.components().skip(1) {
        match part {
            Component::RootDir => {}
            Component::Normal(name) => clean.push(name),
            _ => return Err("Expected a canonical path".into()),
        }
    }
    Ok(clean)
}

#[cfg(windows)]
fn reveal(canonical: &Path) -> Result<(), String> {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::System::SystemInformation::GetSystemWindowsDirectoryW;

    let clean = strip_win_verbatim_prefix(canonical)?;
    if clean.canonicalize().map_err(|e| e.to_string())? != canonical {
        return Err("Explorer would resolve a different file".into());
    }
    // Resolve the system executable independently of the working directory and PATH.
    let mut directory = [0u16; 32768];
    let len = unsafe { GetSystemWindowsDirectoryW(directory.as_mut_ptr(), directory.len() as u32) }
        as usize;
    if len == 0 || len >= directory.len() {
        return Err("Could not locate the Windows directory".into());
    }
    let explorer = PathBuf::from(OsString::from_wide(&directory[..len])).join("explorer.exe");
    let mut selection = OsString::from("/select,");
    selection.push(clean);
    std::process::Command::new(explorer)
        .arg(selection)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reveal_in_explorer(app: AppHandle, path: String) -> Result<(), String> {
    let canonical = authorized_file(&app.asset_protocol_scope(), Path::new(&path))?;
    #[cfg(windows)]
    {
        reveal(&canonical)
    }
    #[cfg(not(windows))]
    {
        let _ = canonical;
        Err("Reveal in Explorer requires Windows".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    #[test]
    fn strip_win_verbatim_prefix_for_explorer() {
        for (input, expected) in [
            (r"\\?\C:\사진 자료\포즈, 1.jpg", r"C:\사진 자료\포즈, 1.jpg"),
            (
                r"\\?\UNC\server\share\a & b.png",
                r"\\server\share\a & b.png",
            ),
            (r"C:\photos\a.png", r"C:\photos\a.png"),
        ] {
            assert_eq!(
                strip_win_verbatim_prefix(Path::new(input)).unwrap(),
                Path::new(expected)
            );
        }
        assert!(strip_win_verbatim_prefix(Path::new(r"\\.\PhysicalDrive0")).is_err());
    }

    #[test]
    fn reveal_requires_an_existing_authorized_file() {
        let dir = tempfile::tempdir().unwrap();
        let selected = dir.path().join("pose, 1.jpg");
        let sibling = dir.path().join("other.jpg");
        for file in [&selected, &sibling] {
            std::fs::write(file, b"image").unwrap();
        }
        let app = tauri::test::mock_app();
        let scope = app.asset_protocol_scope();
        scope.allow_file(&selected).unwrap();
        assert_eq!(
            authorized_file(&scope, &selected).unwrap(),
            selected.canonicalize().unwrap()
        );
        assert!(authorized_file(&scope, &sibling).is_err());
        scope.allow_directory(dir.path(), true).unwrap();
        assert!(authorized_file(&scope, dir.path()).is_err());
        assert!(authorized_file(&scope, &dir.path().join("missing.jpg")).is_err());
        assert!(authorized_file(&scope, Path::new("")).is_err());
    }
}
