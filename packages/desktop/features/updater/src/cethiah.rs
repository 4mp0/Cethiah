//! Managed Linux installs use Cethiah's release archives, never the upstream AppImage feed.
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};

use rune_update::machine::Target;
use rune_update::platform::{LastApplyFailure, Platform, Report, StageStep};
use rune_update::store::ApplyFailureKind;

pub(crate) fn managed() -> bool {
    crate::config::env("CETHIAH_DESKTOP_UPDATES").as_deref() == Some("1")
}

pub(crate) fn platform() -> Option<Arc<dyn Platform>> {
    let dir = std::env::current_exe().ok()?.parent()?.to_owned();
    let root = dir.parent()?.parent()?;
    if root.join("desktop").canonicalize().ok()? != dir || !dir.join("update.py").is_file() {
        return None;
    }
    let version = std::fs::read_to_string(dir.join("release-version")).ok()?;
    // The worker starts after the first frame and acquisition of the profile lease.
    if crate::config::env("CETHIAH_UPDATE_PROBE").is_some() {
        std::fs::write(dir.join("started"), std::process::id().to_string()).ok()?;
    }
    Some(Arc::new(Linux {
        dir,
        version: version.trim().to_owned(),
        plan: Mutex::new(Plan::Idle),
    }))
}

#[derive(Clone)]
struct Release {
    version: String,
    digest: String,
    archive: String,
}

// A refresh may discover a newer candidate while an earlier download is still installable.
enum Plan {
    Idle,
    Checking(Release, Option<Release>),
    Ready(Release),
}

impl Plan {
    fn ready(&self) -> Option<&Release> {
        match self {
            Self::Idle => None,
            Self::Checking(_, previous) => previous.as_ref(),
            Self::Ready(release) => Some(release),
        }
    }
}

struct Linux {
    dir: PathBuf,
    version: String,
    plan: Mutex<Plan>,
}

impl Linux {
    fn helper(&self, action: &str) -> Command {
        let mut cmd = Command::new("python3");
        cmd.arg("-I").arg(self.dir.join("update.py")).arg(action);
        cmd
    }

    fn run(&self, action: &str, release: &Release, report: Report<'_>) -> Result<(), String> {
        let mut child = self
            .helper(action)
            .args([&release.version, &release.digest, &release.archive])
            .stdout(Stdio::piped())
            .spawn()
            .map_err(|e| e.to_string())?;
        let mut message = String::new();
        for line in BufReader::new(child.stdout.take().unwrap())
            .lines()
            .map_while(Result::ok)
        {
            match line.as_str() {
                "verify" => report(StageStep::Verifying, 0, 0),
                "unpack" => report(StageStep::Unpacking, 0, 0),
                _ => {
                    if let Some((done, total)) = line.split_once(' ')
                        && let (Ok(done), Ok(total)) = (done.parse(), total.parse())
                    {
                        report(StageStep::Downloading { delta: false }, done, total);
                    } else {
                        message = line;
                    }
                }
            }
        }
        if child.wait().map_err(|e| e.to_string())?.success() {
            return Ok(());
        }
        Err(if message.is_empty() {
            format!("Cethiah update {action} failed")
        } else {
            message
        })
    }
}

impl Platform for Linux {
    fn version(&self) -> &str {
        &self.version
    }

    fn check(&self) -> Result<Option<Target>, String> {
        let output = self.helper("check").output().map_err(|e| e.to_string())?;
        let text = String::from_utf8_lossy(&output.stdout);
        if !output.status.success() {
            return Err(if text.trim().is_empty() {
                "Could not check GitHub releases".into()
            } else {
                text.trim().into()
            });
        }
        if text.trim().is_empty() {
            return Ok(None);
        }
        let fields = text.split_whitespace().collect::<Vec<_>>();
        let [version, digest, archive] = fields.as_slice() else {
            return Err("Invalid Cethiah release metadata".into());
        };
        let release = Release {
            version: version.to_string(),
            digest: digest.to_string(),
            archive: archive.to_string(),
        };
        let mut plan = self.plan.lock().unwrap();
        *plan = Plan::Checking(release, plan.ready().cloned());
        Ok(Some(Target::Restart(version.to_string())))
    }

    fn stage(&self, report: Report<'_>) -> Result<(), String> {
        let release = match &*self.plan.lock().unwrap() {
            Plan::Checking(next, _) => next.clone(),
            _ => return Err("Check for a release first".into()),
        };
        self.run("stage", &release, report)?;
        *self.plan.lock().unwrap() = Plan::Ready(release);
        Ok(())
    }

    fn install(&self) -> Result<(), String> {
        let release = self
            .plan
            .lock()
            .unwrap()
            .ready()
            .cloned()
            .ok_or("No verified release")?;
        self.run("install", &release, &|_, _, _| {})
    }

    fn pending_version_digest(&self) -> Option<(String, Option<String>)> {
        let plan = self.plan.lock().unwrap();
        let release = match &*plan {
            Plan::Checking(next, _) | Plan::Ready(next) => next,
            Plan::Idle => return None,
        };
        Some((release.version.clone(), Some(release.digest.clone())))
    }

    fn staged_digest(&self) -> Option<String> {
        self.plan.lock().unwrap().ready().map(|r| r.digest.clone())
    }

    fn peek_last_apply_failure(&self) -> Option<LastApplyFailure> {
        let text = std::fs::read_to_string(self.dir.join("rollback")).ok()?;
        let (version, digest) = text.trim().split_once(' ')?;
        Some(LastApplyFailure {
            version: version.to_owned(),
            digest: Some(digest.to_owned()),
            kind: ApplyFailureKind::ReplacementCrashed,
            message: format!(
                "Cethiah {version} failed to start. Restored {}.",
                self.version
            ),
        })
    }

    fn clear_last_apply_failure(&self) {
        let _ = std::fs::remove_file(self.dir.join("rollback"));
    }
}
