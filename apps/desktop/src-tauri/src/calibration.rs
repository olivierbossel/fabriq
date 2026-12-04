//! Calibration runs: the library's past jobs re-priced under one profile, kept so runs can be compared over time.
//!
//! A run's JSON (profile snapshot, jobs as priced, results) is stored as received and never changed: a trigger
//! refuses every update. The user may delete a run.
use crate::storage::{check_json, err, with, Storage, Store, NEW_ID, NOW};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CalibrationRun {
    pub id: String,
    pub created_at: String,
    pub profile_source: String,
    pub profile_version: i64,
    pub engine_version: String,
    pub job_count: i64,
    /// Profile snapshot, jobs and results, exactly as stored.
    pub run_json: String,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CalibrationRunInput {
    pub profile_source: String,
    pub profile_version: i64,
    pub engine_version: String,
    pub run_json: String,
}

const COLS: &str = "id, created_at, profile_source, profile_version, engine_version, job_count, run";

fn row(r: &rusqlite::Row) -> rusqlite::Result<CalibrationRun> {
    Ok(CalibrationRun {
        id: r.get(0)?,
        created_at: r.get(1)?,
        profile_source: r.get(2)?,
        profile_version: r.get(3)?,
        engine_version: r.get(4)?,
        job_count: r.get(5)?,
        run_json: r.get(6)?,
    })
}

impl Store {
    /// Every run, newest first.
    pub fn list_calibration_runs(&self) -> Result<Vec<CalibrationRun>, String> {
        let mut st = self
            .conn
            .prepare(&format!("SELECT {COLS} FROM calibration_runs ORDER BY created_at DESC, rowid DESC"))
            .map_err(err)?;
        let rows = st.query_map([], row).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }

    pub fn create_calibration_run(&mut self, i: &CalibrationRunInput) -> Result<CalibrationRun, String> {
        if i.profile_source != "published" && i.profile_source != "draft" {
            return Err(format!("unknown profile source {}", i.profile_source));
        }
        if i.engine_version.trim().is_empty() {
            return Err("a calibration run needs the engine version".into());
        }
        let run = check_json(&i.run_json, "the calibration run")?;
        let results = run
            .get("results")
            .and_then(|r| r.as_array())
            .ok_or("a calibration run needs its results")?;
        if run.get("profile").map(|p| !p.is_object()).unwrap_or(true) {
            return Err("a calibration run needs the profile it used".into());
        }
        let id: String = self
            .conn
            .query_row(
                &format!(
                    "INSERT INTO calibration_runs ({COLS}) VALUES ({NEW_ID}, {NOW}, ?1, ?2, ?3, ?4, ?5) RETURNING id"
                ),
                params![i.profile_source, i.profile_version, i.engine_version.trim(), results.len() as i64, i.run_json],
                |r| r.get(0),
            )
            .map_err(err)?;
        self.conn
            .query_row(&format!("SELECT {COLS} FROM calibration_runs WHERE id = ?1"), [&id], row)
            .optional()
            .map_err(err)?
            .ok_or_else(|| "the run was not stored".to_string())
    }

    pub fn delete_calibration_run(&mut self, id: &str) -> Result<bool, String> {
        let n = self.conn.execute("DELETE FROM calibration_runs WHERE id = ?1", [id]).map_err(err)?;
        Ok(n > 0)
    }
}

/* Commands ---------------------------------------------------------------------------------------- */

#[tauri::command(async)]
pub fn calibration_run_list(app: AppHandle, state: State<'_, Storage>) -> Result<Vec<CalibrationRun>, String> {
    with(&app, &state, |s| s.list_calibration_runs())
}

#[tauri::command(async)]
pub fn calibration_run_create(app: AppHandle, state: State<'_, Storage>, input: CalibrationRunInput) -> Result<CalibrationRun, String> {
    with(&app, &state, |s| s.create_calibration_run(&input))
}

#[tauri::command(async)]
pub fn calibration_run_delete(app: AppHandle, state: State<'_, Storage>, id: String) -> Result<bool, String> {
    with(&app, &state, |s| s.delete_calibration_run(&id))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(version: i64) -> CalibrationRunInput {
        CalibrationRunInput {
            profile_source: "published".into(),
            profile_version: version,
            engine_version: crate::storage::FIXTURE_ENGINE_VERSION.into(),
            run_json: r#"{"profile":{"id":"p"},"jobs":[],"results":[{"jobId":"a"},{"jobId":"b"}]}"#.into(),
        }
    }

    #[test]
    fn migration_4_adds_calibration_runs() {
        let s = Store::open_in_memory().unwrap();
        assert_eq!(s.schema_version().unwrap(), 4);
        assert!(s.list_calibration_runs().unwrap().is_empty());
    }

    #[test]
    fn runs_are_stored_unchanged_and_listed_newest_first() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_calibration_run(&input(1)).unwrap();
        let b = s.create_calibration_run(&input(2)).unwrap();
        assert_eq!(a.job_count, 2);
        assert_eq!(a.run_json, input(1).run_json);
        let list = s.list_calibration_runs().unwrap();
        assert_eq!(list.iter().map(|r| r.profile_version).collect::<Vec<_>>(), vec![2, 1]);
        assert_eq!(list[0], b);
    }

    #[test]
    fn runs_cannot_be_changed_but_can_be_deleted() {
        let mut s = Store::open_in_memory().unwrap();
        let a = s.create_calibration_run(&input(1)).unwrap();
        let e = s.conn.execute("UPDATE calibration_runs SET job_count = 9 WHERE id = ?1", [&a.id]).unwrap_err();
        assert!(e.to_string().contains("cannot be changed"));
        assert!(s.delete_calibration_run(&a.id).unwrap());
        assert!(!s.delete_calibration_run(&a.id).unwrap());
        assert!(s.list_calibration_runs().unwrap().is_empty());
    }

    #[test]
    fn runs_are_checked() {
        let mut s = Store::open_in_memory().unwrap();
        let mut bad = input(1);
        bad.profile_source = "other".into();
        assert!(s.create_calibration_run(&bad).is_err());
        let mut bad = input(1);
        bad.run_json = "not json".into();
        assert!(s.create_calibration_run(&bad).is_err());
        let mut bad = input(1);
        bad.run_json = r#"{"profile":{}}"#.into();
        assert!(s.create_calibration_run(&bad).is_err());
        let mut bad = input(1);
        bad.run_json = r#"{"results":[]}"#.into();
        assert!(s.create_calibration_run(&bad).is_err());
        let mut bad = input(1);
        bad.engine_version = " ".into();
        assert!(s.create_calibration_run(&bad).is_err());
    }
}
