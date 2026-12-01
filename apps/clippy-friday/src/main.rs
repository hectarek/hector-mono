// Release builds on Windows run without a console window; debug builds keep it for logs.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use eframe::egui;

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Friday")
            .with_inner_size([320.0, 200.0]),
        ..Default::default()
    };
    eframe::run_native("Friday", options, Box::new(|_cc| Ok(Box::new(Friday))))
}

struct Friday;

impl eframe::App for Friday {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ui, |ui| {
            ui.heading("Friday");
            ui.label("Phase 1: the scaffold runs.");
        });
    }
}
