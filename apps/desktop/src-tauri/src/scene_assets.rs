//! Optional assets of Present mode downloaded on demand: the 4k HDRI environments (CC0, Poly Haven). Same verified
//! download as the local models (`.part` file, resume, size and sha256 check, then rename), restricted to Poly Haven's
//! download host; kept in `<app data>/scene-assets/`.
use crate::local_models::download::{fetch_file, DownloadEvent, Progress};
use crate::local_models::store::{FileRole, ModelFile};
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::time::Duration;
use tauri::ipc::{Channel, Response};
use tauri::{AppHandle, Manager};

const HOST: &str = "dl.polyhaven.org";
const PREFIX: &str = "/file/ph-assets/HDRIs/hdr/4k/";

/// A downloadable asset: its file name (also its name on disk), where it comes from, its size and sha256.
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneAsset {
    pub name: String,
    pub url: String,
    pub size: u64,
    pub sha256: String,
}

/// Only `<id>_4k.hdr` names, lowercase letters, digits and underscores: no path can be written outside the folder.
pub fn valid_name(name: &str) -> bool {
    name.len() <= 80
        && name.ends_with("_4k.hdr")
        && name.trim_end_matches("_4k.hdr").chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
        && !name.starts_with('_')
}

/// The asset's URL when it is Poly Haven's https download of that very file.
pub fn checked_url(asset: &SceneAsset) -> Result<reqwest::Url, String> {
    if !valid_name(&asset.name) {
        return Err("invalid name".into());
    }
    let url = reqwest::Url::parse(&asset.url).map_err(|e| e.to_string())?;
    if url.scheme() != "https" || url.host_str() != Some(HOST) || url.path() != format!("{PREFIX}{}", asset.name) || url.query().is_some() {
        return Err(format!("url refused: {}", asset.url));
    }
    if asset.sha256.len() != 64 || !asset.sha256.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("invalid sha256".into());
    }
    Ok(url)
}

fn dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("scene-assets"))
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .user_agent("timbr")
        .build()
        .map_err(|e| e.to_string())
}

/// Names of the assets already downloaded (complete files only).
#[tauri::command]
pub fn scene_assets_present(app: AppHandle) -> Result<Vec<String>, String> {
    let d = dir(&app)?;
    let Ok(entries) = std::fs::read_dir(&d) else { return Ok(vec![]) };
    Ok(entries.filter_map(|e| e.ok()).filter_map(|e| e.file_name().into_string().ok()).filter(|n| valid_name(n)).collect())
}

/// Downloads (or resumes) an asset; rejects with `http:<status>`, `network: …`, `sha_mismatch:<name>` or a refusal.
#[tauri::command]
pub async fn scene_asset_download(app: AppHandle, asset: SceneAsset, channel: Channel<DownloadEvent>) -> Result<(), String> {
    let url = checked_url(&asset)?;
    let target = dir(&app)?.join(&asset.name);
    let file = ModelFile { name: asset.name.clone(), size: asset.size, sha256: asset.sha256.to_lowercase(), role: FileRole::Weights };
    let send = move |e: DownloadEvent| {
        let _ = channel.send(e);
    };
    let mut progress = Progress::new(0, asset.size, &send);
    let cancel = AtomicBool::new(false);
    fetch_file(&client()?, url, &target, &file, &cancel, &mut progress).await?;
    send(DownloadEvent::Done);
    Ok(())
}

/// The bytes of a downloaded asset (raw IPC response, no JSON).
#[tauri::command]
pub async fn scene_asset_read(app: AppHandle, name: String) -> Result<Response, String> {
    if !valid_name(&name) {
        return Err("invalid name".into());
    }
    let bytes = tokio::fs::read(dir(&app)?.join(&name)).await.map_err(|e| e.to_string())?;
    Ok(Response::new(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asset(name: &str, url: &str) -> SceneAsset {
        SceneAsset { name: name.into(), url: url.into(), size: 1, sha256: "a".repeat(64) }
    }

    #[test]
    fn only_poly_haven_4k_hdris_are_fetched() {
        let ok = |n: &str, u: &str| checked_url(&asset(n, u)).is_ok();
        assert!(ok("meadow_2_4k.hdr", "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/meadow_2_4k.hdr"));
        assert!(!ok("meadow_2_4k.hdr", "http://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/meadow_2_4k.hdr"));
        assert!(!ok("meadow_2_4k.hdr", "https://dl.polyhaven.org.evil.com/file/ph-assets/HDRIs/hdr/4k/meadow_2_4k.hdr"));
        assert!(!ok("meadow_2_4k.hdr", "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/other_4k.hdr"));
        assert!(!ok("../x_4k.hdr", "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/../x_4k.hdr"));
        assert!(!ok("meadow_2_4k.hdr", "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/meadow_2_4k.hdr?x=1"));
    }

    #[test]
    fn names_stay_in_the_folder() {
        assert!(valid_name("venice_sunset_4k.hdr"));
        assert!(!valid_name("../venice_sunset_4k.hdr"));
        assert!(!valid_name("venice/sunset_4k.hdr"));
        assert!(!valid_name("venice_sunset.hdr"));
        assert!(!valid_name("_4k.hdr"));
    }
}
