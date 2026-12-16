//! Sends provider requests built by `@timbr/ai`, adding the provider's key from the credential store.
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Duration;
use crate::local_models::{proxy, LocalModels};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequest {
    provider_id: String,
    auth: String,
    method: String,
    url: String,
    #[serde(default)]
    headers: HashMap<String, String>,
    body: Option<String>,
}

#[derive(Serialize)]
pub struct HttpResponse {
    status: u16,
    body: String,
}

/// The header carrying the key for an auth scheme, or None when the scheme sends no key.
pub fn auth_header(scheme: &str, key: &str) -> Result<Option<(&'static str, String)>, String> {
    match scheme {
        "bearer" => Ok(Some(("authorization", format!("Bearer {key}")))),
        "x-api-key" => Ok(Some(("x-api-key", key.to_string()))),
        "x-goog-api-key" => Ok(Some(("x-goog-api-key", key.to_string()))),
        "none" => Ok(None),
        other => Err(format!("unknown auth scheme {other}")),
    }
}

/// Headers the interface may not set: the key headers are only ever added here.
fn forbidden(name: &str) -> bool {
    matches!(name.to_ascii_lowercase().as_str(), "authorization" | "x-api-key" | "x-goog-api-key")
}

#[tauri::command]
pub async fn ai_http(app: tauri::AppHandle, req: HttpRequest) -> Result<HttpResponse, String> {
    use tauri::Manager;
    let key = |provider: &str| crate::secrets::read(&crate::workspaces::secret_id(&app, provider)?);
    send(req, app.try_state::<LocalModels>().as_deref(), key).await
}

/// Sends a request. `http://timbr.local/v1/…` goes to the built-in runtime (see `local_models::proxy`).
/// `key_of`: the stored key of a provider, if any.
pub async fn send(mut req: HttpRequest, local: Option<&LocalModels>, key_of: impl Fn(&str) -> Result<Option<String>, String>) -> Result<HttpResponse, String> {
    let mut url = reqwest::Url::parse(&req.url).map_err(|e| format!("invalid URL: {e}"))?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("only http and https URLs are allowed".into());
    }
    // Held until the answer is read, so the model's server is not stopped as idle meanwhile.
    let mut _lease = None;
    if proxy::is_local(&url) {
        let local = local.ok_or("local models are not available")?;
        match proxy::route(local, &req.method, &url, req.body.as_deref()).await? {
            proxy::Routed::Answer { status, body } => return Ok(HttpResponse { status, body }),
            proxy::Routed::Forward { url: to, lease } => {
                url = to;
                _lease = Some(lease);
                req.auth = "none".into();
            }
        }
    }
    let method = match req.method.as_str() {
        "GET" => reqwest::Method::GET,
        "POST" => reqwest::Method::POST,
        m => return Err(format!("method {m} not allowed")),
    };

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        // Local vision models on a CPU can take minutes per answer.
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|e| e.to_string())?;
    let mut builder = client.request(method, url);
    for (k, v) in &req.headers {
        if !forbidden(k) {
            builder = builder.header(k, v);
        }
    }
    // A key is optional for custom compatible endpoints: send it only if one is stored.
    if req.auth != "none"
        && let Some(key) = key_of(&req.provider_id)?
        && let Some((name, value)) = auth_header(&req.auth, &key)?
    {
        builder = builder.header(name, value);
    }
    if let Some(body) = req.body {
        builder = builder.body(body);
    }

    let res = builder.send().await.map_err(|e| {
        if e.is_connect() {
            format!("cannot connect: {e}")
        } else if e.is_timeout() {
            "the provider did not answer in time".to_string()
        } else {
            e.to_string()
        }
    })?;
    let status = res.status().as_u16();
    let body = res.text().await.map_err(|e| e.to_string())?;
    Ok(HttpResponse { status, body })
}

#[cfg(test)]
mod tests {
    use super::*;

    pub(super) fn no_key(_: &str) -> Result<Option<String>, String> {
        Ok(None)
    }

    #[test]
    fn key_header_per_scheme() {
        assert_eq!(auth_header("bearer", "k").unwrap(), Some(("authorization", "Bearer k".to_string())));
        assert_eq!(auth_header("x-api-key", "k").unwrap(), Some(("x-api-key", "k".to_string())));
        assert_eq!(auth_header("x-goog-api-key", "k").unwrap(), Some(("x-goog-api-key", "k".to_string())));
        assert_eq!(auth_header("none", "k").unwrap(), None);
        assert!(auth_header("basic", "k").is_err());
    }

    #[test]
    fn interface_cannot_set_key_headers() {
        assert!(forbidden("Authorization"));
        assert!(forbidden("X-API-KEY"));
        assert!(!forbidden("anthropic-version"));
    }
}

#[cfg(test)]
mod live {
    use super::*;
    use super::tests::no_key;

    /// Needs Ollama on localhost:11434: run with `cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn reaches_local_ollama() {
        let req = HttpRequest {
            provider_id: "none".into(),
            auth: "none".into(),
            method: "GET".into(),
            url: "http://localhost:11434/v1/models".into(),
            headers: HashMap::new(),
            body: None,
        };
        let res = tauri::async_runtime::block_on(send(req, None, no_key)).unwrap();
        assert_eq!(res.status, 200);
        assert!(res.body.contains("\"data\""));
    }

    /// Embeddings from the installed nomic-embed-text through `http://timbr.local/v1` (starts the bundled server):
    /// `TIMBR_MODELS_DIR=<app data>/models cargo test -- --ignored embeds_through_timbr_local`.
    #[test]
    #[ignore]
    fn embeds_through_timbr_local() {
        let root = std::path::PathBuf::from(std::env::var("TIMBR_MODELS_DIR").expect("TIMBR_MODELS_DIR"));
        let local = LocalModels::new(root.clone(), root.join("llama-server-test.log"));
        let req = |method: &str, path: &str, body: Option<String>| HttpRequest {
            provider_id: "builtin".into(), auth: "none".into(), method: method.into(),
            url: format!("http://timbr.local/v1{path}"), headers: HashMap::from([("content-type".into(), "application/json".into())]), body,
        };
        tauri::async_runtime::block_on(async {
            let list = send(req("GET", "/models", None), Some(&local), no_key).await.unwrap();
            assert!(list.body.contains("nomic-embed-text-v1.5"), "{}", list.body);
            assert!(local.runner.running().await.is_empty());
            let body = r#"{"model":"nomic-embed-text-v1.5","input":["Korpus Eiche 1920 mm","armoire chêne"]}"#.to_string();
            let res = send(req("POST", "/embeddings", Some(body)), Some(&local), no_key).await.unwrap();
            assert_eq!(res.status, 200, "{}", res.body);
            let v: serde_json::Value = serde_json::from_str(&res.body).unwrap();
            assert_eq!(v["data"].as_array().unwrap().len(), 2);
            assert_eq!(v["data"][0]["embedding"].as_array().unwrap().len(), 768);
            assert_eq!(local.runner.running().await, vec!["nomic-embed-text-v1.5".to_string()]);
        });
        local.runner.stop_all();
    }

    /// Replays requests built by `@timbr/ai` (`completionRequest` for the text, JSON and vision probes, saved as JSON
    /// in `TIMBR_PROBES`) through `http://timbr.local/v1` and prints the answers:
    /// `TIMBR_MODELS_DIR=… TIMBR_PROBES=probes.json cargo test -- --ignored probes_through_timbr_local --nocapture`.
    #[test]
    #[ignore]
    fn probes_through_timbr_local() {
        let root = std::path::PathBuf::from(std::env::var("TIMBR_MODELS_DIR").expect("TIMBR_MODELS_DIR"));
        let probes: HashMap<String, serde_json::Value> = serde_json::from_str(&std::fs::read_to_string(std::env::var("TIMBR_PROBES").expect("TIMBR_PROBES")).unwrap()).unwrap();
        let local = LocalModels::new(root.clone(), root.join("llama-server-test.log"));
        tauri::async_runtime::block_on(async {
            for name in ["text", "json", "vision"] {
                let r = &probes[name];
                let req = HttpRequest {
                    provider_id: r["providerId"].as_str().unwrap().into(), auth: r["auth"].as_str().unwrap().into(),
                    method: r["method"].as_str().unwrap().into(), url: r["url"].as_str().unwrap().into(),
                    headers: serde_json::from_value(r["headers"].clone()).unwrap(), body: r["body"].as_str().map(str::to_string),
                };
                let started = std::time::Instant::now();
                let res = send(req, Some(&local), no_key).await.unwrap();
                let v: serde_json::Value = serde_json::from_str(&res.body).unwrap_or_default();
                println!("{name}: {} in {:.1}s → {}", res.status, started.elapsed().as_secs_f32(), v["choices"][0]["message"]["content"]);
                assert_eq!(res.status, 200, "{}", res.body);
            }
        });
        local.runner.stop_all();
    }

    #[test]
    fn refuses_other_schemes() {
        let req = HttpRequest {
            provider_id: "x".into(), auth: "none".into(), method: "GET".into(),
            url: "file:///etc/passwd".into(), headers: HashMap::new(), body: None,
        };
        assert!(tauri::async_runtime::block_on(send(req, None, no_key)).is_err());
    }
}
