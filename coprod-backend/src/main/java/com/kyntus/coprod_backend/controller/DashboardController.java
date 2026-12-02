package com.kyntus.coprod_backend.controller;

import com.kyntus.coprod_backend.dto.DashboardResponseDto;
import com.kyntus.coprod_backend.dto.FailureAnalysisDto;
import com.kyntus.coprod_backend.service.DashboardService;
import com.kyntus.coprod_backend.service.FailureAnalysisService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final FailureAnalysisService failureAnalysisService;

    /**
     * Exemples d'appels :
     * GET /api/dashboard?region=REUNION&type=RACC
     * GET /api/dashboard?region=REUNION&type=SAV
     * GET /api/dashboard?region=MAYOTTE
     * GET /api/dashboard?region=MAYOTTE&type=RACC&batchId=1
     */
    @GetMapping
    public ResponseEntity<DashboardResponseDto> getDashboard(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type
    ) {
        return ResponseEntity.ok(dashboardService.getDashboardStats(batchId, region, type));
    }

    @GetMapping("/echecs")
    public ResponseEntity<FailureAnalysisDto> getFailureAnalysis(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer weeks,
            @RequestParam(required = false) List<Integer> semaines,
            @RequestParam(required = false) String societe
    ) {
        return ResponseEntity.ok(failureAnalysisService.analyse(batchId, region, type, weeks, semaines, societe));
    }
}