//! `http://timbr.local/v1`: the built-in provider's address. `ai_http` hands such requests here; the model named in
//! the body is started and the request goes to its server on 127.0.0.1.
use super::runner::Lease;
use super::store::ModelKind;
use super::LocalModels;

/// The fixed host of the built-in provider.
pub const HOST: &str = "timbr.local";

pub fn is_local(url: &reqwest::Url) -> bool {
    url.scheme() == "http" && url.host_str() == Some(HOST)
}

/// What to do with a request for the built-in provider.
pub enum Routed {
    /// Answered here, without a server.
    Answer { status: u16, body: String },
    /// Send to this URL while holding the lease (the server is not stopped meanwhile).
    Forward { url: reqwest::Url, lease: Lease },
}

/// The same path and query on a running server.
pub fn server_url(port: u16, url: &reqwest::Url) -> Result<reqwest::Url, String> {
    let mut out = reqwest::Url::parse(&format!("http://127.0.0.1:{port}")).map_err(|e| e.to_string())?;
    out.set_path(url.path());
    out.set_query(url.query());
    Ok(out)
}

/// The `model` of an OpenAI-style JSON body.
pub fn requested_model(body: Option<&str>) -> Option<String> {
    let v: serde_json::Value = serde_json::from_str(body?).ok()?;
    v.get("model")?.as_str().map(str::to_string)
}

fn error(status: u16, message: &str) -> Routed {
    Routed::Answer { status, body: serde_json::json!({ "error": { "message": message, "type": "invalid_request_error" } }).to_string() }
}

/// The installed models in the OpenAI list format.
pub fn model_list(state: &LocalModels) -> String {
    let data: Vec<_> = state.store.list().iter().map(|m| serde_json::json!({ "id": m.spec.id, "object": "model", "owned_by": "timbr" })).collect();
    serde_json::json!({ "object": "list", "data": data }).to_string()
}

pub async fn route(state: &LocalModels, method: &str, url: &reqwest::Url, body: Option<&str>) -> Result<Routed, String> {
    if !url.path().starts_with("/v1/") {
        return Ok(error(404, "unknown path"));
    }
    if method == "GET" {
        return Ok(if url.path() == "/v1/models" { Routed::Answer { status: 200, body: model_list(state) } } else { error(404, "unknown path") });
    }
    let Some(id) = requested_model(body) else {
        return Ok(error(400, "the request names no model"));
    };
    let Some(model) = state.store.get(&id) else {
        return Ok(error(404, &format!("model {id} is not installed on this computer")));
    };
    let embeddings = url.path() == "/v1/embeddings";
    if embeddings != (model.spec.kind == ModelKind::Embedding) {
        let msg = if embeddings { format!("{id} is not an embedding model") } else { format!("{id} only computes embeddings") };
        return Ok(error(400, &msg));
    }
    let lease = state.runner.lease(&state.store, &model).await?;
    Ok(Routed::Forward { url: server_url(lease.port, url)?, lease })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::local_models::store::tests::spec;
    use std::path::PathBuf;

    fn state(name: &str) -> (LocalModels, PathBuf) {
        let root = std::env::temp_dir().join(format!("timbr-proxy-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        (LocalModels::new(root.clone(), root.join("log")), root)
    }

    fn answer(r: Routed) -> (u16, String) {
        match r {
            Routed::Answer { status, body } => (status, body),
            Routed::Forward { .. } => panic!("expected an answer"),
        }
    }

    #[test]
    fn recognises_the_built_in_host() {
        assert!(is_local(&reqwest::Url::parse("http://timbr.local/v1/models").unwrap()));
        assert!(!is_local(&reqwest::Url::parse("https://timbr.local/v1/models").unwrap()));
        assert!(!is_local(&reqwest::Url::parse("http://localhost:11434/v1").unwrap()));
    }

    #[test]
    fn rewrites_to_the_server() {
        let u = reqwest::Url::parse("http://timbr.local/v1/chat/completions?x=1").unwrap();
        assert_eq!(server_url(5555, &u).unwrap().as_str(), "http://127.0.0.1:5555/v1/chat/completions?x=1");
    }

    #[test]
    fn reads_the_model() {
        assert_eq!(requested_model(Some(r#"{"model":"gemma-3-4b","messages":[]}"#)).as_deref(), Some("gemma-3-4b"));
        assert_eq!(requested_model(Some("not json")), None);
        assert_eq!(requested_model(None), None);
    }

    #[test]
    fn lists_installed_models_and_refuses_unknown_ones() {
        let (s, root) = state("list");
        let m = spec();
        std::fs::create_dir_all(s.store.model_dir(&m.id)).unwrap();
        let mut small = m.clone();
        small.files[0].size = 3;
        std::fs::write(s.store.file_path(&m.id, &small.files[0]), b"abc").unwrap();
        s.store.add(&small, String::new()).unwrap();
        tauri::async_runtime::block_on(async {
            let (status, body) = answer(route(&s, "GET", &reqwest::Url::parse("http://timbr.local/v1/models").unwrap(), None).await.unwrap());
            assert_eq!(status, 200);
            assert!(body.contains("\"id\":\"nomic-embed-text-v1.5\""));
            let chat = reqwest::Url::parse("http://timbr.local/v1/chat/completions").unwrap();
            let (status, body) = answer(route(&s, "POST", &chat, Some(r#"{"model":"nope"}"#)).await.unwrap());
            assert_eq!(status, 404);
            assert!(body.contains("nope is not installed"));
            let (status, _) = answer(route(&s, "POST", &chat, Some(r#"{"model":"nomic-embed-text-v1.5"}"#)).await.unwrap());
            assert_eq!(status, 400, "an embedding model does not chat");
            assert!(s.runner.running().await.is_empty(), "nothing started");
        });
        let _ = std::fs::remove_dir_all(&root);
    }
}
