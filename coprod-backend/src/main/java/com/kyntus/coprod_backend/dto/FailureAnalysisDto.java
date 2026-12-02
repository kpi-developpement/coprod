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
public class FailureAnalysisDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private String region;
    private String type;
    private List<Integer> semaines;             // Semaines analysées, ex: [42, 43]
    private List<WeeklyFailureDto> weekly;      // Évolution hebdomadaire
    private long totalInterventions;
    private long totalEchecs;
    private double tauxGlobal;                  // en %
    private Double deltaPoints;                 // taux(dernière) - taux(première), en points
    private List<PorteurStatDto> porteurs;      // Répartition par porteur (tri desc)
    private List<FailureCodeStatDto> topCodes;  // Top codes + ligne AUTRES
}
