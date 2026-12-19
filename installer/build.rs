use std::{
    env, fs,
    path::{Path, PathBuf},
};

/// Win32 resource icon (taskbar, Explorer, window caption) shared with the app bundle.
const ICON: &str = "../src-tauri/icons/icon.ico";
/// Hero mark rendered inside the WebView2 wizard (base64 data URL, CSP `img-src data:`).
const MARK: &str = "../src-tauri/icons/128x128.png";
/// Absolute or relative path to the raw Tauri NSIS setup produced by `tauri build`.
const PAYLOAD_ENV: &str = "CROQUIS_TIMER_NSIS_PAYLOAD";

fn digest(file: &Path) -> String {
    use sha2::{Digest, Sha256};
    format!(
        "{:x}",
        Sha256::digest(fs::read(file).expect("read embedded setup"))
    )
}

fn main() {
    println!("cargo:rerun-if-env-changed={PAYLOAD_ENV}");
    println!("cargo:rerun-if-changed={ICON}");
    println!("cargo:rerun-if-changed={MARK}");
    println!("cargo:rerun-if-changed=setup.manifest");
    println!("cargo:rerun-if-changed=src/wizard.html");
    println!("cargo:rerun-if-changed=src/wizard.css");
    println!("cargo:rerun-if-changed=src/wizard.js");

    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    use base64::Engine;
    fs::write(
        out.join("mark.txt"),
        base64::engine::general_purpose::STANDARD.encode(fs::read(MARK).expect("read hero mark")),
    )
    .unwrap();

    let dest = out.join("payload.bin");
    let (hash, bytes) = if let Some(path) = env::var_os(PAYLOAD_ENV).filter(|p| !p.is_empty()) {
        let source = PathBuf::from(path)
            .canonicalize()
            .expect("missing CROQUIS_TIMER_NSIS_PAYLOAD");
        println!("cargo:rerun-if-changed={}", source.display());
        let copied = fs::copy(&source, &dest).expect("copy NSIS payload");
        assert!(copied > 0, "empty NSIS payload");
        (digest(&dest), copied)
    } else {
        // Development and CI builds compile without a payload; the wizard then reports
        // `missing` and the headless path exits with ERROR_FILE_NOT_FOUND (2).
        fs::write(&dest, []).unwrap();
        (String::new(), 0)
    };

    fs::write(
        out.join("payload.rs"),
        format!(
            "pub const HAS_PAYLOAD: bool = {};\npub const PAYLOAD_SHA256: &str = {hash:?};\npub const PAYLOAD_BYTES: u64 = {bytes};\n",
            !hash.is_empty()
        ),
    )
    .unwrap();

    let mut resource = tauri_winres::WindowsResource::new();
    resource
        .set_icon(ICON)
        .set("ProductName", "Croquis Timer")
        .set("FileDescription", "Croquis Timer Setup")
        .set("CompanyName", "shrimpdev")
        .set("LegalCopyright", "Copyright © 2026 shrimpdev")
        .set("OriginalFilename", "croquis-timer-setup.exe")
        .set("InternalName", "croquis-timer-setup")
        .set("ProductVersion", env!("CARGO_PKG_VERSION"))
        .set("FileVersion", env!("CARGO_PKG_VERSION"));
    resource
        .set_manifest_file("setup.manifest")
        .compile()
        .expect("embed Croquis Timer icon, version info and asInvoker manifest");
}
