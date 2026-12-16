use serde::{Deserialize, Serialize};
use std::{
    cmp::Ordering,
    sync::atomic::{AtomicBool, Ordering as AtomicOrdering},
};

const REPO: &str = "https://github.com/See-YouL/MDReader/releases";
static STARTED: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn claim_update_startup() -> bool {
    !STARTED.swap(true, AtomicOrdering::Relaxed)
}

#[derive(Deserialize, Serialize, Clone)]
#[serde(rename_all(serialize = "camelCase"))]
struct UpdateAssetInfo {
    name: String,
    #[serde(rename(deserialize = "browser_download_url"))]
    download_url: String,
    size: u64,
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    published_at: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<UpdateAssetInfo>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    current_version: String,
    latest_version: String,
    has_update: bool,
    release_name: Option<String>,
    release_notes: String,
    published_at: String,
    release_url: String,
    installer_type: Installer,
    arch: &'static str,
    recommended_download_url: Option<String>,
    assets: Vec<UpdateAssetInfo>,
}

fn version(s: &str) -> Option<[u64; 3]> {
    let mut parts = s.strip_prefix(['v', 'V']).unwrap_or(s).split('.');
    let mut numbers = [0; 3];
    for n in &mut numbers {
        let part = parts.next()?;
        if (part.len() > 1 && part.starts_with('0')) || !part.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        *n = part.parse().ok()?;
    }
    parts.next().is_none().then_some(numbers)
}

fn compare_semver(current: &str, latest: &str) -> Ordering {
    match (version(current), version(latest)) {
        (Some(a), Some(b)) => a.cmp(&b),
        _ => Ordering::Equal,
    }
}

#[derive(Serialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
enum Installer {
    Nsis,
    Msi,
    Unknown,
}

#[derive(Default)]
struct Evidence {
    nsis: bool,
    msi: bool,
    nsis_record: bool,
    msi_record: bool,
}

impl Evidence {
    fn classify(&self) -> Installer {
        match (self.nsis, self.msi, self.nsis_record, self.msi_record) {
            (true, false, true, false) => Installer::Nsis,
            (false, true, false, true) => Installer::Msi,
            _ => Installer::Unknown,
        }
    }
}

#[cfg(windows)]
fn read_installation() -> std::io::Result<Installer> {
    use std::{io, path::Path};
    use winreg::{enums::*, RegKey};
    let exe = dunce::canonicalize(std::env::current_exe()?)?;
    let dir = exe.parent().ok_or(io::ErrorKind::InvalidData)?;
    let matches_path = |value: &str, target: &Path| {
        let path = Path::new(value.trim_matches('"'));
        path.is_absolute()
            && !value.trim_matches('"').starts_with(r"\\")
            && dunce::canonicalize(path).is_ok_and(|p| p == target)
    };
    fn optional<T: winreg::types::FromRegValue>(key: &RegKey, name: &str) -> io::Result<Option<T>> {
        match key.get_value(name) {
            Ok(v) => Ok(Some(v)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(e) => Err(e),
        }
    }
    let mut detected = Installer::Unknown;
    let mut records = (false, false);
    for hive in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
        let root = RegKey::predef(hive);
        for view in [KEY_WOW64_32KEY, KEY_WOW64_64KEY] {
            let flags = KEY_READ | view;
            let open = |path: &str| match root.open_subkey_with_flags(path, flags) {
                Ok(k) => Ok(Some(k)),
                Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
                Err(e) => Err(e),
            };
            let mut evidence = Evidence::default();
            if let Some(key) = open(r"Software\MDReader\MDReader")? {
                let same = |name: &str| -> io::Result<bool> {
                    Ok(optional::<String>(&key, name)?.is_some_and(|p| matches_path(&p, dir)))
                };
                evidence.nsis = same("")?;
                evidence.msi = same("InstallDir")?;
            }
            let Some(uninstall) = open(r"Software\Microsoft\Windows\CurrentVersion\Uninstall")?
            else {
                continue;
            };
            for entry in uninstall.enum_keys() {
                let id = entry?;
                let guid = id.starts_with('{') && id.ends_with('}') && id.len() == 38;
                if !guid && !id.eq_ignore_ascii_case("MDReader") {
                    continue;
                }
                let key = uninstall.open_subkey_with_flags(&id, flags)?;
                if optional::<String>(&key, "DisplayName")?.as_deref() != Some("MDReader") {
                    continue;
                }
                if guid && optional::<u32>(&key, "WindowsInstaller")? == Some(1) {
                    evidence.msi_record |= optional::<String>(&key, "InstallLocation")?
                        .is_some_and(|p| matches_path(&p, dir));
                } else if !guid {
                    evidence.nsis_record |= optional::<String>(&key, "UninstallString")?
                        .is_some_and(|p| matches_path(&p, &dir.join("uninstall.exe")));
                }
            }
            records.0 |= evidence.nsis || evidence.nsis_record;
            records.1 |= evidence.msi || evidence.msi_record;
            if records == (true, true) {
                return Ok(Installer::Unknown);
            }
            if evidence.classify() != Installer::Unknown {
                detected = evidence.classify();
            }
        }
    }
    Ok(detected)
}

fn detect_installer_type() -> Installer {
    #[cfg(windows)]
    if !cfg!(debug_assertions) {
        return read_installation().unwrap_or(Installer::Unknown);
    }
    Installer::Unknown
}

fn recommendation(
    assets: &[UpdateAssetInfo],
    tag: &str,
    arch: &str,
    kind: Installer,
) -> Option<String> {
    let ver = tag.trim_start_matches(['v', 'V']);
    let suffix = match kind {
        Installer::Nsis => "-setup.exe",
        Installer::Msi => "_zh-CN.msi",
        Installer::Unknown => return None,
    };
    let name = format!("MDReader_{ver}_{arch}{suffix}");
    let mut matches = assets.iter().filter(|a| a.name == name);
    let asset = matches.next()?;
    let url = format!("{REPO}/download/{tag}/{name}");
    (matches.next().is_none() && asset.download_url == url && asset.size > 0).then_some(url)
}

fn result(
    release: Release,
    current: &str,
    kind: Installer,
    arch: &'static str,
) -> Result<UpdateCheckResult, String> {
    let tag = &release.tag_name;
    if release.draft || release.prerelease || version(tag).is_none() {
        return Err("未找到有效的正式版本。".into());
    }
    let has_update = compare_semver(current, tag) == Ordering::Less;
    Ok(UpdateCheckResult {
        current_version: current.into(),
        latest_version: tag.trim_start_matches(['v', 'V']).into(),
        has_update,
        release_name: release.name,
        release_notes: release
            .body
            .unwrap_or_default()
            .chars()
            .take(4000)
            .collect(),
        published_at: release.published_at,
        release_url: format!("{REPO}/tag/{tag}"),
        installer_type: kind,
        arch,
        recommended_download_url: if has_update {
            recommendation(&release.assets, tag, arch, kind)
        } else {
            None
        },
        assets: release.assets,
    })
}

#[tauri::command]
pub async fn check_for_updates(
    proxy_mode: Option<String>,
    proxy_url: Option<String>,
) -> Result<UpdateCheckResult, String> {
    let current = env!("CARGO_PKG_VERSION");
    let ua = format!("MDReader/{current}");
    let effective_mode = match proxy_mode.as_deref() {
        Some(m) => Some(m),
        None if proxy_url.as_deref().is_some_and(|s| !s.trim().is_empty()) => Some("custom"),
        None => Some("system"),
    };
    let (client, _) = crate::core::http::build_http_client(
        effective_mode,
        proxy_url.as_deref(),
        8,
        false,
        &ua,
    )?;
    let response = client
        .get("https://api.github.com/repos/See-YouL/MDReader/releases/latest")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "检查更新超时，请稍后重试。"
            } else {
                "无法连接 GitHub，请检查网络或代理设置。"
            }
        })?;
    match response.status().as_u16() {
        200 => (),
        403 | 429 => return Err("GitHub 访问受限或请求次数过多，请稍后重试。".into()),
        404 => return Err("暂未找到正式发布版本。".into()),
        code => return Err(format!("GitHub 请求失败（HTTP {code}）。")),
    }
    let release = response.json::<Release>().await.map_err(|e| {
        if e.is_timeout() {
            "检查更新超时，请稍后重试。"
        } else {
            "无法读取 GitHub 发布信息。"
        }
    })?;
    let arch = match std::env::consts::ARCH {
        "x86_64" => "x64",
        "aarch64" => "arm64",
        "x86" => "x86",
        _ => "unknown",
    };
    let kind = tauri::async_runtime::spawn_blocking(detect_installer_type)
        .await
        .unwrap_or(Installer::Unknown);
    result(release, current, kind, arch)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_numeric_stable_tags() {
        assert_eq!(compare_semver("v1.0.2", "V1.0.10"), Ordering::Less);
        assert_eq!(compare_semver("1.0.1", "v1.0.1"), Ordering::Equal);
        assert_eq!(compare_semver("2.0.0", "1.99.99"), Ordering::Greater);
        assert_eq!(compare_semver("1.2.99", "1.3.0"), Ordering::Less);
        for tag in [
            "1.2",
            "1.2.3.4",
            "vv1.2.3",
            "v1.2.3-beta",
            "v01.2.3",
            "1.2.+3",
            "../bad",
        ] {
            assert!(version(tag).is_none());
        }
    }

    #[test]
    fn requires_two_consistent_records() {
        for bits in 0..16 {
            let e = Evidence {
                nsis: bits & 1 != 0,
                msi: bits & 2 != 0,
                nsis_record: bits & 4 != 0,
                msi_record: bits & 8 != 0,
            };
            assert_eq!(
                e.classify(),
                match bits {
                    5 => Installer::Nsis,
                    10 => Installer::Msi,
                    _ => Installer::Unknown,
                }
            );
        }
    }

    #[test]
    fn only_unique_same_format_assets_from_this_release() {
        let tag = "v1.0.2";
        for (kind, suffix) in [
            (Installer::Nsis, "-setup.exe"),
            (Installer::Msi, "_zh-CN.msi"),
        ] {
            let name = format!("MDReader_1.0.2_x64{suffix}");
            let url = format!("{REPO}/download/{tag}/{name}");
            let asset = UpdateAssetInfo {
                name,
                download_url: url.clone(),
                size: 1,
            };
            let items = std::slice::from_ref(&asset);
            assert_eq!(recommendation(items, tag, "x64", kind), Some(url));
            assert_eq!(recommendation(items, tag, "arm64", kind), None);
            assert_eq!(recommendation(items, tag, "x64", Installer::Unknown), None);
            assert_eq!(recommendation(items, "v1.0.3", "x64", kind), None);
            assert_eq!(recommendation(&[], tag, "x64", kind), None);
            assert_eq!(
                recommendation(&[asset.clone(), asset.clone()], tag, "x64", kind),
                None
            );
            assert_eq!(
                recommendation(
                    &[UpdateAssetInfo {
                        download_url: "https://example.org/".into(),
                        ..asset
                    }],
                    tag,
                    "x64",
                    kind
                ),
                None
            );
        }
    }

    #[test]
    fn maps_github_response_to_ipc_and_excludes_previews() {
        let fixture = serde_json::json!({
            "tag_name":"v1.0.2","draft":false,"prerelease":false,"published_at":"2026-12-17T00:00:00Z",
            "assets":[{"name":"MDReader_1.0.2_x64-setup.exe","size":42,
            "browser_download_url":format!("{REPO}/download/v1.0.2/MDReader_1.0.2_x64-setup.exe")}]
        });
        let parse = |value| {
            result(
                serde_json::from_value(value).unwrap(),
                "1.0.1",
                Installer::Nsis,
                "x64",
            )
        };
        let ipc = serde_json::to_value(parse(fixture.clone()).unwrap()).unwrap();
        assert_eq!(ipc["hasUpdate"], true);
        assert_eq!(ipc["installerType"], "nsis");
        assert!(ipc["recommendedDownloadUrl"].is_string());
        assert_eq!(
            ipc["recommendedDownloadUrl"],
            ipc["assets"][0]["downloadUrl"]
        );
        for flag in ["prerelease", "draft"] {
            let mut invalid = fixture.clone();
            invalid[flag] = true.into();
            assert!(parse(invalid).is_err());
        }
    }
}
