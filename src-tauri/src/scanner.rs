use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ImageEntry {
    pub name: String,
    pub path: String,
    pub rel: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub source_kind: String,
    pub source_paths: Vec<String>,
    pub unreadable_dirs: usize,
    pub folder_name: String,
    pub folder_path: String,
    pub images: Vec<ImageEntry>,
    pub unsupported_count: usize,
    pub unsupported_exts: Vec<String>,
    pub corrupt_count: usize,
}

const SUPPORTED_EXTS: &[&str] = &["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"];

const UNSUPPORTED_MEDIA_EXTS: &[&str] = &[
    "heic", "heif", "psd", "psb", "tif", "tiff", "raw", "cr2", "nef", "arw", "dng", "clip", "kra",
    "sai", "sai2", "ai", "pdf", "svg",
];

fn lowercase_ext(path: &Path) -> Option<String> {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
}

fn is_supported_ext(ext: &str) -> bool {
    SUPPORTED_EXTS.contains(&ext)
}

fn is_unsupported_media_ext(ext: &str) -> bool {
    UNSUPPORTED_MEDIA_EXTS.contains(&ext)
}

fn is_hidden_or_system_name(name: &str) -> bool {
    name.starts_with('.')
        || matches!(
            name.to_ascii_lowercase().as_str(),
            "thumbs.db" | "desktop.ini"
        )
}

fn should_skip_dir(name: &str) -> bool {
    is_hidden_or_system_name(name)
        || matches!(
            name.to_ascii_lowercase().as_str(),
            "node_modules" | "$recycle.bin" | "system volume information" | "__macosx"
        )
}

#[cfg(windows)]
fn is_hidden_or_system_attr(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
    const FILE_ATTRIBUTE_SYSTEM: u32 = 0x4;
    (meta.file_attributes() & (FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM)) != 0
}

#[cfg(not(windows))]
fn is_hidden_or_system_attr(_meta: &fs::Metadata) -> bool {
    false
}

/// Zero-allocation natural alphanumeric ordering (e.g., pose_2.jpg < pose_10.jpg)
pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let mut ai = 0usize;
    let mut bi = 0usize;
    let ab = a.as_bytes();
    let bb = b.as_bytes();

    while ai < ab.len() && bi < bb.len() {
        if ab[ai].is_ascii_digit() && bb[bi].is_ascii_digit() {
            let a_start = ai;
            while ai < ab.len() && ab[ai].is_ascii_digit() {
                ai += 1;
            }
            let b_start = bi;
            while bi < bb.len() && bb[bi].is_ascii_digit() {
                bi += 1;
            }
            let an = &a[a_start..ai];
            let bn = &b[b_start..bi];
            let at = an.trim_start_matches('0');
            let bt = bn.trim_start_matches('0');
            let cmp = at
                .len()
                .cmp(&bt.len())
                .then_with(|| at.cmp(bt))
                .then_with(|| an.len().cmp(&bn.len()));
            if cmp != Ordering::Equal {
                return cmp;
            }
        } else {
            let ac = a[ai..].chars().next().unwrap();
            let bc = b[bi..].chars().next().unwrap();
            let cmp = if ac.is_ascii() && bc.is_ascii() {
                ac.to_ascii_lowercase().cmp(&bc.to_ascii_lowercase())
            } else {
                ac.to_lowercase().cmp(bc.to_lowercase())
            };
            if cmp != Ordering::Equal {
                return cmp;
            }
            ai += ac.len_utf8();
            bi += bc.len_utf8();
        }
    }

    (ab.len() - ai).cmp(&(bb.len() - bi)).then_with(|| a.cmp(b))
}

fn inspect_file(
    file_path: &Path,
    base_dir: Option<&Path>,
    images: &mut Vec<ImageEntry>,
    unsupported_count: &mut usize,
    unsupported_exts: &mut BTreeSet<String>,
    corrupt_count: &mut usize,
) {
    if let Some(name) = file_path.file_name().and_then(|n| n.to_str()) {
        // macOS AppleDouble 메타파일(._*) 및 시스템 메타파일 제외
        if name.starts_with("._") || is_hidden_or_system_name(name) {
            return;
        }
    }

    let Some(ext) = lowercase_ext(file_path) else {
        return;
    };

    if is_supported_ext(&ext) {
        match fs::metadata(file_path) {
            Ok(meta) if meta.len() > 0 => {
                let name = file_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("image")
                    .to_string();
                let rel = base_dir
                    .and_then(|b| file_path.strip_prefix(b).ok())
                    .map(|p| p.to_string_lossy().replace('\\', "/"))
                    .unwrap_or_else(|| name.clone());
                images.push(ImageEntry {
                    name,
                    path: file_path.to_string_lossy().to_string(),
                    rel,
                });
            }
            _ => {
                *corrupt_count += 1;
            }
        }
    } else if is_unsupported_media_ext(&ext) {
        *unsupported_count += 1;
        unsupported_exts.insert(format!(".{ext}"));
    }
}

pub fn scan_folder_impl(
    folder_path: &Path,
    include_subfolders: bool,
) -> Result<ScanResult, String> {
    if folder_path.as_os_str().is_empty() {
        return Err("폴더 경로가 비어 있습니다.".to_string());
    }
    if !folder_path.exists() {
        return Err(format!(
            "폴더를 찾을 수 없습니다: {}",
            folder_path.to_string_lossy()
        ));
    }
    if !folder_path.is_dir() {
        return Err("선택한 경로가 폴더가 아닙니다.".to_string());
    }
    if let Err(e) = fs::read_dir(folder_path) {
        return Err(format!("폴더를 읽을 수 없습니다(권한 또는 경로 오류): {e}"));
    }

    let max_depth = if include_subfolders { usize::MAX } else { 1 };
    let mut images = Vec::new();
    let mut unsupported_count = 0usize;
    let mut unsupported_exts = BTreeSet::new();
    let mut corrupt_count = 0usize;

    let walker = WalkDir::new(folder_path)
        .max_depth(max_depth)
        .follow_links(false)
        .into_iter()
        .filter_entry(|e| {
            if e.depth() == 0 {
                return true;
            }
            let name = e.file_name().to_string_lossy();
            if e.file_type().is_dir() {
                if should_skip_dir(&name) {
                    return false;
                }
            } else if is_hidden_or_system_name(&name) {
                return false;
            }
            if let Ok(meta) = e.metadata() {
                if is_hidden_or_system_attr(&meta) {
                    return false;
                }
            }
            true
        });

    let mut unreadable_dirs = 0;
    for entry in walker {
        let entry = match entry {
            Ok(entry) => entry,
            Err(error) if error.depth() == 0 => return Err(error.to_string()),
            Err(_) => {
                unreadable_dirs += 1;
                continue;
            }
        };
        if entry.file_type().is_file() {
            inspect_file(
                entry.path(),
                Some(folder_path),
                &mut images,
                &mut unsupported_count,
                &mut unsupported_exts,
                &mut corrupt_count,
            );
        }
    }

    images.sort_by(|a, b| natural_cmp(&a.rel, &b.rel).then_with(|| natural_cmp(&a.path, &b.path)));

    let folder_name = folder_path
        .file_name()
        .and_then(|n| n.to_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(|| folder_path.to_string_lossy().to_string());

    Ok(ScanResult {
        source_kind: "folder".into(),
        source_paths: vec![folder_path.to_string_lossy().into_owned()],
        unreadable_dirs,
        folder_name,
        folder_path: folder_path.to_string_lossy().to_string(),
        images,
        unsupported_count,
        unsupported_exts: unsupported_exts.into_iter().collect(),
        corrupt_count,
    })
}

pub fn scan_paths_impl(paths: &[PathBuf], include_subfolders: bool) -> Result<ScanResult, String> {
    if paths.is_empty() {
        return Err("선택된 파일이나 폴더가 없습니다.".to_string());
    }

    if paths.len() == 1 && paths[0].is_dir() {
        return scan_folder_impl(&paths[0], include_subfolders);
    }

    let mut images = Vec::new();
    let mut seen = HashSet::new();
    let mut unsupported_count = 0usize;
    let mut unsupported_exts = BTreeSet::new();
    let mut corrupt_count = 0usize;
    let mut unreadable_dirs = 0;
    let mut source_paths = Vec::new();
    let mut selected = HashSet::new();

    for p in paths {
        if p.is_dir() {
            let sub = scan_folder_impl(p, include_subfolders)?;
            unreadable_dirs += sub.unreadable_dirs;
            unsupported_count += sub.unsupported_count;
            for ext in sub.unsupported_exts {
                unsupported_exts.insert(ext);
            }
            corrupt_count += sub.corrupt_count;
            for img in sub.images {
                if selected.insert(img.path.clone()) {
                    source_paths.push(img.path.clone());
                }
                if seen.insert(img.path.clone()) {
                    images.push(img);
                }
            }
        } else if p.is_file() {
            let path = p.to_string_lossy().into_owned();
            if !selected.insert(path.clone()) {
                continue;
            }
            source_paths.push(path);
            let mut tmp = Vec::new();
            inspect_file(
                p,
                p.parent(),
                &mut tmp,
                &mut unsupported_count,
                &mut unsupported_exts,
                &mut corrupt_count,
            );
            for img in tmp {
                if seen.insert(img.path.clone()) {
                    images.push(img);
                }
            }
        } else {
            return Err(format!(
                "선택한 파일이나 폴더를 찾을 수 없습니다: {}",
                p.display()
            ));
        }
    }

    images.sort_by(|a, b| natural_cmp(&a.rel, &b.rel).then_with(|| natural_cmp(&a.path, &b.path)));

    let first_parent = paths[0].parent().unwrap_or_else(|| Path::new(""));
    let folder_name = if paths.len() == 1 {
        paths[0]
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("선택한 이미지")
            .to_string()
    } else {
        first_parent
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|s| !s.is_empty())
            .map(|s| format!("{s} (선택 항목)"))
            .unwrap_or_else(|| "선택한 이미지".to_string())
    };

    Ok(ScanResult {
        folder_name,
        source_kind: "files".into(),
        source_paths,
        unreadable_dirs,
        folder_path: String::new(),
        images,
        unsupported_count,
        unsupported_exts: unsupported_exts.into_iter().collect(),
        corrupt_count,
    })
}

fn allow_scan_assets(
    scope: &tauri::fs::Scope,
    result: &ScanResult,
    recursive: bool,
) -> Result<(), String> {
    if result.source_kind == "folder" {
        scope
            .allow_directory(&result.folder_path, recursive)
            .map_err(|e| e.to_string())?;
    } else {
        for image in &result.images {
            scope.allow_file(&image.path).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn scan_folder(
    app: AppHandle,
    folder_path: String,
    include_subfolders: bool,
) -> Result<ScanResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(folder_path);
        crate::storage::check_scan_selection(&app, std::slice::from_ref(&path))?;
        let result = scan_folder_impl(&path, include_subfolders)?;
        allow_scan_assets(&app.asset_protocol_scope(), &result, include_subfolders)?;
        Ok(result)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn scan_paths(
    app: AppHandle,
    paths: Vec<String>,
    include_subfolders: bool,
) -> Result<ScanResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let paths = paths.into_iter().map(PathBuf::from).collect::<Vec<_>>();
        crate::storage::check_scan_selection(&app, &paths)?;
        let result = scan_paths_impl(&paths, include_subfolders)?;
        allow_scan_assets(&app.asset_protocol_scope(), &result, include_subfolders)?;
        Ok(result)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering as AtomicOrdering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEST_SEQ: AtomicU64 = AtomicU64::new(0);

    fn make_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let seq = TEST_SEQ.fetch_add(1, AtomicOrdering::Relaxed);
        let dir = std::env::temp_dir().join(format!("croquis_test_{label}_{nanos}_{seq}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn scans_supported_unsupported_corrupt_and_subfolders() {
        let root = make_temp_dir("scan");
        let sub = root.join("nested");
        fs::create_dir_all(&sub).unwrap();

        fs::write(root.join("pose_10.jpg"), b"fakejpg").unwrap();
        fs::write(root.join("pose_2.PNG"), b"fakepng").unwrap();
        fs::write(root.join("broken.webp"), b"").unwrap(); // 0-byte corrupt
        fs::write(root.join("photo.heic"), b"heic").unwrap();
        fs::write(root.join("layer.psd"), b"psd").unwrap();
        fs::write(root.join("nextgen.AVIF"), b"avif").unwrap();
        fs::write(root.join("readme.txt"), b"ignore").unwrap();
        fs::write(sub.join("pose_1.gif"), b"gif").unwrap();

        let shallow = scan_folder_impl(&root, false).unwrap();
        // v4: AVIF is a first-class format (WebView2 decodes it natively).
        assert_eq!(shallow.images.len(), 3);
        assert_eq!(shallow.images[0].name, "nextgen.AVIF");
        assert_eq!(shallow.images[1].name, "pose_2.PNG");
        assert_eq!(shallow.images[2].name, "pose_10.jpg");
        assert_eq!(shallow.unsupported_count, 2);
        assert_eq!(shallow.unsupported_exts, vec![".heic", ".psd"]);
        assert_eq!(shallow.corrupt_count, 1);
        assert!(is_supported_ext("avif"));
        assert!(!is_unsupported_media_ext("avif"));

        let deep = scan_folder_impl(&root, true).unwrap();
        assert_eq!(deep.images.len(), 4);
        assert!(deep.images.iter().any(|i| i.rel == "nested/pose_1.gif"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn natural_order_sorts_numbers_human_style() {
        let mut list = vec![
            "img12.jpg",
            "img2.jpg",
            "img1.jpg",
            "img10.jpg",
            "img01.jpg",
        ];
        list.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(
            list,
            vec![
                "img1.jpg",
                "img01.jpg",
                "img2.jpg",
                "img10.jpg",
                "img12.jpg"
            ]
        );

        let mut korean = vec!["포즈 10.JPG", "포즈 2.png", "포즈 1.WebP"];
        korean.sort_by(|a, b| natural_cmp(a, b));
        assert_eq!(korean, vec!["포즈 1.WebP", "포즈 2.png", "포즈 10.JPG"]);
    }

    #[test]
    fn handles_korean_spaces_and_special_chars_paths() {
        let root = make_temp_dir("한글 폴더 (참고) #1 & [포즈]");
        let sub = root.join("인체 드로잉 + 손동작");
        fs::create_dir_all(&sub).unwrap();

        fs::write(root.join("포즈 (10).JPEG"), b"jpeg").unwrap();
        fs::write(root.join("포즈 (2).WebP"), b"webp").unwrap();
        fs::write(sub.join("손_1.BMP"), b"bmp").unwrap();

        let res = scan_folder_impl(&root, true).unwrap();
        assert_eq!(res.images.len(), 3);
        assert_eq!(res.images[0].rel, "인체 드로잉 + 손동작/손_1.BMP");
        assert_eq!(res.images[1].name, "포즈 (2).WebP");
        assert_eq!(res.images[2].name, "포즈 (10).JPEG");

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn skips_hidden_system_and_appledouble_entries() {
        let root = make_temp_dir("hidden");
        let git_dir = root.join(".git");
        let macosx_dir = root.join("__MACOSX");
        let hidden_dir = root.join(".thumbnails");
        fs::create_dir_all(&git_dir).unwrap();
        fs::create_dir_all(&macosx_dir).unwrap();
        fs::create_dir_all(&hidden_dir).unwrap();

        fs::write(root.join("valid.jpg"), b"ok").unwrap();
        fs::write(root.join(".hidden.jpg"), b"dotfile").unwrap();
        fs::write(root.join("._valid.jpg"), b"appledouble").unwrap();
        fs::write(root.join("Thumbs.db"), b"thumbs").unwrap();
        fs::write(git_dir.join("inside.png"), b"git").unwrap();
        fs::write(macosx_dir.join("mac.png"), b"mac").unwrap();
        fs::write(hidden_dir.join("thumb.jpg"), b"thumb").unwrap();

        let res = scan_folder_impl(&root, true).unwrap();
        assert_eq!(res.images.len(), 1);
        assert_eq!(res.images[0].name, "valid.jpg");
        assert_eq!(res.corrupt_count, 0);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn handles_empty_folder_and_invalid_paths_without_panic() {
        let empty = make_temp_dir("empty");
        let res = scan_folder_impl(&empty, true).unwrap();
        assert!(res.images.is_empty());
        assert_eq!(res.unsupported_count, 0);
        assert_eq!(res.corrupt_count, 0);

        let file_path = empty.join("not_a_dir.jpg");
        fs::write(&file_path, b"jpg").unwrap();
        let err_file = scan_folder_impl(&file_path, false).unwrap_err();
        assert!(err_file.contains("폴더가 아닙니다"));

        let err_empty_str = scan_folder_impl(Path::new(""), false).unwrap_err();
        assert!(err_empty_str.contains("비어 있습니다"));

        let missing = empty.join("does_not_exist_dir");
        let err_missing = scan_folder_impl(&missing, false).unwrap_err();
        assert!(err_missing.contains("찾을 수 없습니다"));

        let err_paths_empty = scan_paths_impl(&[], true).unwrap_err();
        assert!(err_paths_empty.contains("없습니다"));

        let err_paths_missing = scan_paths_impl(&[missing], true).unwrap_err();
        assert!(err_paths_missing.contains("찾을 수 없습니다"));

        let _ = fs::remove_dir_all(&empty);
    }

    #[test]
    fn scan_paths_deduplicates_files_and_folders() {
        let root = make_temp_dir("paths");
        let f1 = root.join("a_2.jpg");
        let f2 = root.join("a_10.png");
        fs::write(&f1, b"1").unwrap();
        fs::write(&f2, b"2").unwrap();

        let res = scan_paths_impl(&[f2.clone(), f1.clone(), f1.clone()], false).unwrap();
        assert_eq!(res.images.len(), 2);
        assert_eq!(res.images[0].name, "a_2.jpg");
        assert_eq!(res.images[1].name, "a_10.png");

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn selected_files_round_trip_without_exposing_siblings() {
        let dir = tempfile::tempdir().unwrap();
        let sub = dir.path().join("other");
        fs::create_dir(&sub).unwrap();
        let a = dir.path().join("Pose [a].JPG");
        let b = sub.join("b.png");
        let private = dir.path().join("private.jpg");
        for path in [&a, &b, &private] {
            fs::write(path, b"pose").unwrap();
        }
        let selection = vec![a.clone(), b.clone()];
        let result = scan_paths_impl(&selection, true).unwrap();
        assert_eq!(result.source_kind, "files");
        let restored: Vec<PathBuf> = result.source_paths.iter().map(PathBuf::from).collect();
        assert_eq!(restored, selection);
        assert_eq!(
            scan_paths_impl(&restored, true).unwrap().images,
            result.images
        );
        assert_eq!(result.images.len(), 2);

        let app = tauri::test::mock_app();
        let scope = app.asset_protocol_scope();
        assert!(!scope.is_allowed(&a));
        allow_scan_assets(&scope, &result, true).unwrap();
        allow_scan_assets(&scope, &result, true).unwrap();
        assert!(scope.is_allowed(&a) && scope.is_allowed(&b));
        assert!(!scope.is_allowed(&private));
        #[cfg(windows)]
        assert!(scope.is_allowed(dir.path().join("pOSE [A].jpg")));
        // A deny rule persists even if the same file is explicitly selected again.
        scope.forbid_file(&a).unwrap();
        scope.allow_file(&a).unwrap();
        assert!(!scope.is_allowed(&a));
        let folder = scan_paths_impl(std::slice::from_ref(&sub), true).unwrap();
        let fresh = tauri::test::mock_app();
        let fresh_scope = fresh.asset_protocol_scope();
        allow_scan_assets(&fresh_scope, &folder, true).unwrap();
        assert!(fresh_scope.is_allowed(&b));
        assert!(!fresh_scope.is_allowed(&a));
        assert!(!fresh_scope.is_allowed(&private));
        assert_eq!(folder.source_kind, "folder");
        assert_eq!(folder.source_paths, vec![sub.to_string_lossy()]);
    }

    #[cfg(windows)]
    #[test]
    fn counts_unreadable_child_directory_and_keeps_readable_files() {
        use std::os::windows::fs::OpenOptionsExt;
        let dir = tempfile::tempdir().unwrap();
        let child = dir.path().join("busy");
        fs::create_dir(&child).unwrap();
        fs::write(child.join("hidden.jpg"), b"pose").unwrap();
        fs::write(dir.path().join("visible.png"), b"pose").unwrap();
        let _exclusive = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .custom_flags(0x0200_0000) // FILE_FLAG_BACKUP_SEMANTICS opens a directory.
            .open(child)
            .unwrap();
        let result = scan_folder_impl(dir.path(), true).unwrap();
        assert_eq!(result.unreadable_dirs, 1);
        assert_eq!(result.images.len(), 1);
        assert_eq!(result.images[0].name, "visible.png");
    }

    #[test]
    fn handles_large_folder_efficiently() {
        let root = make_temp_dir("large");
        for i in 1..=600 {
            fs::write(root.join(format!("pose_{i}.jpg")), b"x").unwrap();
        }
        let res = scan_folder_impl(&root, false).unwrap();
        assert_eq!(res.images.len(), 600);
        assert_eq!(res.images[0].name, "pose_1.jpg");
        assert_eq!(res.images[1].name, "pose_2.jpg");
        assert_eq!(res.images[599].name, "pose_600.jpg");

        let _ = fs::remove_dir_all(&root);
    }
}
