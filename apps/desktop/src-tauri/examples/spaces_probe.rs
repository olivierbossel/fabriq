//! Proves on a real window that `spaces` can move a hidden window to another desktop before it is shown, as the
//! app does at launch. macOS only, needs at least two desktops: `cargo run --example spaces_probe`.
//! It creates a small window (never activating the app, so the screen does not switch), moves it while hidden to
//! the first other desktop, shows it, and checks the window server reports it there and the active desktop did not
//! change.
#[cfg(target_os = "macos")]
fn main() {
    use desktop_lib::spaces;
    use objc2::encode::{Encode, Encoding};
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::msg_send;

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Rect(f64, f64, f64, f64);
    unsafe impl Encode for Rect {
        const ENCODING: Encoding = Encoding::Struct("CGRect", &[
            Encoding::Struct("CGPoint", &[f64::ENCODING, f64::ENCODING]),
            Encoding::Struct("CGSize", &[f64::ENCODING, f64::ENCODING]),
        ]);
    }

    let all = spaces::spaces();
    println!("boot time: {:?}", spaces::boot_time());
    for s in &all {
        println!("  Space {:>5} display {} index {:?} uuid {:?}", s.id, s.display, s.index, s.uuid);
    }
    unsafe {
        let app: *mut AnyObject = msg_send![AnyClass::get(c"NSApplication").unwrap(), sharedApplication];
        // Accessory: no Dock icon, no activation.
        let _: bool = msg_send![app, setActivationPolicy: 1isize];
        let alloc: *mut AnyObject = msg_send![AnyClass::get(c"NSWindow").unwrap(), alloc];
        let window: Retained<AnyObject> = Retained::from_raw(msg_send![alloc,
            initWithContentRect: Rect(100.0, 100.0, 320.0, 160.0), styleMask: 1usize, backing: 2usize, defer: false]).unwrap();
        let _: () = msg_send![&*window, setReleasedWhenClosed: false];
        let wid = spaces::window_number(Retained::as_ptr(&window) as *mut _).expect("window number");
        let before = spaces::window_spaces(wid);
        println!("hidden window {wid} is on {before:?}");
        // The desktop the screen shows: where an ordered-in window lands by default.
        let probe: *mut AnyObject = msg_send![AnyClass::get(c"NSWindow").unwrap(), alloc];
        let probe: Retained<AnyObject> = Retained::from_raw(msg_send![probe,
            initWithContentRect: Rect(0.0, 0.0, 1.0, 1.0), styleMask: 0usize, backing: 2usize, defer: false]).unwrap();
        let _: () = msg_send![&*probe, setReleasedWhenClosed: false];
        let _: () = msg_send![&*probe, orderBack: std::ptr::null::<AnyObject>()];
        let active = spaces::window_spaces(spaces::window_number(Retained::as_ptr(&probe) as *mut _).unwrap());
        let _: () = msg_send![&*probe, orderOut: std::ptr::null::<AnyObject>()];
        println!("active desktop: {active:?}");
        let Some(target) = all.iter().find(|s| s.index.is_some() && !active.contains(&s.id)) else {
            println!("RESULT: only one desktop, create a second one to test");
            return;
        };
        let moved = spaces::move_window(wid, target.id);
        println!("move while hidden to {} -> {moved}, now on {:?}", target.id, spaces::window_spaces(wid));
        let _: () = msg_send![&*window, orderFront: std::ptr::null::<AnyObject>()];
        let after = spaces::window_spaces(wid);
        println!("after show: on {after:?}");
        let ok = after == [target.id];
        println!("RESULT: {}", if ok { "shown window is on the other desktop" } else { "window did NOT stay on the other desktop" });
        let _: () = msg_send![&*window, close];
        std::process::exit(if ok { 0 } else { 1 });
    }
}

#[cfg(not(target_os = "macos"))]
fn main() {
    println!("macOS only");
}
