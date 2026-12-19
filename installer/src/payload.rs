use crate::platform::{self, TempDir};
use sha2::{Digest, Sha256};
use std::{
    ffi::OsString,
    io::{self, Write},
    process::Command,
};

include!(concat!(env!("OUT_DIR"), "/payload.rs"));

static PAYLOAD: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/payload.bin"));

/// ERROR_CANCELLED: the inner NSIS was cancelled (e.g. the user declined to close the app).
pub const CANCELLED: i32 = 1223;
/// ERROR_PRODUCT_VERSION: a newer Croquis Timer is already installed.
pub const NEWER_INSTALLED: i32 = 1638;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Failure {
    Missing,
    InvalidArgs,
    Extract,
    Integrity,
    Start,
    Failed(i32),
    Options,
}

impl Failure {
    pub fn code(self) -> i32 {
        match self {
            Self::Missing => 2,
            Self::InvalidArgs => 87,
            Self::Extract => 110,
            Self::Integrity => 23,
            Self::Start => 193,
            Self::Failed(code) => code,
            Self::Options => 1603,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Progress {
    Verify,
    Installing,
    Options,
}

#[derive(Default, Debug, Clone, Copy, PartialEq, Eq)]
pub struct Options {
    pub autostart: bool,
    pub desktop_shortcut: bool,
}

#[derive(Default, Debug, Clone, Copy, PartialEq, Eq)]
struct HeadlessArgs {
    no_shortcuts: bool,
    update_mode: bool,
    relaunch: bool,
    autostart: Option<bool>,
    desktop_shortcut: Option<bool>,
}

impl HeadlessArgs {
    /// Strict allowlist: every flag may appear at most once and anything unknown
    /// (including NSIS `/D=` install-dir overrides) is rejected with ERROR_INVALID_PARAMETER.
    fn parse(args: &[OsString]) -> Result<Self, Failure> {
        let mut parsed = Self::default();
        for arg in args {
            match arg.to_str() {
                Some("/NS") if !parsed.no_shortcuts => parsed.no_shortcuts = true,
                Some("/UPDATE") if !parsed.update_mode => parsed.update_mode = true,
                Some("/R") if !parsed.relaunch => parsed.relaunch = true,
                Some("/CT_AUTOSTART=1") if parsed.autostart.is_none() => {
                    parsed.autostart = Some(true)
                }
                Some("/CT_AUTOSTART=0") if parsed.autostart.is_none() => {
                    parsed.autostart = Some(false)
                }
                Some("/CT_DESKTOP=1") if parsed.desktop_shortcut.is_none() => {
                    parsed.desktop_shortcut = Some(true)
                }
                Some("/CT_DESKTOP=0") if parsed.desktop_shortcut.is_none() => {
                    parsed.desktop_shortcut = Some(false)
                }
                _ => return Err(Failure::InvalidArgs),
            }
        }
        if parsed.no_shortcuts && parsed.desktop_shortcut.is_some() {
            return Err(Failure::InvalidArgs);
        }
        Ok(parsed)
    }
}

/// True when the registered installation is strictly newer than `candidate`
/// (compares up to four numeric components, ignoring pre-release/build suffixes).
pub fn newer_installed(installed: Option<&str>, candidate: &str) -> bool {
    fn components(s: &str) -> Option<[u32; 4]> {
        let mut parts = [0; 4];
        for (i, num) in s
            .trim()
            .trim_start_matches('v')
            .split(['-', '+'])
            .next()?
            .split('.')
            .enumerate()
        {
            *parts.get_mut(i)? = num.parse().ok()?;
        }
        Some(parts)
    }
    matches!((installed.and_then(components), components(candidate)), (Some(old), Some(new)) if old > new)
}

pub fn headless(args: &[OsString]) -> Option<Result<i32, Failure>> {
    let is_silent = |a: &OsString| a == "/S" || a == "--silent";
    if !args.iter().any(is_silent) {
        return None;
    }
    let rest: Vec<_> = args.iter().filter(|a| !is_silent(a)).cloned().collect();
    Some(HeadlessArgs::parse(&rest).and_then(run_silent))
}

fn verify(mut input: impl io::Read, expected_hash: &str) -> Result<(), Failure> {
    let mut sha = Sha256::new();
    io::copy(&mut input, &mut sha).map_err(|_| Failure::Extract)?;
    if format!("{:x}", sha.finalize()) != expected_hash {
        return Err(Failure::Integrity);
    }
    Ok(())
}

/// Writes the embedded NSIS into a FileId-pinned staging folder, then re-opens it with
/// FILE_SHARE_READ only (no writers, no rename/delete) and verifies the SHA-256 digest.
/// The returned handle keeps that lock alive until the child process has exited.
fn stage_and_verify() -> Result<(TempDir, std::fs::File), Failure> {
    if HAS_PAYLOAD
        && newer_installed(
            platform::installed_version().as_deref(),
            env!("CARGO_PKG_VERSION"),
        )
    {
        return Err(Failure::Failed(NEWER_INSTALLED));
    }
    if !HAS_PAYLOAD {
        return Err(Failure::Missing);
    }
    if PAYLOAD.len() as u64 != PAYLOAD_BYTES {
        return Err(Failure::Integrity);
    }
    let mut dir = TempDir::staging().map_err(|_| Failure::Extract)?;
    {
        let mut file = dir.create_payload().map_err(|_| Failure::Extract)?;
        file.write_all(PAYLOAD)
            .and_then(|_| file.sync_all())
            .map_err(|_| Failure::Extract)?;
    }
    let mut image = dir.lock_payload().map_err(|_| Failure::Integrity)?;
    verify(&mut image, PAYLOAD_SHA256)?;
    Ok((dir, image))
}

fn spawn_verified(nsis_args: &[&str]) -> Result<i32, Failure> {
    let (mut dir, image) = stage_and_verify()?;
    let mut command = Command::new(dir.payload_path());
    command.current_dir(dir.path()).args(nsis_args);
    let launch_guard = dir.lock_payload().map_err(|_| Failure::Integrity)?;
    let mut child = command.spawn().map_err(|_| Failure::Start)?;
    drop(launch_guard);
    let status = child.wait().map_err(|_| Failure::Failed(1603))?;
    drop(image);
    drop(dir);
    Ok(status.code().unwrap_or(1603))
}

fn run_silent(args: HeadlessArgs) -> Result<i32, Failure> {
    let mut nsis_args = vec!["/S"];
    if args.no_shortcuts || args.desktop_shortcut.is_some() {
        nsis_args.push("/NS");
    }
    if args.update_mode {
        nsis_args.push("/UPDATE");
    }
    if args.relaunch {
        nsis_args.push("/R");
    }
    let code = spawn_verified(&nsis_args)?;
    if code != 0 {
        return Ok(code);
    }
    if let Some(desktop) = args.desktop_shortcut {
        let exe = platform::installed_exe().ok_or(Failure::Options)?;
        platform::apply_shortcuts(&exe, desktop).map_err(|_| Failure::Options)?;
    }
    if let Some(auto) = args.autostart {
        let exe = platform::installed_exe().ok_or(Failure::Options)?;
        platform::set_autostart(&exe, auto).map_err(|_| Failure::Options)?;
    }
    Ok(0)
}

pub fn install(options: Options, progress: impl Fn(Progress)) -> Result<i32, Failure> {
    progress(Progress::Verify);
    let (mut dir, image) = stage_and_verify()?;
    progress(Progress::Installing);
    let mut command = Command::new(dir.payload_path());
    // `/S /NS`: NSIS performs the silent install/upgrade (registry, uninstaller, Start Menu
    // cleanup) while this wrapper applies the exact Start Menu / Desktop / autostart choices.
    // `/UPDATE` on upgrade keeps the previous uninstaller from touching user data.
    command.current_dir(dir.path()).args(["/S", "/NS"]);
    if platform::installed_version().is_some() {
        command.arg("/UPDATE");
    }
    let launch_guard = dir.lock_payload().map_err(|_| Failure::Integrity)?;
    let mut child = command.spawn().map_err(|_| Failure::Start)?;
    drop(launch_guard);
    let status = child.wait().map_err(|_| Failure::Failed(1603))?;
    drop(image);
    drop(dir);
    let code = status.code().unwrap_or(1603);
    if code == CANCELLED {
        return Ok(CANCELLED);
    }
    if code != 0 {
        return Err(Failure::Failed(code));
    }
    progress(Progress::Options);
    apply_options(options)?;
    Ok(0)
}

pub fn apply_options(options: Options) -> Result<(), Failure> {
    let exe = platform::installed_exe().ok_or(Failure::Options)?;
    if !exe.is_file() {
        return Err(Failure::Options);
    }
    platform::apply_shortcuts(&exe, options.desktop_shortcut).map_err(|_| Failure::Options)?;
    platform::set_autostart(&exe, options.autostart).map_err(|_| Failure::Options)?;
    Ok(())
}

pub fn run_fallback_nsis() -> Result<i32, Failure> {
    spawn_verified(&[])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn never_downgrade_a_newer_installation() {
        assert!(newer_installed(Some("1.10.0"), "1.1.0"));
        assert!(newer_installed(Some("2.0.0"), "1.1.0"));
        assert!(newer_installed(Some("1.1.0.1"), "1.1.0"));
        assert!(newer_installed(Some("v1.2.0-beta"), "1.1.0"));
        assert!(!newer_installed(Some("1.1.0.0"), "1.1.0"));
        assert!(!newer_installed(Some("1.1.0"), "1.1.0"));
        assert!(!newer_installed(Some("1.0.0"), "1.1.0"));
        assert!(!newer_installed(Some("garbage"), "1.1.0"));
        assert!(!newer_installed(None, "1.1.0"));
    }

    #[test]
    fn package_version_is_the_release_version() {
        assert_eq!(env!("CARGO_PKG_VERSION"), "1.1.0");
    }

    #[test]
    fn exact_bytes_and_embedded_digest() {
        let expected = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        verify(&b"abc"[..], expected).unwrap();
        assert_eq!(verify(&b"abd"[..], expected), Err(Failure::Integrity));
        assert_eq!(HAS_PAYLOAD, !PAYLOAD.is_empty());
        if HAS_PAYLOAD {
            assert_eq!(PAYLOAD.len() as u64, PAYLOAD_BYTES);
            assert_eq!(PAYLOAD_SHA256.len(), 64);
            assert!(PAYLOAD_SHA256
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)));
            verify(PAYLOAD, PAYLOAD_SHA256).unwrap();
        } else {
            assert_eq!(install(Options::default(), |_| {}), Err(Failure::Missing));
            assert_eq!(run_fallback_nsis(), Err(Failure::Missing));
        }
    }

    #[test]
    fn headless_flags_are_strictly_allowlisted() {
        assert_eq!(headless(&[]), None);
        assert_eq!(headless(&["/NS".into()]), None);
        assert_eq!(
            headless(&["/S".into(), "/NS".into(), "/CT_DESKTOP=1".into()]),
            Some(Err(Failure::InvalidArgs))
        );
        for bad in [
            "/D=C:\\other",
            "--evil",
            "/CT_AUTOSTART=2",
            "/ct_desktop=1",
            "/PN_AUTOSTART=1",
            "",
        ] {
            assert_eq!(
                headless(&["/S".into(), bad.into()]),
                Some(Err(Failure::InvalidArgs))
            );
        }
        for duplicated in ["/NS", "/UPDATE", "/R", "/CT_AUTOSTART=1"] {
            assert_eq!(
                headless(&["/S".into(), duplicated.into(), duplicated.into()]),
                Some(Err(Failure::InvalidArgs))
            );
        }
        assert_eq!(
            headless(&[
                "/S".into(),
                "/CT_AUTOSTART=1".into(),
                "/CT_AUTOSTART=0".into()
            ]),
            Some(Err(Failure::InvalidArgs))
        );
        if !HAS_PAYLOAD {
            for silent in ["/S", "--silent"] {
                assert_eq!(
                    headless(&[
                        silent.into(),
                        "/UPDATE".into(),
                        "/CT_AUTOSTART=1".into(),
                        "/CT_DESKTOP=0".into()
                    ]),
                    Some(Err(Failure::Missing))
                );
            }
        }
    }

    #[test]
    fn failure_codes_match_windows_conventions() {
        assert_eq!(Failure::Missing.code(), 2);
        assert_eq!(Failure::InvalidArgs.code(), 87);
        assert_eq!(Failure::Integrity.code(), 23);
        assert_eq!(Failure::Failed(NEWER_INSTALLED).code(), 1638);
        assert_eq!(Failure::Options.code(), 1603);
    }
}
