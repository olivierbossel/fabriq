//! Sends provider requests built by `@timbr/ai`, adding the provider's key from the credential store.
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Duration;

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
pub async fn ai_http(req: HttpRequest) -> Result<HttpResponse, String> {
    let url = reqwest::Url::parse(&req.url).map_err(|e| format!("invalid URL: {e}"))?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("only http and https URLs are allowed".into());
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
    if req.auth != "none" {
        if let Some(key) = crate::secrets::read(&req.provider_id)? {
            if let Some((name, value)) = auth_header(&req.auth, &key)? {
                builder = builder.header(name, value);
            }
        }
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
        let res = tauri::async_runtime::block_on(ai_http(req)).unwrap();
        assert_eq!(res.status, 200);
        assert!(res.body.contains("\"data\""));
    }

    #[test]
    fn refuses_other_schemes() {
        let req = HttpRequest {
            provider_id: "x".into(), auth: "none".into(), method: "GET".into(),
            url: "file:///etc/passwd".into(), headers: HashMap::new(), body: None,
        };
        assert!(tauri::async_runtime::block_on(ai_http(req)).is_err());
    }
}
