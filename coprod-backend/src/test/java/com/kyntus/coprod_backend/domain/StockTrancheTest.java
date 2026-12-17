package com.kyntus.coprod_backend.domain;

import com.kyntus.coprod_backend.service.ExcelParserServiceAccess;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class StockTrancheTest {

    private static final LocalDate REF = LocalDate.of(2026, 12, 2); // veille de l'export du 03/12

    private static StockTranche at(int daysBeforeRef) {
        return StockTranche.of(REF.minusDays(daysBeforeRef), REF);
    }

    @Test
    void bornesDesTranchesDuCahier() {
        assertEquals(StockTranche.LT5, at(0));   // la veille
        assertEquals(StockTranche.LT5, at(5));
        assertEquals(StockTranche.GT5, at(6));
        assertEquals(StockTranche.GT5, at(15));
        assertEquals(StockTranche.GT15, at(16));
        assertEquals(StockTranche.GT15, at(30));
        assertEquals(StockTranche.GT30, at(31));
        assertEquals(StockTranche.GT30, at(60));
        assertEquals(StockTranche.GT60, at(61));
        assertEquals(StockTranche.GT60, at(400));
    }

    @Test
    void rdvApresLaDateRepereRestentDansLaPremiereTranche() {
        assertEquals(StockTranche.LT5, StockTranche.of(REF.plusDays(1), REF));
        assertEquals(0, StockTranche.ageInDays(REF.plusDays(3), REF));
    }

    @Test
    void sansDate() {
        assertEquals(StockTranche.SANS_DATE, StockTranche.of(null, REF));
        assertNull(StockTranche.ageInDays(null, REF));
    }

    @Test
    void kpiSup15EtSup30() {
        assertFalse(at(15).isOver15());
        assertTrue(at(16).isOver15());
        assertTrue(at(61).isOver15());
        assertFalse(at(30).isOver30());
        assertTrue(at(31).isOver30());
        assertTrue(at(61).isOver30());
    }

    @Test
    void dateRepereParDefautEstLaVeilleDeLExport() {
        assertEquals(REF, StockTranche.defaultReference(LocalDate.of(2026, 12, 3), LocalDate.of(2026, 12, 10)));
        assertEquals(LocalDate.of(2026, 12, 9), StockTranche.defaultReference(null, LocalDate.of(2026, 12, 10)));
    }

    @Test
    void dateExportLueDansLeNomDeFeuille() {
        assertEquals(LocalDate.of(2026, 12, 3), ExcelParserServiceAccess.parseExportDate("EXPORT_INTER_(03-12-2026_06h19)"));
        assertEquals(LocalDate.of(2026, 12, 3), ExcelParserServiceAccess.parseExportDate("export 2026-12-03"));
        assertNull(ExcelParserServiceAccess.parseExportDate("Feuil1"));
        assertNull(ExcelParserServiceAccess.parseExportDate("EXPORT_(31-02-2026)"));
    }

    @Test
    void kindParDefautActivite() {
        assertEquals(ImportKind.ACTIVITE, ImportKind.from(null));
        assertEquals(ImportKind.STOCK_NON_CLOS, ImportKind.from("stock_non_clos"));
        assertEquals(ImportKind.STOCK_NON_CLOS, ImportKind.from("STOCK"));
        assertThrows(IllegalArgumentException.class, () -> ImportKind.from("autre"));
    }
}
