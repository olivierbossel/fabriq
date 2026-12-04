//! Which macOS desktop (Space) a window is on, and moving it to another one.
//!
//! macOS has no public API for Spaces. This uses private window-server functions (SkyLight, re-exported by
//! CoreGraphics) that window managers such as yabai and Amethyst rely on:
//! `_CGSDefaultConnection`, `CGSCopyManagedDisplaySpaces`, `CGSCopySpacesForWindows` and
//! `CGSMoveWindowsToManagedSpace`. They are looked up with `dlsym` at run time rather than linked, so a macOS
//! release that removes one cannot stop the app from starting: every function here then returns nothing and the
//! caller does nothing. Private API use also rules out the Mac App Store.
//!
//! The pure part (what to record, which Space to go back to) is platform-independent and tested everywhere.
use serde::{Deserialize, Serialize};

/// One Space as the window server lists it.
#[derive(Clone, Debug, PartialEq)]
pub struct Space {
    /// `ManagedSpaceID`: stable while the system runs, renumbered after a restart.
    pub id: u64,
    /// The Space's uuid: kept across restarts (empty for some main desktops).
    pub uuid: String,
    /// `Display Identifier` of the display it belongs to (a display uuid, or "Main" when displays share Spaces).
    pub display: String,
    /// Position among the user desktops of its display; `None` for fullscreen and other system Spaces.
    pub index: Option<usize>,
}

/// Where the main window was, as saved in `window-space.json`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Recorded {
    pub version: u32,
    pub space_id: u64,
    pub space_uuid: String,
    pub display: String,
    pub index: usize,
    /// The window was fullscreen (in a Space of its own): it is restored as fullscreen, not moved.
    pub fullscreen: bool,
    /// System boot time (seconds since 1970) when recorded: Space ids only mean something within one boot.
    pub boot_time: Option<i64>,
}

pub const RECORD_VERSION: u32 = 1;

/// What to record for a window on `window_spaces` (normally exactly one). `None` when it is on no Space (hidden),
/// on several (assigned to all desktops) or on one the list does not know. A fullscreen window keeps the previous
/// desktop and is marked fullscreen.
pub fn record_for(window_spaces: &[u64], spaces: &[Space], previous: Option<&Recorded>, boot_time: Option<i64>) -> Option<Recorded> {
    let [id] = window_spaces else { return None };
    let space = spaces.iter().find(|s| s.id == *id)?;
    Some(match space.index {
        Some(index) => Recorded {
            version: RECORD_VERSION,
            space_id: space.id,
            space_uuid: space.uuid.clone(),
            display: space.display.clone(),
            index,
            fullscreen: false,
            boot_time,
        },
        None => match previous {
            Some(p) => Recorded { fullscreen: true, ..p.clone() },
            None => Recorded {
                version: RECORD_VERSION,
                space_id: 0,
                space_uuid: String::new(),
                display: space.display.clone(),
                index: 0,
                fullscreen: true,
                boot_time,
            },
        },
    })
}

/// The user desktop to move the window to at launch, or `None` to stay where it opens.
/// By uuid first (survives restarts), then by id while the system has not restarted (ids are renumbered at boot),
/// then by display and position among that display's desktops.
pub fn choose(recorded: &Recorded, spaces: &[Space], boot_time: Option<i64>) -> Option<u64> {
    if recorded.version != RECORD_VERSION || recorded.fullscreen {
        return None;
    }
    let user = || spaces.iter().filter(|s| s.index.is_some());
    if !recorded.space_uuid.is_empty() {
        if let Some(s) = user().find(|s| s.uuid == recorded.space_uuid) {
            return Some(s.id);
        }
    }
    let same_boot = matches!((recorded.boot_time, boot_time), (Some(a), Some(b)) if a == b);
    if same_boot {
        if let Some(s) = user().find(|s| s.id == recorded.space_id && s.display == recorded.display) {
            return Some(s.id);
        }
    }
    user().find(|s| s.display == recorded.display && s.index == Some(recorded.index)).map(|s| s.id)
}

#[cfg(target_os = "macos")]
pub use mac::{boot_time, move_window, spaces, window_number, window_spaces};

#[cfg(target_os = "macos")]
mod mac {
    use super::Space;
    use core_foundation::array::{CFArray, CFArrayRef};
    use core_foundation::base::{CFType, CFTypeRef, TCFType};
    use core_foundation::dictionary::CFDictionary;
    use core_foundation::number::CFNumber;
    use core_foundation::string::CFString;
    use std::ffi::{c_void, CStr};
    use std::sync::OnceLock;

    type Cid = u32;

    /// The private functions, when this macOS still has all of them.
    struct Api {
        connection: unsafe extern "C" fn() -> Cid,
        display_spaces: unsafe extern "C" fn(Cid) -> CFArrayRef,
        spaces_for_windows: unsafe extern "C" fn(Cid, i32, CFArrayRef) -> CFArrayRef,
        move_windows: unsafe extern "C" fn(Cid, CFArrayRef, u64),
    }

    fn lookup(name: &CStr) -> Option<*mut c_void> {
        // SAFETY: dlsym with RTLD_DEFAULT only reads the loaded images' symbol tables.
        let p = unsafe { libc::dlsym(libc::RTLD_DEFAULT, name.as_ptr()) };
        (!p.is_null()).then_some(p)
    }

    fn api() -> Option<&'static Api> {
        static API: OnceLock<Option<Api>> = OnceLock::new();
        API.get_or_init(|| {
            // SAFETY: the signatures are those used by the window managers that rely on these functions (and by
            // the probe this was checked with on macOS 26); a missing symbol gives None.
            unsafe {
                Some(Api {
                    connection: std::mem::transmute::<*mut c_void, unsafe extern "C" fn() -> Cid>(lookup(c"_CGSDefaultConnection")?),
                    display_spaces: std::mem::transmute::<*mut c_void, unsafe extern "C" fn(Cid) -> CFArrayRef>(
                        lookup(c"CGSCopyManagedDisplaySpaces")?,
                    ),
                    spaces_for_windows: std::mem::transmute::<*mut c_void, unsafe extern "C" fn(Cid, i32, CFArrayRef) -> CFArrayRef>(
                        lookup(c"CGSCopySpacesForWindows")?,
                    ),
                    move_windows: std::mem::transmute::<*mut c_void, unsafe extern "C" fn(Cid, CFArrayRef, u64)>(
                        lookup(c"CGSMoveWindowsToManagedSpace")?,
                    ),
                })
            }
        })
        .as_ref()
    }

    /// The elements of a CF array we own (a "Copy" result); empty for null.
    fn owned_array(array: CFArrayRef) -> Vec<CFType> {
        if array.is_null() {
            return Vec::new();
        }
        // SAFETY: non-null result of a Copy function: we own one reference, released when `a` drops.
        let a: CFArray<*const c_void> = unsafe { CFArray::wrap_under_create_rule(array) };
        a.get_all_values()
            .into_iter()
            .filter(|v| !v.is_null())
            // SAFETY: elements are CF objects kept alive by the array; get rule retains them.
            .map(|v| unsafe { CFType::wrap_under_get_rule(v as CFTypeRef) })
            .collect()
    }

    fn field(dict: &CFDictionary, key: &'static str) -> Option<CFType> {
        let k = CFString::from_static_string(key);
        let v = dict.find(k.as_CFTypeRef() as *const c_void)?;
        // SAFETY: dictionary values are CF objects; get rule retains.
        (!v.is_null()).then(|| unsafe { CFType::wrap_under_get_rule(*v as CFTypeRef) })
    }

    fn number(v: Option<CFType>) -> Option<i64> {
        v?.downcast::<CFNumber>()?.to_i64()
    }

    fn string(v: Option<CFType>) -> Option<String> {
        Some(v?.downcast::<CFString>()?.to_string())
    }

    /// Every Space of every display, user desktops numbered per display. Empty when unavailable.
    pub fn spaces() -> Vec<Space> {
        let Some(api) = api() else { return Vec::new() };
        // SAFETY: plain calls into the window server with our own connection.
        let displays = owned_array(unsafe { (api.display_spaces)((api.connection)()) });
        let mut out = Vec::new();
        for d in displays {
            let Some(d) = d.downcast::<CFDictionary>() else { continue };
            let Some(display) = string(field(&d, "Display Identifier")) else { continue };
            let Some(list) = field(&d, "Spaces").and_then(|v| v.downcast::<CFArray>()) else { continue };
            let mut index = 0;
            for s in list.get_all_values() {
                if s.is_null() {
                    continue;
                }
                // SAFETY: elements of the Spaces array are CF objects.
                let Some(s) = unsafe { CFType::wrap_under_get_rule(s as CFTypeRef) }.downcast::<CFDictionary>() else { continue };
                let Some(id) = number(field(&s, "ManagedSpaceID")).or_else(|| number(field(&s, "id64"))) else { continue };
                // type 0 is a user desktop; 4 a fullscreen app; others are system Spaces.
                let user = number(field(&s, "type")) == Some(0);
                out.push(Space {
                    id: id as u64,
                    uuid: string(field(&s, "uuid")).unwrap_or_default(),
                    display: display.clone(),
                    index: user.then(|| {
                        index += 1;
                        index - 1
                    }),
                });
            }
        }
        out
    }

    /// The Spaces a window (by window-server number) is on; empty when unavailable or hidden.
    pub fn window_spaces(window: i64) -> Vec<u64> {
        let Some(api) = api() else { return Vec::new() };
        let ids = CFArray::from_CFTypes(&[CFNumber::from(window)]);
        // SAFETY: mask 0x7 asks for current, other and fullscreen Spaces.
        let result = owned_array(unsafe { (api.spaces_for_windows)((api.connection)(), 0x7, ids.as_concrete_TypeRef()) });
        result.into_iter().filter_map(|v| v.downcast::<CFNumber>()?.to_i64()).map(|n| n as u64).collect()
    }

    /// Moves a window to a Space; returns whether the window server then reports it there.
    pub fn move_window(window: i64, space: u64) -> bool {
        let Some(api) = api() else { return false };
        let ids = CFArray::from_CFTypes(&[CFNumber::from(window)]);
        // SAFETY: the window belongs to this process and the Space id comes from the window server's own list.
        unsafe { (api.move_windows)((api.connection)(), ids.as_concrete_TypeRef(), space) };
        window_spaces(window) == [space]
    }

    /// The window-server number of an NSWindow (`-[NSWindow windowNumber]`), when it has one. Main thread only.
    pub fn window_number(ns_window: *mut c_void) -> Option<i64> {
        if ns_window.is_null() {
            return None;
        }
        // SAFETY: Tauri hands out a live NSWindow pointer; windowNumber takes no argument and returns NSInteger.
        let n: isize = unsafe {
            let w = &*(ns_window as *const objc2::runtime::AnyObject);
            objc2::msg_send![w, windowNumber]
        };
        (n > 0).then_some(n as i64)
    }

    /// When the system started (seconds since 1970), from `kern.boottime`.
    pub fn boot_time() -> Option<i64> {
        let mut tv = libc::timeval { tv_sec: 0, tv_usec: 0 };
        let mut size = std::mem::size_of::<libc::timeval>();
        // SAFETY: kern.boottime is a struct timeval; the size is checked by the kernel.
        let r = unsafe { libc::sysctlbyname(c"kern.boottime".as_ptr(), &mut tv as *mut _ as *mut c_void, &mut size, std::ptr::null_mut(), 0) };
        (r == 0 && tv.tv_sec > 0).then_some(tv.tv_sec as i64)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn desk(id: u64, uuid: &str, display: &str, index: usize) -> Space {
        Space { id, uuid: uuid.into(), display: display.into(), index: Some(index) }
    }
    fn full(id: u64, display: &str) -> Space {
        Space { id, uuid: format!("fs-{id}"), display: display.into(), index: None }
    }
    fn rec(id: u64, uuid: &str, display: &str, index: usize, boot: i64) -> Recorded {
        Recorded { version: 1, space_id: id, space_uuid: uuid.into(), display: display.into(), index, fullscreen: false, boot_time: Some(boot) }
    }
    fn layout() -> Vec<Space> {
        vec![desk(3, "", "A", 0), desk(4, "u4", "A", 1), full(9, "A"), desk(5, "u5", "A", 2), desk(7, "u7", "B", 0), desk(8, "u8", "B", 1)]
    }

    #[test]
    fn records_a_desktop_with_its_display_and_position() {
        let r = record_for(&[5], &layout(), None, Some(100)).unwrap();
        assert_eq!(r, rec(5, "u5", "A", 2, 100));
    }

    #[test]
    fn records_nothing_when_hidden_on_all_desktops_or_unknown() {
        assert_eq!(record_for(&[], &layout(), None, Some(1)), None);
        assert_eq!(record_for(&[3, 4], &layout(), None, Some(1)), None);
        assert_eq!(record_for(&[42], &layout(), None, Some(1)), None);
    }

    #[test]
    fn fullscreen_keeps_the_previous_desktop() {
        let prev = rec(4, "u4", "A", 1, 100);
        let r = record_for(&[9], &layout(), Some(&prev), Some(100)).unwrap();
        assert!(r.fullscreen);
        assert_eq!((r.space_id, r.index), (4, 1));
        assert!(record_for(&[9], &layout(), None, Some(100)).unwrap().fullscreen);
    }

    #[test]
    fn chooses_by_uuid_first() {
        // After a restart the ids changed but the uuid is still there, at another position.
        let now = vec![desk(1, "", "A", 0), desk(2, "u5", "A", 1), desk(6, "u4", "A", 2)];
        assert_eq!(choose(&rec(5, "u5", "A", 2, 100), &now, Some(200)), Some(2));
    }

    #[test]
    fn chooses_by_id_within_the_same_boot() {
        // The main desktop has no uuid.
        assert_eq!(choose(&rec(3, "", "A", 5, 100), &layout(), Some(100)), Some(3));
    }

    #[test]
    fn ignores_ids_from_another_boot() {
        // Id 4 exists again after a restart, but it is now some other desktop: use display + position instead.
        let r = rec(4, "", "A", 2, 100);
        assert_eq!(choose(&r, &layout(), Some(200)), Some(5));
        assert_eq!(choose(&r, &layout(), None), Some(5));
    }

    #[test]
    fn falls_back_to_display_and_position() {
        assert_eq!(choose(&rec(70, "gone", "B", 1, 100), &layout(), Some(200)), Some(8));
    }

    #[test]
    fn stays_put_when_nothing_matches() {
        assert_eq!(choose(&rec(70, "gone", "B", 5, 100), &layout(), Some(200)), None);
        assert_eq!(choose(&rec(70, "gone", "C", 0, 100), &layout(), Some(200)), None);
        assert_eq!(choose(&rec(5, "u5", "A", 2, 100), &[], Some(100)), None);
    }

    #[test]
    fn never_moves_into_a_fullscreen_space_or_from_a_fullscreen_record() {
        // Position 1 counts user desktops only: the fullscreen Space 9 between them is skipped.
        assert_eq!(choose(&rec(9, "fs-9", "A", 1, 100), &layout(), Some(100)), Some(4));
        let mut r = rec(4, "u4", "A", 1, 100);
        r.fullscreen = true;
        assert_eq!(choose(&r, &layout(), Some(100)), None);
    }

    #[test]
    fn unknown_record_versions_are_ignored() {
        let mut r = rec(4, "u4", "A", 1, 100);
        r.version = 2;
        assert_eq!(choose(&r, &layout(), Some(100)), None);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn reads_this_machines_spaces_without_failing() {
        // Whatever this macOS returns (or nothing at all), the calls must not crash.
        let spaces = spaces();
        assert!(spaces.iter().all(|s| !s.display.is_empty()));
        assert!(window_spaces(0).is_empty() || window_spaces(0).len() <= spaces.len());
        assert!(boot_time().is_some());
    }
}
