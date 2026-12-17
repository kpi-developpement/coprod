package com.kyntus.coprod_backend.service;

import java.time.LocalDate;

/** Accès de test à la méthode package-private de lecture de la date d'export. */
public final class ExcelParserServiceAccess {
    private ExcelParserServiceAccess() {
    }

    public static LocalDate parseExportDate(String sheetName) {
        return ExcelParserService.parseExportDate(sheetName);
    }
}
