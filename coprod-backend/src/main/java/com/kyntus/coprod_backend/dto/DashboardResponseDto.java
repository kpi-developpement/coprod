package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardResponseDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private String region;
    private String type; // "RACC", "SAV", ou "ALL"
    private KpiSummaryDto kpis;
    private List<WeeklyStatDto> weeklyEvolution;
}