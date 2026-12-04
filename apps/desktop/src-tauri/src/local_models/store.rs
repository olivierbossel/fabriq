//! What a catalogue model is made of, and the record of the models installed in `app_data_dir/models/`.
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

/// The only host models are downloaded from. Enforced here, so the interface cannot point a download elsewhere.
pub const HF_HOST: &str = "huggingface.co";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FileRole {
    /// The model's weights (`--model`).
    Weights,
    /// The vision projector of a vision model (`--mmproj`).
    Mmproj,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelFile {
    pub name: String,
    pub size: u64,
    pub sha256: String,
    pub role: FileRole,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ModelKind {
    /// Text, JSON and (with an mmproj file) images: served by the chat slot.
    Chat,
    /// Embeddings: served by the embedding slot with `--embeddings`.
    Embedding,
}

/// A catalogue entry as the interface sends it: where to download each file and how to run the model.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelSpec {
    pub id: String,
    pub repo: String,
    /// A pinned Hugging Face commit (40 hex characters), never a branch.
    pub revision: String,
    pub files: Vec<ModelFile>,
    pub kind: ModelKind,
    /// Context size given to llama-server (`-c`).
    pub context: u32,
}

fn is_hex(s: &str, len: usize) -> bool {
    s.len() == len && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

fn is_name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 120 && !s.starts_with('.') && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
}

impl ModelSpec {
    /// Checks every field the shell turns into a path, a URL or a process argument.
    pub fn validate(&self) -> Result<(), String> {
        if !is_name(&self.id) {
            return Err(format!("invalid model id {:?}", self.id));
        }
        let mut parts = self.repo.split('/');
        let (Some(owner), Some(name), None) = (parts.next(), parts.next(), parts.next()) else {
            return Err(format!("invalid repository {:?}", self.repo));
        };
        if !is_name(owner) || !is_name(name) {
            return Err(format!("invalid repository {:?}", self.repo));
        }
        if !is_hex(&self.revision, 40) {
            return Err("the revision must be a pinned commit (40 hex characters)".into());
        }
        if self.files.iter().filter(|f| f.role == FileRole::Weights).count() != 1 {
            return Err("a model needs exactly one weights file".into());
        }
        if self.files.iter().filter(|f| f.role == FileRole::Mmproj).count() > 1 || (self.kind == ModelKind::Embedding && self.files.len() != 1) {
            return Err("unexpected files for this kind of model".into());
        }
        for f in &self.files {
            if !is_name(&f.name) || !f.name.ends_with(".gguf") {
                return Err(format!("invalid file name {:?}", f.name));
            }
            if !is_hex(&f.sha256, 64) {
                return Err(format!("invalid sha256 for {}", f.name));
            }
            if f.size == 0 {
                return Err(format!("invalid size for {}", f.name));
            }
        }
        if !(512..=131_072).contains(&self.context) {
            return Err("invalid context size".into());
        }
        Ok(())
    }

    /// The download URL of one file: always `https://huggingface.co/<repo>/resolve/<commit>/<file>`.
    pub fn url(&self, file: &ModelFile) -> Result<reqwest::Url, String> {
        self.validate()?;
        reqwest::Url::parse(&format!("https://{HF_HOST}/{}/resolve/{}/{}", self.repo, self.revision, file.name)).map_err(|e| e.to_string())
    }

    pub fn file(&self, role: FileRole) -> Option<&ModelFile> {
        self.files.iter().find(|f| f.role == role)
    }

    pub fn total_size(&self) -> u64 {
        self.files.iter().map(|f| f.size).sum()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledModel {
    pub spec: ModelSpec,
    /// RFC 3339 date of the end of the download.
    pub installed_at: String,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct Installed {
    version: u32,
    models: BTreeMap<String, InstalledModel>,
}

/// The models folder and its `installed.json`.
#[derive(Debug, Clone)]
pub struct Store {
    pub root: PathBuf,
}

impl Store {
    pub fn new(root: PathBuf) -> Self {
        Self { root }
    }

    pub fn model_dir(&self, id: &str) -> PathBuf {
        self.root.join(id)
    }

    pub fn file_path(&self, id: &str, file: &ModelFile) -> PathBuf {
        self.model_dir(id).join(&file.name)
    }

    fn index(&self) -> PathBuf {
        self.root.join("installed.json")
    }

    fn read(&self) -> Installed {
        fs::read_to_string(self.index()).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Installed { version: 1, models: BTreeMap::new() })
    }

    fn write(&self, installed: &Installed) -> Result<(), String> {
        fs::create_dir_all(&self.root).map_err(|e| e.to_string())?;
        let tmp = self.index().with_extension("json.tmp");
        fs::write(&tmp, serde_json::to_string_pretty(installed).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        fs::rename(&tmp, self.index()).map_err(|e| e.to_string())
    }

    /// Installed models whose files are all still there with their size.
    pub fn list(&self) -> Vec<InstalledModel> {
        self.read().models.into_values().filter(|m| self.complete(&m.spec)).collect()
    }

    pub fn get(&self, id: &str) -> Option<InstalledModel> {
        self.read().models.remove(id).filter(|m| self.complete(&m.spec))
    }

    fn complete(&self, spec: &ModelSpec) -> bool {
        spec.files.iter().all(|f| fs::metadata(self.file_path(&spec.id, f)).map(|m| m.len() == f.size).unwrap_or(false))
    }

    pub fn add(&self, spec: &ModelSpec, installed_at: String) -> Result<InstalledModel, String> {
        let mut all = self.read();
        all.version = 1;
        let m = InstalledModel { spec: spec.clone(), installed_at };
        all.models.insert(spec.id.clone(), m.clone());
        self.write(&all)?;
        Ok(m)
    }

    /// Removes the record and the model's folder (downloaded and partial files).
    pub fn remove(&self, id: &str) -> Result<(), String> {
        if !is_name(id) {
            return Err("invalid model id".into());
        }
        let mut all = self.read();
        if all.models.remove(id).is_some() {
            self.write(&all)?;
        }
        match fs::remove_dir_all(self.model_dir(id)) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }

    /// Bytes already on disk for a model (finished and partial files), to show and to resume.
    pub fn bytes_present(&self, spec: &ModelSpec) -> u64 {
        spec.files.iter().map(|f| {
            let done = self.file_path(&spec.id, f);
            let part = part_path(&done);
            fs::metadata(&done).or_else(|_| fs::metadata(&part)).map(|m| m.len().min(f.size)).unwrap_or(0)
        }).sum()
    }
}

/// `<file>.part`: where a download writes until its sha256 is checked.
pub fn part_path(file: &Path) -> PathBuf {
    let mut name = file.file_name().unwrap_or_default().to_os_string();
    name.push(".part");
    file.with_file_name(name)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub fn spec() -> ModelSpec {
        ModelSpec {
            id: "nomic-embed-text-v1.5".into(),
            repo: "nomic-ai/nomic-embed-text-v1.5-GGUF".into(),
            revision: "0188c9bf409793f810680a5a431e7b899c46104c".into(),
            files: vec![ModelFile {
                name: "nomic-embed-text-v1.5.Q8_0.gguf".into(),
                size: 146_146_432,
                sha256: "3e24342164b3d94991ba9692fdc0dd08e3fd7362e0aacc396a9a5c54a544c3b7".into(),
                role: FileRole::Weights,
            }],
            kind: ModelKind::Embedding,
            context: 2048,
        }
    }

    #[test]
    fn url_is_pinned_on_hugging_face() {
        let s = spec();
        assert_eq!(
            s.url(&s.files[0]).unwrap().as_str(),
            "https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF/resolve/0188c9bf409793f810680a5a431e7b899c46104c/nomic-embed-text-v1.5.Q8_0.gguf"
        );
    }

    #[test]
    fn refuses_anything_that_could_leave_the_host_or_folder() {
        let bad = |f: fn(&mut ModelSpec)| {
            let mut s = spec();
            f(&mut s);
            s.validate().is_err()
        };
        assert!(bad(|s| s.repo = "a/b/c".into()));
        assert!(bad(|s| s.repo = "../x".into()));
        assert!(bad(|s| s.repo = "a/..".into()));
        assert!(bad(|s| s.repo = "@evil.com/x".into()));
        assert!(bad(|s| s.revision = "main".into()));
        assert!(bad(|s| s.files[0].name = "../../x.gguf".into()));
        assert!(bad(|s| s.files[0].name = "x.bin".into()));
        assert!(bad(|s| s.files[0].sha256 = "abc".into()));
        assert!(bad(|s| s.id = "../models".into()));
        assert!(bad(|s| s.id = "a/b".into()));
        assert!(bad(|s| s.files[0].role = FileRole::Mmproj));
        assert!(!bad(|_| {}));
        // Whatever the repository, the URL's host stays huggingface.co.
        let mut s = spec();
        s.repo = "evil.com/x".into();
        assert_eq!(s.url(&s.files[0]).unwrap().host_str(), Some(HF_HOST));
    }

    #[test]
    fn store_lists_only_complete_models() {
        let dir = std::env::temp_dir().join(format!("timbr-store-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let store = Store::new(dir.clone());
        let mut s = spec();
        s.files[0].size = 4;
        store.add(&s, "2026-12-04T00:00:00Z".into()).unwrap();
        assert!(store.list().is_empty(), "no file yet");
        fs::create_dir_all(store.model_dir(&s.id)).unwrap();
        fs::write(part_path(&store.file_path(&s.id, &s.files[0])), b"ab").unwrap();
        assert_eq!(store.bytes_present(&s), 2);
        fs::write(store.file_path(&s.id, &s.files[0]), b"abcd").unwrap();
        assert_eq!(store.list().len(), 1);
        assert!(store.get(&s.id).is_some());
        store.remove(&s.id).unwrap();
        assert!(store.list().is_empty());
        assert!(!store.model_dir(&s.id).exists());
        let _ = fs::remove_dir_all(&dir);
    }
}
