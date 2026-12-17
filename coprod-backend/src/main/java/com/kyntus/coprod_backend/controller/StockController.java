package com.kyntus.coprod_backend.controller;

import com.kyntus.coprod_backend.dto.StockAnalysisDto;
import com.kyntus.coprod_backend.dto.StockSituationDto;
import com.kyntus.coprod_backend.service.StockService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/stock")
@RequiredArgsConstructor
public class StockController {

    private final StockService stockService;

    /**
     * Suivi hebdomadaire des non clos.
     * Ex : /api/stock?region=REUNION&type=RACC&societe=ATS&dateRef=2026-12-02
     * (dateRef absente = la veille de l'export)
     */
    @GetMapping
    public ResponseEntity<StockAnalysisDto> getStock(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String societe,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateRef
    ) {
        return ResponseEntity.ok(stockService.analyse(batchId, region, type, societe, dateRef));
    }

    /** Enregistre (ou efface si vide) la situation d'un dossier. */
    @PutMapping("/situations/{numInter}")
    public ResponseEntity<StockSituationDto> saveSituation(
            @PathVariable String numInter,
            @RequestBody StockSituationDto body
    ) {
        return ResponseEntity.ok(stockService.saveSituation(numInter, body != null ? body.getSituation() : null));
    }
}
