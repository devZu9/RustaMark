use serde::Serialize;

#[derive(Serialize)]
pub struct Stats {
    pub words: usize,
    pub chars: usize,
    pub lines: usize,
}

#[tauri::command]
fn calculate_stats(text: String) -> Stats {
    Stats {
        words: text.split_whitespace().filter(|w| !w.is_empty()).count(),
        chars: text.chars().count(),
        lines: text.lines().count().max(1),
    }
}

#[tauri::command]
fn load_settings() -> String {
    let path = get_settings_path();
    std::fs::read_to_string(path).unwrap_or_else(|_| "{}".into())
}

#[tauri::command]
fn save_settings(content: String) -> Result<(), String> {
    let path = get_settings_path();
    std::fs::write(path, &content).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_locale_file(code: String) -> String {
    let locales = vec![
        ("ru", include_str!("lang/ru.json")),
        ("en", include_str!("lang/en.json")),
    ];
    for &(c, data) in &locales {
        if c == code { return data.to_string(); }
    }
    locales[0].1.to_string()
}

fn get_settings_path() -> std::path::PathBuf {
    let base = std::env::var("APPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    let dir = base.join("RustaMark");
    let _ = std::fs::create_dir_all(&dir);
    dir.join("settings.json")
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            calculate_stats,
            load_settings,
            save_settings,
            load_locale_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
