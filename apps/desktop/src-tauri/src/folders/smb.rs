//! A connected folder on an SMB server (SMB 2 and 3: Samba, NAS, Windows), through the pure-Rust `smb2` crate: no
//! mounting, the same on every system. One connection per share, opened on first use and kept.
use super::{hidden, litter, parts, Entry, Login};
use smb2::{ClientConfig, Error, ErrorKind, SmbClient, Tree};
use std::time::Duration;
use tokio::sync::Mutex;

const CONNECT: Duration = Duration::from_secs(8);
/// A NAS may have to wake a sleeping disk.
const RESPONSE: Duration = Duration::from_secs(30);
const CHUNK: usize = 1024 * 1024;

fn coded(e: &Error) -> String {
    use ErrorKind as K;
    let code = match e.kind() {
        K::AuthRequired | K::GuestSessionRefused | K::SigningRequired => "auth",
        K::AccessDenied => "denied",
        K::NotFound => "not_found",
        K::AlreadyExists => "exists",
        K::DiskFull => "full",
        K::TooLarge => "too_large",
        K::InvalidName | K::IsADirectory | K::NotADirectory => "invalid",
        K::ConnectionLost | K::TimedOut | K::SessionExpired | K::HostLookupFailed | K::Io | K::DfsTargetUnreachable => "offline",
        _ => "failed",
    };
    format!("{code}: {e}")
}

/// The connection is of no more use: the next call opens a new one.
fn lost(e: &Error) -> bool {
    matches!(e.kind(), ErrorKind::ConnectionLost | ErrorKind::TimedOut | ErrorKind::SessionExpired | ErrorKind::Io)
}

/// The server as it is kept: a name or an address, with its port only when it is not 445.
pub fn server_name(input: &str) -> Result<String, String> {
    let s = input.trim();
    let s = s.strip_prefix("smb://").or_else(|| s.strip_prefix("\\\\")).or_else(|| s.strip_prefix("//")).unwrap_or(s);
    let s = s.trim_end_matches(['/', '\\']);
    let s = s.strip_suffix(":445").filter(|rest| !rest.contains(':') || rest.ends_with(']')).unwrap_or(s);
    if s.is_empty() || s.len() > 255 || s.contains(['/', '\\', '@', ' ', '\0']) {
        return Err("invalid: the server is a name or an address, such as nas.local or 192.168.1.20".into());
    }
    Ok(s.to_string())
}

fn address(server: &str) -> Result<String, String> {
    let s = server_name(server)?;
    // An IPv6 address needs its brackets before a port.
    Ok(if s.starts_with('[') { if s.ends_with(']') { format!("{s}:445") } else { s } }
    else if s.matches(':').count() > 1 { format!("[{s}]:445") }
    else if s.contains(':') { s }
    else { format!("{s}:445") })
}

async fn connect(login: &Login) -> Result<SmbClient, String> {
    // DOMAIN\user, as Windows writes it.
    let (domain, username) = login.username.split_once('\\').unwrap_or(("", &login.username));
    let config = ClientConfig {
        addr: address(&login.server)?,
        timeout: CONNECT,
        response_timeout: Some(RESPONSE),
        username: username.into(),
        password: login.password.clone(),
        domain: domain.into(),
        ..ClientConfig::default()
    };
    SmbClient::connect(config).await.map_err(|e| match e.kind() {
        // At login, "access denied" is a refused account.
        ErrorKind::AccessDenied => format!("auth: {e}"),
        _ => coded(&e),
    })
}

/// The server's disk shares, without the hidden ones.
pub async fn shares(login: &Login) -> Result<Vec<String>, String> {
    let mut names: Vec<String> = connect(login).await?.list_shares().await.map_err(|e| coded(&e))?.into_iter().map(|s| s.name).collect();
    names.sort_by_key(|n| n.to_lowercase());
    Ok(names)
}

struct Open {
    client: SmbClient,
    tree: Tree,
}

pub struct Share {
    login: Login,
    share: String,
    open: Mutex<Option<Open>>,
}

/// Runs `$op` on the open share, opening it first; a lost connection is opened again and `$op` retried once. Only for
/// operations that change nothing when repeated.
macro_rules! retried {
    ($self:ident, |$o:ident| $op:expr) => {{
        let mut guard = $self.open.lock().await;
        let mut again = guard.is_some();
        loop {
            if guard.is_none() {
                *guard = Some($self.connect().await?);
            }
            let $o = guard.as_mut().expect("opened above");
            match $op.await {
                Ok(v) => break Ok(v),
                Err(e) => {
                    if lost(&e) {
                        *guard = None;
                        if again {
                            again = false;
                            continue;
                        }
                    }
                    break Err(coded(&e));
                }
            }
        }
    }};
}

impl Share {
    pub fn new(login: Login, share: &str) -> Share {
        Share { login, share: share.to_string(), open: Mutex::new(None) }
    }

    async fn connect(&self) -> Result<Open, String> {
        if self.share.is_empty() || self.share.contains(['/', '\\']) {
            return Err("invalid: the name of a share".into());
        }
        let mut client = connect(&self.login).await?;
        let tree = client.connect_share(&self.share).await.map_err(|e| coded(&e))?;
        Ok(Open { client, tree })
    }

    pub async fn list(&self, path: &str) -> Result<Vec<Entry>, String> {
        let entries = retried!(self, |o| o.client.list_directory(&mut o.tree, path))?;
        Ok(entries
            .into_iter()
            .filter(|e| !hidden(&e.name) && !e.is_link() && parts(&e.name).is_ok())
            .map(|e| Entry {
                dir: e.is_directory,
                size: if e.is_directory { 0 } else { e.size },
                modified: e.modified.to_system_time().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as i64),
                name: e.name,
            })
            .collect())
    }

    pub async fn read(&self, path: &str, limit: u64) -> Result<Vec<u8>, String> {
        let info = retried!(self, |o| o.client.stat(&mut o.tree, path))?;
        if info.is_directory {
            return Err(format!("invalid: {path} is not a file"));
        }
        if info.size > limit {
            return Err(format!("too_large: {path}"));
        }
        retried!(self, |o| o.client.read_file_pipelined(&mut o.tree, path))
    }

    /// Not repeated after a lost connection: the file may have been created.
    pub async fn create_new(&self, path: &str, bytes: &[u8]) -> Result<(), String> {
        // A cheap call first, so a connection that went stale is renewed before the write.
        let parent = path.rsplit_once('/').map_or("", |(p, _)| p);
        self.list(parent).await?;
        let mut guard = self.open.lock().await;
        let Some(o) = guard.as_mut() else { return Err("offline: the connection was lost".into()) };
        let written = async {
            let mut w = o.client.create_file_writer_exclusive(&o.tree, path).await?;
            for chunk in bytes.chunks(CHUNK) {
                w.write_chunk(chunk).await?;
            }
            w.finish().await
        }
        .await;
        match written {
            Ok(_) => Ok(()),
            Err(e) => {
                if lost(&e) {
                    *guard = None;
                }
                Err(coded(&e))
            }
        }
    }

    /// Writes a file in one step, over the one that is there: a reader sees the old content or the new one.
    pub async fn replace(&self, path: &str, bytes: &[u8]) -> Result<(), String> {
        let (parent, name) = path.rsplit_once('/').unwrap_or(("", path));
        let tmp = super::joined(parent, &format!(".{name}.{}.tmp", super::new_id()));
        self.create_new(&tmp, bytes).await?;
        let mut tries = 0;
        loop {
            let options = smb2::RenameOptions::new().replace_if_exists(true);
            match retried!(self, |o| o.client.rename_with(&o.tree, &tmp, path, options)) {
                // Windows refuses while another computer reads the file.
                Err(e) if e.starts_with("denied:") && tries < 5 => {
                    tries += 1;
                    tokio::time::sleep(std::time::Duration::from_millis(80 * tries)).await;
                }
                Err(e) => {
                    let _ = self.delete(&tmp).await;
                    return Err(e);
                }
                Ok(_) => return Ok(()),
            }
        }
    }

    /// Deletes a file; one that is already gone is fine.
    pub async fn delete(&self, path: &str) -> Result<(), String> {
        match retried!(self, |o| o.client.delete_file(&o.tree, path)) {
            Err(e) if !e.starts_with("not_found:") => Err(e),
            _ => Ok(()),
        }
    }

    pub async fn create_dir(&self, path: &str) -> Result<(), String> {
        match retried!(self, |o| o.client.create_directory(&o.tree, path)) {
            Err(e) if !e.starts_with("exists:") => Err(e),
            _ => Ok(()),
        }
    }

    /// Creates a folder that is not there yet. `exists:` when it is.
    pub async fn make_dir(&self, path: &str) -> Result<(), String> {
        retried!(self, |o| o.client.create_directory(&o.tree, path)).map(|_| ())
    }

    /// Renames a file or a folder. `exists:` when the name is taken, `denied:` while someone has a file of it open.
    pub async fn rename(&self, from: &str, to: &str) -> Result<(), String> {
        retried!(self, |o| o.client.rename(&o.tree, from, to)).map(|_| ())
    }

    /// Deletes a folder with nothing in it but what a system left there. `exists:` when it holds something.
    pub async fn remove_dir(&self, path: &str) -> Result<(), String> {
        let names: Vec<String> = match retried!(self, |o| o.client.list_directory(&mut o.tree, path)) {
            Err(e) if e.starts_with("not_found:") => return Ok(()),
            r => r?.into_iter().map(|e| e.name).filter(|n| n != "." && n != "..").collect(),
        };
        if !names.iter().all(|n| litter(n)) {
            return Err(format!("exists: {path} is not empty"));
        }
        for n in names {
            self.delete(&super::joined(path, &n)).await?;
        }
        retried!(self, |o| o.client.delete_directory(&o.tree, path)).map(|_| ())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn servers_as_people_write_them() {
        for (input, addr) in [
            ("nas", "nas:445"), (" smb://nas.local/ ", "nas.local:445"), ("\\\\SERVEUR", "SERVEUR:445"), ("192.168.1.20", "192.168.1.20:445"),
            ("nas:1445", "nas:1445"), ("nas:445", "nas:445"), ("fe80::1", "[fe80::1]:445"), ("[fe80::1]:1445", "[fe80::1]:1445"),
        ] {
            assert_eq!(address(input).unwrap(), addr, "{input}");
        }
        assert_eq!(server_name("nas:445").unwrap(), "nas");
        for bad in ["", "smb://", "nas/share", "user@nas"] {
            assert!(server_name(bad).is_err(), "{bad}");
        }
    }

    /* Against a real Samba server: `scripts/test-smb.sh` starts one in Docker and runs these. --------------------- */

    fn server() -> String {
        std::env::var("TIMBR_SMB_TEST").expect("run through scripts/test-smb.sh")
    }
    fn anna(password: &str) -> Login {
        Login { server: server(), username: "anna".into(), password: password.into() }
    }
    fn run<T>(f: impl std::future::Future<Output = T>) -> T {
        tokio::runtime::Builder::new_multi_thread().enable_all().build().unwrap().block_on(f)
    }

    #[test]
    #[ignore]
    fn smb_login_and_shares() {
        run(async {
            let names = shares(&anna("secret")).await.unwrap();
            assert!(names.contains(&"atelier".to_string()), "{names:?}");
            assert!(shares(&anna("wrong")).await.unwrap_err().starts_with("auth:"));
            let e = Share::new(anna("secret"), "nothing").list("").await.unwrap_err();
            assert!(e.starts_with("not_found:"), "{e}");
            let guest = Login { server: server(), username: String::new(), password: String::new() };
            Share::new(guest.clone(), "public").list("").await.unwrap();
            assert!(Share::new(guest, "atelier").list("").await.is_err());
            let gone = Login { server: "127.0.0.1:1".into(), ..anna("secret") };
            assert!(shares(&gone).await.unwrap_err().starts_with("offline:"));
        });
    }

    #[test]
    #[ignore]
    fn smb_files_and_two_writers() {
        run(async {
            let a = Share::new(anna("secret"), "atelier");
            let b = Share::new(anna("secret"), "atelier");
            let dir = format!("Essai é {}", crate::folders::new_id());
            a.create_dir(&dir).await.unwrap();
            a.create_dir(&dir).await.unwrap();
            let big: Vec<u8> = (0..5_000_000u32).map(|i| (i % 251) as u8).collect();
            a.create_new(&format!("{dir}/big.bin"), &big).await.unwrap();
            assert_eq!(b.read(&format!("{dir}/big.bin"), 10_000_000).await.unwrap(), big);
            assert!(b.read(&format!("{dir}/big.bin"), 10).await.unwrap_err().starts_with("too_large:"));
            assert!(b.read(&format!("{dir}/none"), 10).await.unwrap_err().starts_with("not_found:"));
            let name = format!("{dir}/000001.json");
            let (x, y) = tokio::join!(a.create_new(&name, b"from a"), b.create_new(&name, b"from b"));
            assert!(x.is_ok() != y.is_ok(), "{x:?} {y:?}");
            assert!(x.err().or(y.err()).unwrap().starts_with("exists:"));
            let names: Vec<String> = a.list(&dir).await.unwrap().into_iter().map(|e| e.name).collect();
            assert_eq!(names.len(), 2);
        });
    }

    #[test]
    #[ignore]
    fn smb_replaces_and_deletes() {
        run(async {
            let a = Share::new(anna("secret"), "atelier");
            let b = Share::new(anna("secret"), "atelier");
            let dir = format!("locks {}", crate::folders::new_id());
            a.create_dir(&dir).await.unwrap();
            let name = format!("{dir}/project.json");
            a.replace(&name, b"one").await.unwrap();
            let before = b.list(&dir).await.unwrap()[0].modified;
            tokio::time::sleep(Duration::from_millis(1100)).await;
            let (x, y) = tokio::join!(a.replace(&name, b"from a"), b.replace(&name, b"from b"));
            x.unwrap();
            y.unwrap();
            assert!(a.read(&name, 10).await.unwrap().starts_with(b"from "));
            let list = b.list(&dir).await.unwrap();
            assert_eq!(list.len(), 1);
            assert!(list[0].modified > before, "the server's clock says when it was renewed");
            a.delete(&name).await.unwrap();
            b.delete(&name).await.unwrap();
            assert!(a.list(&dir).await.unwrap().is_empty());
        });
    }

    #[test]
    #[ignore]
    fn smb_folders_are_made_once_renamed_and_removed_when_empty() {
        run(async {
            let a = Share::new(anna("secret"), "atelier");
            let dir = format!("projects {}", crate::folders::new_id());
            a.make_dir(&dir).await.unwrap();
            assert!(a.make_dir(&dir).await.unwrap_err().starts_with("exists:"));
            let at = |n: &str| format!("{dir}/{n}");
            a.make_dir(&at("Kitchen")).await.unwrap();
            a.make_dir(&at("Bath")).await.unwrap();
            a.create_new(&at("Kitchen/k.timbr"), b"x").await.unwrap();
            assert!(a.rename(&at("Kitchen"), &at("Bath")).await.unwrap_err().starts_with("exists:"));
            a.rename(&at("Kitchen"), &at("Cuisine été")).await.unwrap();
            assert_eq!(a.read(&at("Cuisine été/k.timbr"), 10).await.unwrap(), b"x");
            assert!(a.remove_dir(&at("Cuisine été")).await.unwrap_err().starts_with("exists:"));
            a.delete(&at("Cuisine été/k.timbr")).await.unwrap();
            a.remove_dir(&at("Cuisine été")).await.unwrap();
            a.remove_dir(&at("Cuisine été")).await.unwrap();
            assert_eq!(a.list(&dir).await.unwrap().len(), 1);
        });
    }

    /// The script restarts the server while this runs.
    #[test]
    #[ignore]
    fn smb_survives_a_restart() {
        run(async {
            let s = Share::new(anna("secret"), "atelier");
            s.list("").await.unwrap();
            let status = std::process::Command::new("docker").args(["restart", "-t", "1", &std::env::var("TIMBR_SMB_CONTAINER").unwrap()]).status().unwrap();
            assert!(status.success());
            let mut last = String::new();
            for _ in 0..20 {
                match s.list("").await {
                    Ok(_) => return,
                    Err(e) => last = e,
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
            panic!("{last}");
        });
    }
}
