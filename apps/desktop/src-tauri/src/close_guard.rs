//! Closing with unsaved changes. The interface says when there is something to save; only then does the shell hold back
//! the window's close and the app menu's Quit, and asks the interface (`close-requested`), which answers with
//! `app_quit` once the user has chosen. A window that does not answer is closed at the next try, so a page that hangs
//! never keeps the app open.
//!
//! Dock › Quit, a shutdown and a forced quit do not pass here: the changes are then recovered at the next launch.
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, Runtime, State};

/// Time the interface has to say that it heard the request.
const HEARD_WITHIN: Duration = Duration::from_secs(3);

#[derive(Default)]
pub struct CloseGuard(Mutex<Guard>);

#[derive(Default, Debug)]
struct Guard {
    unsaved: bool,
    /// Asked and not heard yet, since then.
    asked: Option<Instant>,
}

#[derive(Debug, PartialEq)]
enum Answer {
    Close,
    Ask,
    /// Asked just before: the answer is on its way.
    Wait,
}

impl Guard {
    fn request(&mut self, now: Instant) -> Answer {
        if !self.unsaved {
            return Answer::Close;
        }
        match self.asked {
            Some(at) if now.duration_since(at) > HEARD_WITHIN => Answer::Close,
            Some(_) => Answer::Wait,
            None => {
                self.asked = Some(now);
                Answer::Ask
            }
        }
    }
}

/// Whether the app may close now; asks the interface otherwise.
pub fn may_close<R: Runtime>(app: &AppHandle<R>) -> bool {
    let Some(guard) = app.try_state::<CloseGuard>() else { return true };
    let answer = guard.0.lock().map(|mut g| g.request(Instant::now())).unwrap_or(Answer::Close);
    if answer == Answer::Ask {
        if let Some(w) = app.get_window(crate::window_session::MAIN) {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
        let _ = app.emit_to(crate::window_session::MAIN, "close-requested", ());
    }
    answer == Answer::Close
}

/// Says whether the open project has unsaved changes.
#[tauri::command]
pub fn close_guard_set(guard: State<'_, CloseGuard>, unsaved: bool) {
    if let Ok(mut g) = guard.0.lock() {
        *g = Guard { unsaved, asked: None };
    }
}

/// The interface is asking the user.
#[tauri::command]
pub fn close_guard_heard(guard: State<'_, CloseGuard>) {
    if let Ok(mut g) = guard.0.lock() {
        g.asked = None;
    }
}

/// The user has answered: the app closes.
#[tauri::command]
pub fn app_quit<R: Runtime>(app: AppHandle<R>) {
    app.exit(0);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn asks_only_with_unsaved_changes() {
        let now = Instant::now();
        assert_eq!(Guard::default().request(now), Answer::Close);
        let mut g = Guard { unsaved: true, asked: None };
        assert_eq!(g.request(now), Answer::Ask);
        assert_eq!(g.request(now + Duration::from_secs(1)), Answer::Wait);
        g.asked = None; // heard, then cancelled
        assert_eq!(g.request(now + Duration::from_secs(60)), Answer::Ask);
    }

    #[test]
    fn a_window_that_does_not_answer_can_be_closed() {
        let now = Instant::now();
        let mut g = Guard { unsaved: true, asked: None };
        g.request(now);
        assert_eq!(g.request(now + Duration::from_secs(4)), Answer::Close);
    }
}
